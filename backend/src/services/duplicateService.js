import { supabaseAdmin } from '../config/supabase.js';
import { pythonBridge } from './pythonBridge.js';
import { logger } from '../utils/logger.js';

export const duplicateService = {
  async detectNearDuplicates({ userId, subjectId, newlySavedQuestions }) {
    if (!newlySavedQuestions || newlySavedQuestions.length === 0) {
      return [];
    }

    const { data: existing, error } = await supabaseAdmin
      .from('questions')
      .select('id, normalized_text')
      .eq('user_id', userId)
      .eq('subject_id', subjectId);

    if (error) throw error;
    if (!existing || existing.length < 2) return [];

    const newIds = new Set(newlySavedQuestions.map((q) => q.id));
    const existingPool = existing.filter((q) => !newIds.has(q.id));
    if (existingPool.length === 0) return [];

    try {
      const matches = await pythonBridge.findNearDuplicates(
        newlySavedQuestions.map((q) => ({ id: q.id, normalized_text: q.normalized_text })),
        existingPool,
        82
      );
      return matches || [];
    } catch (err) {
      logger.warn('job', 'RapidFuzz near-duplicate check failed; continuing without near-duplicate flags', {
        message: err.message,
      });
      return [];
    }
  },
};
