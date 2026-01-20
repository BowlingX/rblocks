'use client';

import type { UIMessage } from '@tanstack/ai-react';
import { fetchServerSentEvents, useChat } from '@tanstack/ai-react';
import {
  type FormEvent,
  type KeyboardEvent,
  memo,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PageDocument, SchemaRegistry } from '../document';
import type { ComponentRegistry } from '../renderer';
import styles from './ai-page-builder.module.css';
import { buildSystemPrompt } from './system-prompt';
import { createPageBuilderTools, getToolDefinitions } from './tools';

export interface AIPageBuilderProps<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>;
  registry: ComponentRegistry<TRegistry>;
  apiEndpoint?: string;
}

/**
 * AI Page Builder chat interface.
 * Receives registry as a prop and uses PageDocument abstraction for all operations.
 */
function AIPageBuilderInner<TRegistry extends SchemaRegistry>({
  doc,
  registry,
  apiEndpoint = '/api/ai/page-builder',
}: AIPageBuilderProps<TRegistry>) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Create tools bound to this document and registry
  const tools = useMemo(
    () => createPageBuilderTools({ doc, registry }),
    [doc, registry],
  );

  // Build system prompt from registry
  const systemPrompt = useMemo(() => buildSystemPrompt(registry), [registry]);

  // Get tool definitions to send to server (schemas only, no execute functions)
  const toolDefinitions = useMemo(() => getToolDefinitions(), []);

  const { messages, sendMessage, isLoading } = useChat({
    connection: fetchServerSentEvents(apiEndpoint),
    tools,
    body: { systemPrompt, tools: toolDefinitions },
  });

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      if (input.trim() && !isLoading) {
        sendMessage(input);
        setInput('');
      }
    },
    [input, isLoading, sendMessage],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (input.trim() && !isLoading) {
          sendMessage(input);
          setInput('');
        }
      }
    },
    [input, isLoading, sendMessage],
  );

  return (
    <div className={styles.container}>
      <div className={styles.messages}>
        {messages.length === 0 ? (
          <div className={styles.empty}>
            <p>Ask me to help build your page.</p>
            <p className={styles.hint}>
              Try: &ldquo;Create a hero section with a welcome message&rdquo;
            </p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`${styles.message} ${styles[message.role]}`}
            >
              <div className={styles.role}>
                {message.role === 'user' ? 'You' : 'AI'}
              </div>
              <div className={styles.content}>
                <MessageContent message={message} />
              </div>
            </div>
          ))
        )}
        {isLoading && (
          <div className={`${styles.message} ${styles.assistant}`}>
            <div className={styles.role}>AI</div>
            <div className={styles.content}>
              <span className={styles.loading}>Thinking...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSubmit} className={styles.inputForm}>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe what you want to build..."
          disabled={isLoading}
          rows={2}
          className={styles.input}
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className={styles.submit}
        >
          Send
        </button>
      </form>
    </div>
  );
}

export const AIPageBuilder = memo(AIPageBuilderInner) as <
  TRegistry extends SchemaRegistry,
>(
  props: AIPageBuilderProps<TRegistry>,
) => ReactElement;

/**
 * Render message parts handling different content types.
 * UIMessage has a `parts` array with TextPart, ToolCallPart, and ToolResultPart.
 */
function MessageContent({
  message,
}: {
  message: UIMessage;
}): ReactElement | null {
  if (!message.parts || message.parts.length === 0) {
    return null;
  }

  return (
    <>
      {message.parts.map((part, i) => {
        // Generate stable keys based on part type and available identifiers
        const key =
          part.type === 'tool-call'
            ? `tool-call-${part.id}`
            : part.type === 'tool-result'
              ? `tool-result-${part.toolCallId}`
              : `${part.type}-${i}`;

        switch (part.type) {
          case 'text':
            return <p key={key}>{part.content}</p>;
          case 'tool-call':
            return (
              <div key={key} className={styles.toolCall}>
                <span className={styles.toolName}>{part.name}</span>
              </div>
            );
          case 'tool-result':
            return (
              <div key={key} className={styles.toolResult}>
                Tool executed
              </div>
            );
          case 'thinking':
            return (
              <div key={key} className={styles.thinking}>
                {part.content}
              </div>
            );
          default:
            return null;
        }
      })}
    </>
  );
}
