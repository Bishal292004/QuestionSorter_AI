import crypto from 'crypto';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { BadRequestError } from '../utils/errors.js';
import { subjectRepository } from '../repositories/subjectRepository.js';
import { fileRepository } from '../repositories/fileRepository.js';
import { jobRepository } from '../repositories/jobRepository.js';

function isValidPdfBuffer(buffer) {
  if (!buffer || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

export const uploadService = {
  async handlePdfUpload({ userId, subjectId, file }) {
    if (!file) {
      throw new BadRequestError('No PDF file provided');
    }

    // Verify subject belongs to the authenticated user
    await subjectRepository.getById(userId, subjectId);

    if (!isValidPdfBuffer(file.buffer)) {
      throw new BadRequestError(`"${file.originalname}" is not a valid PDF file`);
    }

    const fileHash = crypto.createHash('sha256').update(file.buffer).digest('hex');

    // Check if the exact same file was already uploaded for this subject
    const existingFile = await fileRepository.findByHash(userId, subjectId, fileHash);
    if (existingFile) {
      return {
        duplicateFile: true,
        file: existingFile,
        job: null,
        message: 'This exact PDF has already been uploaded for this subject.',
      };
    }

    const safeExt = path.extname(file.originalname).toLowerCase() === '.pdf' ? '.pdf' : '.pdf';
    const storagePath = `${userId}/${subjectId}/${uuidv4()}${safeExt}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from(env.supabaseStorageBucket)
      .upload(storagePath, file.buffer, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Storage upload failed: ${uploadError.message}`);
    }

    const fileRecord = await fileRepository.create({
      user_id: userId,
      subject_id: subjectId,
      original_filename: file.originalname,
      storage_bucket: env.supabaseStorageBucket,
      storage_path: storagePath,
      file_hash: fileHash,
      file_size_bytes: file.size,
      mime_type: 'application/pdf',
    });

    const job = await jobRepository.create({
      userId,
      fileId: fileRecord.id,
      subjectId,
      maxAttempts: env.workerMaxAttempts,
    });

    return {
      duplicateFile: false,
      file: fileRecord,
      job,
      message: 'PDF uploaded and queued for processing.',
    };
  },

  async getSignedPdfUrl(userId, fileId) {
    const file = await fileRepository.getById(userId, fileId);
    const { data, error } = await supabaseAdmin.storage
      .from(file.storage_bucket)
      .createSignedUrl(file.storage_path, 3600);

    if (error || !data?.signedUrl) {
      throw new Error(`Failed to generate signed URL: ${error?.message || 'Unknown error'}`);
    }

    return { url: data.signedUrl, filename: file.original_filename };
  },
};
