import { supabaseAdmin } from '../config/supabase.js';
import { NotFoundError } from '../utils/errors.js';

export const reviewRepository = {
  async list(userId, { status = 'pending', subjectId, reviewType } = {}) {
    let query = supabaseAdmin
      .from('review_queue')
      .select(
        `
        *,
        subjects(id, name),
        uploaded_files(id, original_filename),
        questions:question_id(
          id, question_number, question_text, subquestions, has_figure, chapter_id, review_status,
          chapters(id, name, chapter_number)
        ),
        candidate_duplicate:candidate_duplicate_question_id(
          id, question_number, question_text, chapter_id,
          chapters(id, name, chapter_number)
        ),
        suggested_chapter:suggested_chapter_id(id, name, chapter_number)
      `
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (status) query = query.eq('status', status);
    if (subjectId) query = query.eq('subject_id', subjectId);
    if (reviewType) query = query.eq('review_type', reviewType);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async getById(userId, reviewId) {
    const { data, error } = await supabaseAdmin
      .from('review_queue')
      .select('*')
      .eq('id', reviewId)
      .eq('user_id', userId)
      .single();

    if (error || !data) throw new NotFoundError('Review item not found');
    return data;
  },

  async resolve(userId, reviewId, { status, resolutionNotes }) {
    const { data, error } = await supabaseAdmin
      .from('review_queue')
      .update({
        status,
        resolution_notes: resolutionNotes || null,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', reviewId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error || !data) throw new NotFoundError('Review item not found');
    return data;
  },

  async mergeDuplicate(userId, reviewId, targetQuestionId) {
    const item = await this.getById(userId, reviewId);
    if (!item.question_id || !targetQuestionId) {
      throw new NotFoundError('Source or target question missing for merge');
    }

    // Move all question_sources from the duplicate question to the canonical targetQuestionId
    const { data: sources } = await supabaseAdmin
      .from('question_sources')
      .select('*')
      .eq('user_id', userId)
      .eq('question_id', item.question_id);

    for (const src of sources || []) {
      await supabaseAdmin
        .from('question_sources')
        .upsert(
          {
            user_id: userId,
            question_id: targetQuestionId,
            file_id: src.file_id,
            original_question_number: src.original_question_number,
            original_page_number: src.original_page_number,
            original_wording: src.original_wording,
            occurrence_metadata: src.occurrence_metadata,
          },
          { onConflict: 'question_id,file_id,original_page_number,original_question_number' }
        );
    }

    // Mark review item merged before deleting duplicate question (cascade safe)
    await this.resolve(userId, reviewId, {
      status: 'merged',
      resolutionNotes: `Merged into question ${targetQuestionId}`,
    });

    if (item.question_id !== targetQuestionId) {
      await supabaseAdmin
        .from('questions')
        .delete()
        .eq('id', item.question_id)
        .eq('user_id', userId);
    }

    return { mergedInto: targetQuestionId };
  },
};
