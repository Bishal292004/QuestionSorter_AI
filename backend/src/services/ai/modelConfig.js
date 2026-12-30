import { env } from '../../config/env.js';

export const modelConfig = {
  extraction: {
    provider: env.aiExtractionProvider,
    model: env.aiExtractionModel,
    temperature: 0.1,
  },
  classification: {
    provider: env.aiClassificationProvider,
    model: env.aiClassificationModel,
    temperature: 0.1,
  },
  fallback: {
    provider: env.aiFallbackProvider,
    model: env.aiFallbackModel,
    temperature: 0.1,
  },
  confidenceThreshold: env.aiConfidenceThreshold,
};

export function getPublicAiConfig() {
  return {
    extraction: {
      provider: modelConfig.extraction.provider,
      model: modelConfig.extraction.model,
    },
    classification: {
      provider: modelConfig.classification.provider,
      model: modelConfig.classification.model,
    },
    fallback: {
      provider: modelConfig.fallback.provider,
      model: modelConfig.fallback.model,
    },
    confidenceThreshold: modelConfig.confidenceThreshold,
  };
}
