import { supabaseAdmin } from '../../config/supabase.js';
import { logger } from '../../utils/logger.js';
import { providerRegistry } from './providerRegistry.js';
import { modelConfig } from './modelConfig.js';
import { withRetry } from './retryManager.js';
import { parseAndValidateJson } from './responseValidator.js';

async function logAiUsage({
  userId,
  jobId,
  provider,
  model,
  task,
  promptVersion,
  status,
  latencyMs,
  usage,
  error,
}) {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from('ai_usage_logs').insert({
      user_id: userId || null,
      job_id: jobId || null,
      provider,
      model,
      task,
      prompt_version: promptVersion || null,
      status,
      latency_ms: latencyMs,
      prompt_tokens: usage?.promptTokens ?? null,
      completion_tokens: usage?.completionTokens ?? null,
      total_tokens: usage?.totalTokens ?? null,
      error_code: error?.code || (error?.statusCode ? String(error.statusCode) : null),
      error_message: error?.message ? error.message.slice(0, 500) : null,
    });
  } catch (logErr) {
    logger.warn('ai', 'Failed to persist ai_usage_logs', { message: logErr.message });
  }
}

export const aiGateway = {
  async runStructuredTask({
    task,
    systemPrompt,
    userPrompt,
    responseSchema,
    promptVersion,
    userId = null,
    jobId = null,
  }) {
    const primaryCfg = modelConfig[task];
    if (!primaryCfg) {
      throw new Error(`No AI model configuration found for task: ${task}`);
    }

    const candidates = [primaryCfg];
    const fallbackCfg = modelConfig.fallback;
    if (
      fallbackCfg &&
      (fallbackCfg.provider !== primaryCfg.provider || fallbackCfg.model !== primaryCfg.model)
    ) {
      candidates.push(fallbackCfg);
    }

    let lastError = null;

    for (const cfg of candidates) {
      const provider = providerRegistry.get(cfg.provider);
      if (!provider.isConfigured()) {
        logger.warn('ai', `Skipping unconfigured AI provider ${cfg.provider}`, { task });
        continue;
      }

      const start = Date.now();
      try {
        const result = await withRetry(
          async () => {
            const raw = await provider.generateJson({
              model: cfg.model,
              systemPrompt,
              userPrompt,
              temperature: cfg.temperature,
            });
            const parsed = parseAndValidateJson(raw.rawText, responseSchema);
            return { parsed, usage: raw.usage };
          },
          {
            maxRetries: 2,
            onRetry: async ({ attempt, error }) => {
              await logAiUsage({
                userId,
                jobId,
                provider: cfg.provider,
                model: cfg.model,
                task,
                promptVersion,
                status: 'retried',
                latencyMs: Date.now() - start,
                error: { code: error.code, message: `Retry #${attempt}: ${error.message}` },
              });
            },
          }
        );

        await logAiUsage({
          userId,
          jobId,
          provider: cfg.provider,
          model: cfg.model,
          task,
          promptVersion,
          status: 'success',
          latencyMs: Date.now() - start,
          usage: result.usage,
        });

        return {
          data: result.parsed,
          provider: cfg.provider,
          model: cfg.model,
        };
      } catch (err) {
        lastError = err;
        await logAiUsage({
          userId,
          jobId,
          provider: cfg.provider,
          model: cfg.model,
          task,
          promptVersion,
          status: 'error',
          latencyMs: Date.now() - start,
          error: err,
        });
        logger.warn('ai', `AI provider ${cfg.provider} failed for task ${task}`, {
          message: err.message,
        });
      }
    }

    throw lastError || new Error(`No configured AI provider available for task "${task}"`);
  },
};
