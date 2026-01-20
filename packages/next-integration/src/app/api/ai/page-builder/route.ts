import type { Tool } from '@tanstack/ai';
import { chat, toServerSentEventsResponse } from '@tanstack/ai';
import { anthropicText } from '@tanstack/ai-anthropic';
import type { NextRequest } from 'next/server';

export const runtime = 'edge';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { messages, systemPrompt, tools } = body;

  const stream = chat({
    adapter: anthropicText('claude-sonnet-4-5'),
    systemPrompts: systemPrompt ? [systemPrompt] : undefined,
    messages,
    tools: tools as Tool[],
  });

  return toServerSentEventsResponse(stream);
}
