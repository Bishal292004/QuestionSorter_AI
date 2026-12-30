import { env } from '../../../config/env.js';

export const geminiProvider = {
  name: 'gemini',

  isConfigured() {
    return Boolean(env.geminiApiKey && !env.geminiApiKey.startsWith('YOUR_'));
  },

  async generateJson({ model, systemPrompt, userPrompt, temperature = 0.1 }) {
    if (!this.isConfigured()) {
      const err = new Error('GEMINI_API_KEY is not configured');
      err.statusCode = 503;
      err.retryable = false;
      throw err;
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      const err = new Error(`Gemini API error (${response.status}): ${bodyText.slice(0, 300)}`);
      err.statusCode = response.status;
      err.retryable = response.status === 429 || response.status >= 500;
      const retryAfter = response.headers.get('retry-after');
      if (retryAfter) {
        err.retryAfterMs = Number(retryAfter) * 1000 || 5000;
      }
      throw err;
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const usage = data?.usageMetadata || {};

    return {
      rawText,
      usage: {
        promptTokens: usage.promptTokenCount ?? null,
        completionTokens: usage.candidatesTokenCount ?? null,
        totalTokens: usage.totalTokenCount ?? null,
      },
    };
  },
};
