import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestAI } from './ai.js';
beforeEach(() => {
  vi.stubEnv('AI_PROVIDER', 'openai');
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('OPENAI_API_KEY', '');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const messages = [{ role: 'user', content: 'Explain diversification.' }];
function mockResponse(body: unknown, status = 200) {
  vi.stubEnv('OPENAI_API_KEY', 'test-only-key');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
}
describe('AI provider errors', () => {
  it('supports Gemini through its compatible API without an OpenAI key', async () => {
    vi.stubEnv('AI_PROVIDER', 'gemini');
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key');
    vi.stubEnv('GEMINI_MODEL', '');
    vi.stubEnv('OPENAI_API_KEY', '');
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ choices: [{ message: { content: 'An educational explanation.' } }] }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    await expect(requestAI(messages)).resolves.toBe('An educational explanation.');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe('gemini-3.5-flash-lite');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer test-gemini-key' }),
      }),
    );
  });
  it('requires server credentials', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    await expect(requestAI(messages)).rejects.toMatchObject({ status: 503 });
  });
  it('extracts a validated completion', async () => {
    mockResponse({ choices: [{ message: { content: 'Diversification spreads exposure.' } }] });
    await expect(requestAI(messages)).resolves.toBe('Diversification spreads exposure.');
  });
  it('maps quota failures to an upstream error', async () => {
    mockResponse({}, 429);
    await expect(requestAI(messages)).rejects.toMatchObject({ status: 502 });
  });
  it('maps invalid and empty completions to upstream errors rather than input errors', async () => {
    for (const body of [{}, { choices: [{ message: { content: '' } }] }]) {
      mockResponse(body);
      await expect(requestAI(messages)).rejects.toMatchObject({ status: 502 });
    }
  });
  it('handles a disconnected provider without blaming database connectivity', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-only-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(requestAI(messages)).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('AI provider'),
    });
  });
  it('reports timeouts as gateway timeouts', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-only-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('Timed out', 'TimeoutError')),
    );
    await expect(requestAI(messages)).rejects.toMatchObject({ status: 504 });
  });
});
