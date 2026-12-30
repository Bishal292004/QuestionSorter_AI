import { supabaseAdmin } from '../config/supabase.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export const jobRepository = {
  async create({ userId, fileId, subjectId, maxAttempts = 3 }) {
    const { data, error } = await supabaseAdmin
      .from('processing_jobs')
      .insert({
        user_id: userId,
        file_id: fileId,
        subject_id: subjectId,
        status: 'queued',
        current_stage: 'queued',
        progress_percent: 5,
        max_attempts: maxAttempts,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async listByUser(userId, { status, subjectId, limit = 50 } = {}) {
    let query = supabaseAdmin
      .from('processing_jobs')
      .select('*, uploaded_files(id, original_filename, page_count, pdf_type, file_size_bytes), subjects(id, name)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (status) query = query.eq('status', status);
    if (subjectId) query = query.eq('subject_id', subjectId);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async getById(userId, jobId) {
    const { data, error } = await supabaseAdmin
      .from('processing_jobs')
      .select('*, uploaded_files(id, original_filename, page_count, pdf_type, file_size_bytes, storage_path), subjects(id, name)')
      .eq('id', jobId)
      .eq('user_id', userId)
      .single();

    if (error || !data) throw new NotFoundError('Processing job not found');
    return data;
  },

  async claimNextJob(workerId, staleLockMs = 300000) {
    const { data, error } = await supabaseAdmin.rpc('claim_next_processing_job', {
      p_worker_id: workerId,
      p_stale_lock_ms: staleLockMs,
    });

    if (error) throw error;
    return Array.isArray(data) && data.length > 0 ? data[0] : null;
  },

  async updateStage(jobId, { status, currentStage, progressPercent, stageCheckpoints, workerId }) {
    const updates = {
      status,
      current_stage: currentStage,
      progress_percent: progressPercent,
      heartbeat_at: new Date().toISOString(),
    };
    if (stageCheckpoints) updates.stage_checkpoints = stageCheckpoints;
    if (status === 'completed') {
      updates.completed_at = new Date().toISOString();
      updates.locked_at = null;
      updates.worker_id = null;
      updates.last_error = null;
      updates.error_details = null;
    }

    let query = supabaseAdmin.from('processing_jobs').update(updates).eq('id', jobId);
    if (workerId) query = query.eq('worker_id', workerId);

    const { data, error } = await query.select().single();
    if (error) throw error;
    return data;
  },

  async markRetryOrFailed(job, errorMessage, errorDetails = {}, retryDelayMs = 15000) {
    const canRetry = job.attempts < job.max_attempts;
    const updates = {
      status: canRetry ? 'retry_waiting' : 'failed',
      last_error: errorMessage,
      error_details: errorDetails,
      locked_at: null,
      worker_id: null,
      next_retry_at: canRetry ? new Date(Date.now() + retryDelayMs).toISOString() : null,
    };

    const { data, error } = await supabaseAdmin
      .from('processing_jobs')
      .update(updates)
      .eq('id', job.id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async cancelJob(userId, jobId) {
    const job = await this.getById(userId, jobId);
    if (['completed', 'failed', 'cancelled'].includes(job.status)) {
      throw new BadRequestError(`Cannot cancel a job in "${job.status}" state`);
    }

    const { data, error } = await supabaseAdmin
      .from('processing_jobs')
      .update({
        status: 'cancelled',
        current_stage: 'cancelled',
        locked_at: null,
        worker_id: null,
      })
      .eq('id', jobId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async retryJob(userId, jobId) {
    const job = await this.getById(userId, jobId);
    if (!['failed', 'cancelled'].includes(job.status)) {
      throw new BadRequestError('Only failed or cancelled jobs can be retried');
    }

    const { data, error } = await supabaseAdmin
      .from('processing_jobs')
      .update({
        status: 'queued',
        attempts: 0,
        last_error: null,
        error_details: null,
        next_retry_at: null,
        locked_at: null,
        worker_id: null,
      })
      .eq('id', jobId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },
};
