-- Why every caller of prefix_search_query reads through an owner-owned view or runs
-- SECURITY DEFINER: `tsvector @@ tsquery` is not leakproof, and neither is enum
-- comparison, so under the caller's row-level security Postgres refuses to evaluate
-- either before the policy check, which is exactly what using one as an index
-- condition means. Left under RLS, every search scans and detoasts the whole table.
create or replace function app_private.search_normalize(p_term text) returns text as $$
  select regexp_replace(coalesce(p_term, ''), '[^[:alnum:]]+', ' ', 'g')
$$ language sql immutable parallel safe;

comment on function app_private.search_normalize(text) is 'Splits separator-joined text — filenames, slug paths, dotted or hyphenated names — into its parts by collapsing every run of non-alphanumeric characters to a space. The default text parser reads `hero-4-elounda-crete.jpg` as one indivisible host token, so a search for `crete` could never reach it; both the indexed vector and the query run through this so the parts are searchable on their own.';

grant execute on function app_private.search_normalize(text) to ":DB_ROLE_USER";


-- `nullif` rather than a CASE so search_normalize is evaluated once: this runs on
-- every write of every indexed field, including generated-column recomputation.
create or replace function app_private.search_vector(p_text text) returns tsvector
immutable parallel safe
begin atomic
  select to_tsvector('simple', coalesce(p_text, ''))
      || coalesce(
           to_tsvector('simple', nullif(app_private.search_normalize(p_text), coalesce(p_text, ''))),
           ''::tsvector
         );
end;

comment on function app_private.search_vector(text) is 'The indexed search vector for one text field: the raw tokenization, plus the tokenization of its `search_normalize` form when separators make that differ, so both `hero-4-elounda-crete.jpg` and each of its parts are matchable. Text without separators indexes once. Immutable, so generated columns can call it.';

grant execute on function app_private.search_vector(text) to ":DB_ROLE_USER";


create or replace function app_private.prefix_conjunction(p_term text) returns text as $$
  select '(' || string_agg(quote_literal(entry.lexeme) || ':*', ' & ') || ')'
  from unnest(to_tsvector('simple', coalesce(p_term, ''))) as entry
$$ language sql immutable parallel safe;

comment on function app_private.prefix_conjunction(text) is 'Renders one search term as a parenthesized AND of prefix-matched lexemes, or null when the term normalizes to none. quote_literal guards embedded quotes so arbitrary input cannot break the tsquery syntax.';

grant execute on function app_private.prefix_conjunction(text) to ":DB_ROLE_USER";


-- `offset 0` fences the lateral against subquery pull-up, which would otherwise
-- substitute each prefix_conjunction call at every reference site and evaluate it
-- twice over. A chunk with no lexemes raw also has none normalized, so `raw` alone
-- decides whether the term contributes. The caps bound the prefix scans one search can cost.
create or replace function app_private.prefix_search_query(p_term text) returns tsquery as $$
  select string_agg(term.query, ' & ')::tsquery
  from (
    select '(' || concat_ws(' | ', conj.raw, nullif(conj.normalized, conj.raw)) || ')' as query
    from (
        select w.chunk
        from regexp_split_to_table(left(coalesce(p_term, ''), 200), '\s+') with ordinality as w(chunk, n)
        group by w.chunk
        order by min(w.n)
        limit 16
      ) as words,
      lateral (
        select app_private.prefix_conjunction(words.chunk) as raw,
               app_private.prefix_conjunction(app_private.search_normalize(words.chunk)) as normalized
        offset 0
      ) as conj
    where conj.raw is not null
  ) as term
$$ language sql immutable parallel safe;

comment on function app_private.prefix_search_query(text) is 'Builds a prefix-matching AND tsquery from raw user input, shared by asset and document search. Every whitespace-separated term must match; a term matches either as the parser tokenizes it or as its `search_normalize` form, so `hero-4` reaches `hero-4-elounda-crete.jpg` while `example.com` still reaches text indexed without normalization. Reads the first 200 characters and 16 distinct terms. Null when the input normalizes to zero lexemes, which matches nothing.';

grant execute on function app_private.prefix_search_query(text) to ":DB_ROLE_USER";
