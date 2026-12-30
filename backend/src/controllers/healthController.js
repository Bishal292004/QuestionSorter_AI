import { getSetupStatus } from '../config/env.js';
import { getPublicAiConfig } from '../services/ai/modelConfig.js';
import { providerRegistry } from '../services/ai/providerRegistry.js';

export const healthController = {
  getHealth(_req, res) {
    const setup = getSetupStatus();
    res.json({
      success: true,
      data: {
        status: setup.configured ? 'ready' : 'setup_required',
        timestamp: new Date().toISOString(),
        setup,
      },
    });
  },

  getAiStatus(_req, res) {
    res.json({
      success: true,
      data: {
        routing: getPublicAiConfig(),
        providers: providerRegistry.listStatus(),
      },
    });
  },
};
