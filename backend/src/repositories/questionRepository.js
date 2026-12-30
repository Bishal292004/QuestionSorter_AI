import { supabaseAdmin } from '../config/supabase.js';
import { NotFoundError } from '../utils/errors.js';
import { normalizeQuestionText } from '../utils/textNormalizer.js';

export const questionRepository = {
  async list(userId, filters = {}) {
    const {
      subjectId,
      chapterId,
      fileId,
      reviewStatus,
      search,
      page = 1,
      limit = 20,
      sortBy = 'created_at',
      sortOrder = 'desc',
    } = filters;

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const offset = (safePage - 1) * safeLimit;

    // If filtering by source fileId, fetch matching question IDs first
    let fileQuestionIds = null;
    if (fileId) {
      const { data: srcRows, error: srcErr } = await supabaseAdmin
        .from('question_sources')
        .select('question_id')
        .eq('user_id', userId)
        .eq('file_id', fileId);
      if (srcErr) throw srcErr;
      fileQuestionIds = [...new Set((srcRows || []).map((r) => r.question_id))];
      if (fileQuestionIds.length === 0) {
        return {
          items: [],
          pagination: { page: safePage, limit: safeLimit, total: 0, totalPages: 0 },
        };
      }
    }

    let query = supabaseAdmin
      .from('questions')
      .select(
        `
        *,
        subjects(id, name, code),
        chapters(id, name, chapter_number, is_uncategorised),
        question_sources(
          id,
          file_id,
          original_question_number,
          original_page_number,
          original_wording,
          uploaded_files(id, original_filename)
        )
      `,
        { count: 'exact' }
      )
      .eq('user_id', userId);

    if (subjectId) query = query.eq('subject_id', subjectId);
    if (chapterId) query = query.eq('chapter_id', chapterId);
    if (reviewStatus) query = query.eq('review_status', reviewStatus);
    if (fileQuestionIds) query = query.in('id', fileQuestionIds);
    if (search && search.trim()) {
      query = query.ilike('question_text', `%${search.trim()}%`);
    }

    const allowedSort = ['created_at', 'updated_at', 'question_number'];
    const orderCol = allowedSort.includes(sortBy) ? sortBy : 'created_at';
    query = query.order(orderCol, { ascending: sortOrder === 'asc' }).range(offset, offset + safeLimit - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    return {
      items: data || [],
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / safeLimit),
      },
    };
  },

  async getById(userId, questionId) {
    const { data, error } = await supabaseAdmin
      .from('questions')
      .select(
        `
        *,
        subjects(id, name, code),
        chapters(id, name, chapter_number, is_uncategorised),
        question_sources(
          id,
          file_id,
          original_question_number,
          original_page_number,
          original_wording,
          occurrence_metadata,
          uploaded_files(id, original_filename, storage_path)
        )
      `
      )
      .eq('id', questionId)
      .eq('user_id', userId)
      .single();

    if (error || !data) throw new NotFoundError('Question not found');
    return data;
  },

  async update(userId, questionId, payload) {
    const existing = await this.getById(userId, questionId);
    const updates = {};

    if (payload.question_text !== undefined) {
      updates.question_text = payload.question_text.trim();
      const subs = payload.subquestions !== undefined ? payload.subquestions : existing.subquestions;
      updates.normalized_text = normalizeQuestionText(updates.question_text, subs);
    }
    if (payload.subquestions !== undefined) {
      updates.subquestions = payload.subquestions;
      const qText = updates.question_text || existing.question_text;
      updates.normalized_text = normalizeQuestionText(qText, payload.subquestions);
    }
    if (payload.chapter_id !== undefined) updates.chapter_id = payload.chapter_id;
    if (payload.question_number !== undefined) updates.question_number = payload.question_number;
    if (payload.has_figure !== undefined) updates.has_figure = Boolean(payload.has_figure);
    if (payload.review_status !== undefined) updates.review_status = payload.review_status;

    const { data, error } = await supabaseAdmin
      .from('questions')
      .update(updates)
      .eq('id', questionId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;
    return this.getById(userId, data.id);
  },

  async saveWithSource(params) {
    const { data, error } = await supabaseAdmin.rpc('save_question_with_source', {
      p_user_id: params.userId,
      p_subject_id: params.subjectId,
      p_chapter_id: params.chapterId,
      p_question_number: params.questionNumber || null,
      p_question_text: params.questionText,
      p_normalized_text: params.normalizedText,
      p_subquestions: params.subquestions || [],
      p_has_figure: Boolean(params.hasFigure),
      p_review_status: params.reviewStatus || 'approved',
      p_ai_confidence: params.aiConfidence ?? null,
      p_file_id: params.fileId,
      p_original_question_number: params.originalQuestionNumber || '',
      p_original_page_number: params.originalPageNumber,
      p_original_wording: params.originalWording || params.questionText,
      p_occurrence_metadata: params.occurrenceMetadata || {},
    });

    if (error) throw error;
    return Array.isArray(data) && data.length > 0 ? data[0] : data;
  },

  async getStats(userId) {
    const [subjectsRes, filesRes, questionsRes, sourcesRes, extractedRes, reviewRes] = await Promise.all([
      supabaseAdmin.from('subjects').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabaseAdmin.from('uploaded_files').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabaseAdmin.from('questions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabaseAdmin.from('question_sources').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabaseAdmin.from('extracted_questions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabaseAdmin
        .from('review_queue')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('status', 'pending'),
    ]);

    return {
      totalSubjects: subjectsRes.count || 0,
      totalPapers: filesRes.count || 0,
      uniqueQuestions: questionsRes.count || 0,
      totalSourceOccurrences: sourcesRes.count || 0,
      rawExtractedOccurrences: extractedRes.count || 0,
      awaitingReview: reviewRes.count || 0,
    };
  },

  async getForExport(userId, { subjectId, chapterIds = [], fileId, reviewStatus }) {
    let fileQuestionIds = null;
    if (fileId) {
      const { data: srcRows } = await supabaseAdmin
        .from('question_sources')
        .select('question_id')
        .eq('user_id', userId)
        .eq('file_id', fileId);
      fileQuestionIds = [...new Set((srcRows || []).map((r) => r.question_id))];
      if (fileQuestionIds.length === 0) return [];
    }

    let query = supabaseAdmin
      .from('questions')
      .select(
        `
        id, question_number, question_text, subquestions, has_figure, review_status, created_at,
        chapters!inner(id, name, chapter_number, is_uncategorised),
        question_sources(
          original_question_number,
          original_page_number,
          uploaded_files(original_filename)
        )
      `
      )
      .eq('user_id', userId)
      .eq('subject_id', subjectId)
      .order('created_at', { ascending: true });

    if (chapterIds.length > 0) query = query.in('chapter_id', chapterIds);
    if (reviewStatus) query = query.eq('review_status', reviewStatus);
    if (fileQuestionIds) query = query.in('id', fileQuestionIds);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },
};
