import { supabaseAdmin } from '../config/supabase.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';

export const subjectRepository = {
  async listByUser(userId) {
    const { data: subjects, error } = await supabaseAdmin
      .from('subjects')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const [{ data: chapters }, { data: files }, { data: questions }] = await Promise.all([
      supabaseAdmin.from('chapters').select('id, subject_id').eq('user_id', userId),
      supabaseAdmin.from('uploaded_files').select('id, subject_id').eq('user_id', userId),
      supabaseAdmin.from('questions').select('id, subject_id').eq('user_id', userId),
    ]);

    return (subjects || []).map((s) => ({
      ...s,
      chapter_count: (chapters || []).filter((c) => c.subject_id === s.id).length,
      file_count: (files || []).filter((f) => f.subject_id === s.id).length,
      question_count: (questions || []).filter((q) => q.subject_id === s.id).length,
    }));
  },

  async getById(userId, subjectId) {
    const { data, error } = await supabaseAdmin
      .from('subjects')
      .select('*')
      .eq('id', subjectId)
      .eq('user_id', userId)
      .single();

    if (error || !data) {
      throw new NotFoundError('Subject not found');
    }
    return data;
  },

  async create(userId, { name, code, description }) {
    const { data, error } = await supabaseAdmin
      .from('subjects')
      .insert({
        user_id: userId,
        name: name.trim(),
        code: code ? code.trim() : null,
        description: description ? description.trim() : null,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError(`Subject "${name}" already exists`);
      }
      throw error;
    }

    // Ensure every subject has an explicit Uncategorised fallback chapter
    await supabaseAdmin.from('chapters').insert({
      user_id: userId,
      subject_id: data.id,
      chapter_number: 0,
      name: 'Uncategorised',
      is_uncategorised: true,
    });

    return data;
  },

  async update(userId, subjectId, { name, code, description }) {
    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (code !== undefined) updates.code = code ? code.trim() : null;
    if (description !== undefined) updates.description = description ? description.trim() : null;

    const { data, error } = await supabaseAdmin
      .from('subjects')
      .update(updates)
      .eq('id', subjectId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError(`Subject "${name}" already exists`);
      }
      throw error;
    }
    if (!data) throw new NotFoundError('Subject not found');
    return data;
  },

  async remove(userId, subjectId) {
    const { data, error } = await supabaseAdmin
      .from('subjects')
      .delete()
      .eq('id', subjectId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundError('Subject not found');
    return data;
  },
};
