import { env, hasExternalLlm } from '../config/env.js';
import { logger } from '../utils/logger.js';

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateOptions {
  systemPrompt: string;
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
}

export async function generateLlmResponse(options: GenerateOptions): Promise<string | null> {
  if (!hasExternalLlm()) return null;

  const temperature = options.temperature ?? 0.3;
  const maxTokens = options.maxTokens ?? 512;

  try {
    if (env.llmProvider === 'gemini' && env.geminiApiKey) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        env.geminiModel
      )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: options.systemPrompt }] },
          contents: options.messages.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          })),
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
          },
        }),
        signal: AbortSignal.timeout(25_000),
      });

      if (!res.ok) {
        logger.warn(`Gemini generateContent failed (${res.status}).`);
        return null;
      }

      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim();
      return text || null;
    }

    if (env.llmProvider === 'openai' && env.openaiApiKey) {
      const res = await fetch(`${env.openaiBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: env.openaiModel,
          temperature,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: options.systemPrompt },
            ...options.messages.map((m) => ({ role: m.role, content: m.content })),
          ],
        }),
        signal: AbortSignal.timeout(25_000),
      });

      if (!res.ok) {
        logger.warn(`OpenAI chat/completions failed (${res.status}).`);
        return null;
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return json.choices?.[0]?.message?.content?.trim() || null;
    }
  } catch (err) {
    logger.warn('External LLM call failed, falling back safely.', (err as Error).message);
  }

  return null;
}

export function getActiveProviderInfo() {
  const configured = hasExternalLlm();
  return {
    provider: configured ? env.llmProvider : 'local',
    externalConfigured: configured,
    chatModel:
      configured && env.llmProvider === 'gemini'
        ? env.geminiModel
        : configured && env.llmProvider === 'openai'
          ? env.openaiModel
          : 'rag-local-synthesizer-v1',
    embeddingModel:
      configured && env.llmProvider === 'gemini'
        ? env.geminiEmbeddingModel
        : configured && env.llmProvider === 'openai'
          ? env.openaiEmbeddingModel
          : 'local-semantic-v1',
  };
}
