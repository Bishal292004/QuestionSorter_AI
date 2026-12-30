import { supabaseAdmin } from '../config/supabase.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';

export const chapterRepository = {
  async listBySubject(userId, subjectId) {
    const { data: chapters, error } = await supabaseAdmin
      .from('chapters')
      .select('*')
      .eq('user_id', userId)
      .eq('subject_id', subjectId)
      .order('is_uncategorised', { ascending: true })
      .order('chapter_number', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) throw error;

    const { data: questions } = await supabaseAdmin
      .from('questions')
      .select('id, chapter_id')
      .eq('user_id', userId)
      .eq('subject_id', subjectId);

    return (chapters || []).map((c) => ({
      ...c,
      question_count: (questions || []).filter((q) => q.chapter_id === c.id).length,
    }));
  },

  async getById(userId, chapterId) {
    const { data, error } = await supabaseAdmin
      .from('chapters')
      .select('*')
      .eq('id', chapterId)
      .eq('user_id', userId)
      .single();

    if (error || !data) throw new NotFoundError('Chapter not found');
    return data;
  },

  async getUncategorised(userId, subjectId) {
    const { data } = await supabaseAdmin
      .from('chapters')
      .select('*')
      .eq('user_id', userId)
      .eq('subject_id', subjectId)
      .eq('is_uncategorised', true)
      .maybeSingle();

    if (data) return data;

    const { data: created, error } = await supabaseAdmin
      .from('chapters')
      .insert({
        user_id: userId,
        subject_id: subjectId,
        chapter_number: 0,
        name: 'Uncategorised',
        is_uncategorised: true,
      })
      .select()
      .single();

    if (error) throw error;
    return created;
  },

  async create(userId, subjectId, { name, chapter_number }) {
    let nextNumber = chapter_number;
    if (nextNumber === undefined || nextNumber === null) {
      const { data: existing } = await supabaseAdmin
        .from('chapters')
        .select('chapter_number')
        .eq('user_id', userId)
        .eq('subject_id', subjectId)
        .eq('is_uncategorised', false)
        .order('chapter_number', { ascending: false })
        .limit(1);
      nextNumber = existing?.[0]?.chapter_number ? existing[0].chapter_number + 1 : 1;
    }

    const { data, error } = await supabaseAdmin
      .from('chapters')
      .insert({
        user_id: userId,
        subject_id: subjectId,
        chapter_number: nextNumber,
        name: name.trim(),
        is_uncategorised: false,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError(`Chapter "${name}" already exists in this subject`);
      }
      throw error;
    }
    return data;
  },

  async update(userId, chapterId, { name, chapter_number }) {
    const existing = await this.getById(userId, chapterId);
    if (existing.is_uncategorised) {
      throw new BadRequestError('The default Uncategorised chapter cannot be modified');
    }

    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (chapter_number !== undefined) updates.chapter_number = Number(chapter_number);

    const { data, error } = await supabaseAdmin
      .from('chapters')
      .update(updates)
      .eq('id', chapterId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError(`Chapter "${name}" already exists in this subject`);
      }
      throw error;
    }
    return data;
  },

  async reorder(userId, subjectId, orderedChapterIds) {
    for (let i = 0; i < orderedChapterIds.length; i++) {
      await supabaseAdmin
        .from('chapters')
        .update({ chapter_number: i + 1 })
        .eq('id', orderedChapterIds[i])
        .eq('subject_id', subjectId)
        .eq('user_id', userId)
        .eq('is_uncategorised', false);
    }
    return this.listBySubject(userId, subjectId);
  },

  async remove(userId, chapterId) {
    const existing = await this.getById(userId, chapterId);
    if (existing.is_uncategorised) {
      throw new BadRequestError('Cannot delete the Uncategorised fallback chapter');
    }

    // Reassign any linked questions to Uncategorised before deleting
    const uncategorised = await this.getUncategorised(userId, existing.subject_id);
    await supabaseAdmin
      .from('questions')
      .update({ chapter_id: uncategorised.id, review_status: 'review_required' })
      .eq('chapter_id', chapterId)
      .eq('user_id', userId);

    const { error } = await supabaseAdmin
      .from('chapters')
      .delete()
      .eq('id', chapterId)
      .eq('user_id', userId);

    if (error) throw error;
    return existing;
  },
};
