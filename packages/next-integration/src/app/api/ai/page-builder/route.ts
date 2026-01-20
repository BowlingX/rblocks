import { chat, toServerSentEventsResponse } from '@tanstack/ai';
import { anthropicText } from '@tanstack/ai-anthropic';
import type { NextRequest } from 'next/server';
import { getToolDefinitions } from '@/lib/cms/ai/tools';

export const runtime = 'edge';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { messages, data } = body;
  const systemPrompt = data?.systemPrompt;

  const stream = chat({
    adapter: anthropicText('claude-sonnet-4-5'),
    systemPrompts: systemPrompt ? [systemPrompt] : undefined,
    messages,
    tools: getToolDefinitions(),
  });

  return toServerSentEventsResponse(stream);
}
