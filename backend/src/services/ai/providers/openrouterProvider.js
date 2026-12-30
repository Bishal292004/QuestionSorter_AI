import { env } from '../../../config/env.js';

export const openrouterProvider = {
  name: 'openrouter',

  isConfigured() {
    return Boolean(env.openrouterApiKey && !env.openrouterApiKey.startsWith('YOUR_'));
  },

  async generateJson({ model, systemPrompt, userPrompt, temperature = 0.1 }) {
    if (!this.isConfigured()) {
      const err = new Error('OPENROUTER_API_KEY is not configured');
      err.statusCode = 503;
      err.retryable = false;
      throw err;
    }

    const sendRequest = async (useJsonFormat) => {
      const body = {
        model,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      };
      if (useJsonFormat) {
        body.response_format = { type: 'json_object' };
      }

      return fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openrouterApiKey}`,
          'HTTP-Referer': env.frontendUrl || 'http://localhost:5173',
          'X-Title': 'QuestionSorter AI',
        },
        body: JSON.stringify(body),
      });
    };

    let response = await sendRequest(true);

    // Some OpenRouter models (e.g. certain free models) reject response_format
    if (response.status === 400) {
      const errPreview = await response.text().catch(() => '');
      if (errPreview.toLowerCase().includes('response_format') || errPreview.toLowerCase().includes('json_object')) {
        response = await sendRequest(false);
      } else {
        const err = new Error(`OpenRouter API error (400): ${errPreview.slice(0, 300)}`);
        err.statusCode = 400;
        err.retryable = false;
        throw err;
      }
    }

    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      const err = new Error(`OpenRouter API error (${response.status}): ${bodyText.slice(0, 300)}`);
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
