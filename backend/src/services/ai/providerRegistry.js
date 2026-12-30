import { geminiProvider } from './providers/geminiProvider.js';
import { groqProvider } from './providers/groqProvider.js';
import { openrouterProvider } from './providers/openrouterProvider.js';

const providers = new Map([
  ['gemini', geminiProvider],
  ['groq', groqProvider],
  ['openrouter', openrouterProvider],
]);

export const providerRegistry = {
  get(name) {
    const provider = providers.get(String(name || '').toLowerCase());
    if (!provider) {
      throw new Error(`Unsupported AI provider: ${name}`);
    }
    return provider;
  },

  listStatus() {
    const result = [];
    for (const [name, provider] of providers.entries()) {
      result.push({
        name,
        configured: provider.isConfigured(),
      });
    }
    return result;
  },
};
