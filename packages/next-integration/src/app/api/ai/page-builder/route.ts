import { chat, toServerSentEventsResponse } from '@tanstack/ai';
import { anthropicText } from '@tanstack/ai-anthropic';
import type { NextRequest } from 'next/server';

export const runtime = 'edge';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { messages, systemPrompt } = body;

  const stream = chat({
    adapter: anthropicText('claude-sonnet-4-5'),
    systemPrompts: systemPrompt ? [systemPrompt] : undefined,
    messages,
  });

  return toServerSentEventsResponse(stream);
}
