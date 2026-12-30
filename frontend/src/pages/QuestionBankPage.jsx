import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, ExternalLink, Loader2, Pencil, Search } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

export default function QuestionBankPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [editChapters, setEditChapters] = useState([]);
  const [files, setFiles] = useState([]);

  const [filters, setFilters] = useState({
    subjectId: searchParams.get('subjectId') || '',
    chapterId: searchParams.get('chapterId') || '',
    fileId: searchParams.get('fileId') || '',
    reviewStatus: searchParams.get('reviewStatus') || '',
    search: searchParams.get('search') || '',
    page: Number(searchParams.get('page') || 1),
  });

  const [questions, setQuestions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ question_text: '', chapter_id: '', question_number: '', has_figure: false });
  const [savingEdit, setSavingEdit] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [openingSourceKey, setOpeningSourceKey] = useState('');

  useEffect(() => {
    api.get('/subjects').then((res) => setSubjects(res.data.data || [])).catch(() => {});
    api.get('/files').then((res) => setFiles(res.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (filters.subjectId) {
      api
        .get(`/subjects/${filters.subjectId}/chapters`)
        .then((res) => setChapters(res.data.data || []))
        .catch(() => setChapters([]));
    } else {
      setChapters([]);
    }
  }, [filters.subjectId]);

  const syncUrlParams = (next) => {
    const params = new URLSearchParams();
    if (next.subjectId) params.set('subjectId', next.subjectId);
    if (next.chapterId) params.set('chapterId', next.chapterId);
    if (next.fileId) params.set('fileId', next.fileId);
    if (next.reviewStatus) params.set('reviewStatus', next.reviewStatus);
    if (next.search) params.set('search', next.search);
    if (next.page > 1) params.set('page', String(next.page));
    setSearchParams(params, { replace: true });
  };

  const loadQuestions = useCallback(
    async (activeFilters = filters) => {
      setFetching(true);
      const params = new URLSearchParams();
      if (activeFilters.subjectId) params.set('subjectId', activeFilters.subjectId);
      if (activeFilters.chapterId) params.set('chapterId', activeFilters.chapterId);
      if (activeFilters.fileId) params.set('fileId', activeFilters.fileId);
      if (activeFilters.reviewStatus) params.set('reviewStatus', activeFilters.reviewStatus);
      if (activeFilters.search) params.set('search', activeFilters.search);
      params.set('page', String(activeFilters.page));
      params.set('limit', '20');

      try {
        const res = await api.get(`/questions?${params.toString()}`);
        setQuestions(res.data.data.items || []);
        setPagination(res.data.data.pagination || { page: 1, total: 0, totalPages: 0 });
      } catch (err) {
        toast.error(err.message);
      } finally {
        setInitialLoading(false);
        setFetching(false);
      }
    },
    [filters.subjectId, filters.chapterId, filters.fileId, filters.reviewStatus, filters.page]
  );

  useEffect(() => {
    loadQuestions(filters);
  }, [loadQuestions]);

  const updateFilters = (patch) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    syncUrlParams(next);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const next = { ...filters, page: 1 };
    setFilters(next);
    syncUrlParams(next);
    loadQuestions(next);
  };

  const openOriginalPdf = async (sourceId, fileId, pageNumber) => {
    if (openingSourceKey) return;
    setOpeningSourceKey(sourceId);
    try {
      const res = await api.get(`/files/${fileId}/signed-url`);
      const url = `${res.data.data.url}#page=${pageNumber}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setOpeningSourceKey('');
    }
  };

  const handleExportTxt = async () => {
    if (!filters.subjectId) {
      return toast.error('Select a subject before exporting chapter-wise TXT');
    }
    if (exporting) return;
    setExporting(true);
    try {
      const params = new URLSearchParams({ subjectId: filters.subjectId });
      if (filters.chapterId) params.set('chapterIds', filters.chapterId);
      if (filters.fileId) params.set('fileId', filters.fileId);
      if (filters.reviewStatus) params.set('reviewStatus', filters.reviewStatus);

      const res = await api.get(`/export?${params.toString()}`, { responseType: 'blob' });
      const blobUrl = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'chapter_wise_questions.txt';
      a.click();
      URL.revokeObjectURL(blobUrl);
      toast.success('TXT export downloaded');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  };

  const startEdit = async (q) => {
    setEditing(q);
    setEditForm({
      question_text: q.question_text,
      chapter_id: q.chapter_id,
      question_number: q.question_number || '',
      has_figure: Boolean(q.has_figure),
    });
    if (q.subject_id) {
      const res = await api.get(`/subjects/${q.subject_id}/chapters`).catch(() => null);
      if (res) setEditChapters(res.data.data || []);
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (savingEdit || !editing) return;
    setSavingEdit(true);
    try {
      const res = await api.patch(`/questions/${editing.id}`, editForm);
      const updated = res.data.data;
      setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      toast.success('Question updated');
      setEditing(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Question Bank</h1>
          <p className="page-subtitle">
            Search, filter by chapter or source paper, edit questions, and export chapter-wise TXT.
          </p>
        </div>
        <button type="button" className="btn btn-accent" disabled={exporting} onClick={handleExportTxt}>
          {exporting ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
          {exporting ? 'Exporting...' : 'Export Chapter-Wise TXT'}
        </button>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <select
            className="select"
            value={filters.subjectId}
            onChange={(e) => updateFilters({ subjectId: e.target.value, chapterId: '', page: 1 })}
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          <select
            className="select"
            value={filters.chapterId}
            disabled={!filters.subjectId}
            onChange={(e) => updateFilters({ chapterId: e.target.value, page: 1 })}
          >
            <option value="">All Chapters</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.is_uncategorised ? c.name : `Ch ${c.chapter_number}: ${c.name}`}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={filters.fileId}
            onChange={(e) => updateFilters({ fileId: e.target.value, page: 1 })}
          >
            <option value="">All Source PDFs</option>
            {files.map((f) => (
              <option key={f.id} value={f.id}>{f.original_filename}</option>
            ))}
          </select>

          <select
            className="select"
            value={filters.reviewStatus}
            onChange={(e) => updateFilters({ reviewStatus: e.target.value, page: 1 })}
          >
            <option value="">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="review_required">Review Required</option>
            <option value="edited">Edited</option>
          </select>

          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type="text"
              className="input"
              placeholder="Search question text..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            />
            <button type="submit" className="btn btn-primary" disabled={fetching}>
              {fetching ? <Loader2 size={16} className="spin" /> : <Search size={16} />}
            </button>
          </div>
        </form>
      </div>

      {initialLoading ? (
        <div className="card">Loading questions...</div>
      ) : questions.length === 0 ? (
        <div className="card" style={{ color: 'var(--text-muted)' }}>No questions matched your filters.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, opacity: fetching ? 0.68 : 1, transition: 'opacity 0.15s' }}>
          {questions.map((q) => (
            <div key={q.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className="badge badge-info">{q.subjects?.name}</span>
                  <span className="badge badge-teal">
                    {q.chapters?.is_uncategorised ? 'Uncategorised' : `Ch ${q.chapters?.chapter_number}: ${q.chapters?.name}`}
                  </span>
                  {q.has_figure && <span className="badge badge-warning">Has Figure</span>}
                  {q.review_status === 'review_required' && <span className="badge badge-danger">Needs Review</span>}
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(q)}>
                  <Pencil size={14} /> Edit
                </button>
              </div>

              <p style={{ margin: '12px 0 8px', whiteSpace: 'pre-wrap' }}>
                {q.question_number ? <strong>Q{q.question_number}. </strong> : null}
                {q.question_text}
              </p>

              {Array.isArray(q.subquestions) && q.subquestions.length > 0 && (
                <ul style={{ margin: '0 0 10px', paddingLeft: 20, color: 'var(--text)' }}>
                  {q.subquestions.map((sub, i) => (
                    <li key={i}>
                      <strong>({sub.number})</strong> {sub.text}
                    </li>
                  ))}
                </ul>
              )}

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Sources:</span>
                {(q.question_sources || []).map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={openingSourceKey === src.id}
                    onClick={() => openOriginalPdf(src.id, src.file_id, src.original_page_number)}
                  >
                    {src.uploaded_files?.original_filename || 'Paper.pdf'} | p.{src.original_page_number}
                    {src.original_question_number ? ` | Q${src.original_question_number}` : ''}
                    {openingSourceKey === src.id ? <Loader2 size={12} className="spin" /> : <ExternalLink size={12} />}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 20 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pagination.page <= 1 || fetching}
            onClick={() => updateFilters({ page: filters.page - 1 })}
          >
            Previous
          </button>
          <span style={{ alignSelf: 'center', fontSize: '0.9rem' }}>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pagination.page >= pagination.totalPages || fetching}
            onClick={() => updateFilters({ page: filters.page + 1 })}
          >
            Next
          </button>
        </div>
      )}

      {editing && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 style={{ marginTop: 0 }}>Edit Question</h3>
            <form onSubmit={saveEdit}>
              <div className="form-group">
                <label className="form-label">Chapter</label>
                <select
                  className="select"
                  value={editForm.chapter_id}
                  onChange={(e) => setEditForm({ ...editForm, chapter_id: e.target.value })}
                >
                  {editChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.is_uncategorised ? c.name : `Ch ${c.chapter_number}: ${c.name}`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Question Number</label>
                <input
                  type="text"
                  className="input"
                  value={editForm.question_number}
                  onChange={(e) => setEditForm({ ...editForm, question_number: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Question Text</label>
                <textarea
                  className="textarea"
                  rows={5}
                  required
                  value={editForm.question_text}
                  onChange={(e) => setEditForm({ ...editForm, question_text: e.target.value })}
                />
              </div>
              <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <input
                  id="hasFig"
                  type="checkbox"
                  checked={editForm.has_figure}
                  onChange={(e) => setEditForm({ ...editForm, has_figure: e.target.checked })}
                />
                <label htmlFor="hasFig" className="form-label" style={{ margin: 0 }}>Contains figure/diagram</label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" disabled={savingEdit} onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  {savingEdit ? <Loader2 size={15} className="spin" /> : null}
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
