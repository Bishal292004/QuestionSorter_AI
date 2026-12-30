import { supabaseAdmin } from '../config/supabase.js';
import { NotFoundError } from '../utils/errors.js';

export const fileRepository = {
  async findByHash(userId, subjectId, fileHash) {
    const { data, error } = await supabaseAdmin
      .from('uploaded_files')
      .select('*')
      .eq('user_id', userId)
      .eq('subject_id', subjectId)
      .eq('file_hash', fileHash)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async create(record) {
    const { data, error } = await supabaseAdmin
      .from('uploaded_files')
      .insert(record)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getById(userId, fileId) {
    const { data, error } = await supabaseAdmin
      .from('uploaded_files')
      .select('*')
      .eq('id', fileId)
      .eq('user_id', userId)
      .single();

    if (error || !data) throw new NotFoundError('Uploaded file not found');
    return data;
  },

  async listByUser(userId, subjectId = null) {
    let query = supabaseAdmin
      .from('uploaded_files')
      .select('*, subjects(id, name)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (subjectId) {
      query = query.eq('subject_id', subjectId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async updateExtractionInfo(fileId, { page_count, pdf_type, metadata }) {
    const updates = {};
    if (page_count !== undefined) updates.page_count = page_count;
    if (pdf_type !== undefined) updates.pdf_type = pdf_type;
    if (metadata !== undefined) updates.metadata = metadata;

    const { data, error } = await supabaseAdmin
      .from('uploaded_files')
      .update(updates)
      .eq('id', fileId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },
};
