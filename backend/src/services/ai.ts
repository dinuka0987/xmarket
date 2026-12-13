import { z } from 'zod';
import { AppError } from '../utils/errors.js';

const completion = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().trim().min(1) }) })).min(1),
});

export async function requestAI(messages: { role: string; content: string }[]): Promise<string> {
  const gemini = process.env.AI_PROVIDER === 'gemini';
  const apiKey = gemini ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY;
  if (!apiKey)
    throw new AppError(
      503,
      'XMarket Intelligence is temporarily unavailable. Please try again later.',
    );
  try {
    const response = await fetch(
      gemini
        ? 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
        : 'https://api.openai.com/v1/chat/completions',
      {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: gemini
            ? process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
            : process.env.OPENAI_MODEL || 'gpt-4.1-mini',
          ...(gemini ? { max_tokens: 1500 } : { max_completion_tokens: 1500 }),
          messages,
        }),
      },
    );
    if (!response.ok) throw new AppError(502, 'AI provider unavailable or quota exceeded.');
    const result = completion.safeParse(await response.json());
    if (!result.success)
      throw new AppError(502, 'AI provider returned an invalid or empty response.');
    return result.data.choices[0].message.content;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name))
      throw new AppError(504, 'Market AI timed out. Please try again.');
    throw new AppError(502, 'Unable to reach the AI provider. Please try again later.');
  }
}
