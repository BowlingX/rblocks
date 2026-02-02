'use client';

import { SearchMd } from '@untitledui/icons/SearchMd';
import {
  type ChangeEvent,
  type KeyboardEvent,
  memo,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { Input } from '../form/input/input';
import styles from './styles.module.css';
import { useTreeActions, useTreeStore } from './tree-context';

interface TreeSearchProps {
  /** Placeholder text */
  placeholder?: string;
  /** Debounce delay in milliseconds */
  debounceMs?: number;
}

export const TreeSearch = memo(function TreeSearch({
  placeholder = 'Search...',
  debounceMs = 150,
}: TreeSearchProps) {
  const filterText = useTreeStore((s) => s.filterText);
  const { setFilterText } = useTreeActions();

  // Local state for immediate input feedback
  const [localValue, setLocalValue] = useState(filterText);

  // Sync local value when filter text changes externally
  useEffect(() => {
    setLocalValue(filterText);
  }, [filterText]);

  // Debounced update to store
  useEffect(() => {
    const handler = setTimeout(() => {
      setFilterText(localValue);
    }, debounceMs);

    return () => clearTimeout(handler);
  }, [localValue, debounceMs, setFilterText]);

  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setLocalValue(e.target.value);
  }, []);

  const handleClear = useCallback(() => {
    setLocalValue('');
    setFilterText('');
  }, [setFilterText]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        handleClear();
      }
    },
    [handleClear],
  );

  return (
    <div className={styles.searchContainer}>
      <Input
        type="text"
        placeholder={placeholder}
        value={localValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        aria-label="Search tree"
        startAdornment={<SearchMd />}
        clearable
        onClear={handleClear}
      />
    </div>
  );
});
