import { env } from '../../../config/env.js';

export const groqProvider = {
  name: 'groq',

  isConfigured() {
    return Boolean(env.groqApiKey && !env.groqApiKey.startsWith('YOUR_'));
  },

  async generateJson({ model, systemPrompt, userPrompt, temperature = 0.1 }) {
    if (!this.isConfigured()) {
      const err = new Error('GROQ_API_KEY is not configured');
      err.statusCode = 503;
      err.retryable = false;
      throw err;
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.groqApiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      const err = new Error(`Groq API error (${response.status}): ${bodyText.slice(0, 300)}`);
      err.statusCode = response.status;
      err.retryable = response.status === 429 || response.status >= 500;
      const retryAfter = response.headers.get('retry-after');
      if (retryAfter) {
        err.retryAfterMs = Number(retryAfter) * 1000 || 5000;
      }
      throw err;
    }

    const data = await response.json();
    const rawText = data?.choices?.[0]?.message?.content || '';
    const usage = data?.usage || {};

    return {
      rawText,
      usage: {
        promptTokens: usage.prompt_tokens ?? null,
        completionTokens: usage.completion_tokens ?? null,
        totalTokens: usage.total_tokens ?? null,
      },
    };
  },
};
