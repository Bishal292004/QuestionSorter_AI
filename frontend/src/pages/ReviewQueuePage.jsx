import React, { useCallback, useEffect, useState } from 'react';
import { Check, GitMerge, X, CheckSquare, Loader2, RefreshCw, Pencil } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import EmptyState from '../components/common/EmptyState';

export default function ReviewQueuePage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [chaptersBySubject, setChaptersBySubject] = useState({});
  const [selectedChapters, setSelectedChapters] = useState({});
  const [editingText, setEditingText] = useState({});
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyById, setBusyById] = useState({});
  const [errorBanner, setErrorBanner] = useState('');

  // Preserve filter state across actions
  const [subjectFilter, setSubjectFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const loadQueue = useCallback(async ({ background = false } = {}) => {
    if (background) {
      setRefreshing(true);
    } else {
      setInitialLoading(true);
    }
    setErrorBanner('');

    try {
      const params = new URLSearchParams({ status: 'pending' });
      if (subjectFilter) params.set('subjectId', subjectFilter);
      if (typeFilter) params.set('reviewType', typeFilter);

      const res = await api.get(`/reviews?${params.toString()}`);
      const list = res.data.data || [];
      setItems(list);

      const subjectIds = [...new Set(list.map((i) => i.subject_id).filter(Boolean))];
      const missingSubjectIds = subjectIds.filter((sid) => !chaptersBySubject[sid]);
      if (missingSubjectIds.length > 0) {
        const entries = await Promise.all(
          missingSubjectIds.map(async (sid) => {
            const chRes = await api.get(`/subjects/${sid}/chapters`).catch(() => null);
            return [sid, chRes?.data?.data || []];
          })
        );
        setChaptersBySubject((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
      }
    } catch (err) {
      setErrorBanner(err.message);
      toast.error(err.message);
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, [subjectFilter, typeFilter]);

  useEffect(() => {
    loadQueue({ background: items.length > 0 });
  }, [loadQueue]);

  const setItemBusy = (id, action) => {
    setBusyById((prev) => {
      if (!action) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: action };
    });
  };

  const removeItemLocally = (itemId) => {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    setSelectedChapters((prev) => {
      const copy = { ...prev };
      delete copy[itemId];
      return copy;
    });
    setEditingText((prev) => {
      const copy = { ...prev };
      delete copy[itemId];
      return copy;
    });
  };

  const handleApprove = async (item) => {
    if (busyById[item.id]) return;
    const chosenChapterId =
      selectedChapters[item.id] || item.questions?.chapter_id || item.suggested_chapter_id;
    const editedQuestionText = editingText[item.id];

    setItemBusy(item.id, 'approving');
    try {
      await api.post(`/reviews/${item.id}/approve`, {
        chapter_id: chosenChapterId,
        ...(editedQuestionText !== undefined ? { question_text: editedQuestionText } : {}),
      });
      removeItemLocally(item.id);
      toast.success('Review item approved');
    } catch (err) {
      toast.error(`Approve failed: ${err.message}`);
    } finally {
      setItemBusy(item.id, null);
    }
  };

  const handleMerge = async (item) => {
    if (busyById[item.id] || !item.candidate_duplicate_question_id) return;
    setItemBusy(item.id, 'merging');
    try {
      await api.post(`/reviews/${item.id}/merge`, {
        target_question_id: item.candidate_duplicate_question_id,
      });
      removeItemLocally(item.id);
      toast.success('Duplicate merged; source reference preserved');
    } catch (err) {
      toast.error(`Merge failed: ${err.message}`);
    } finally {
      setItemBusy(item.id, null);
    }
  };

  const handleReject = async (item) => {
    if (busyById[item.id]) return;
    setItemBusy(item.id, 'rejecting');
    try {
      await api.post(`/reviews/${item.id}/reject`, {
        resolution_notes: 'Dismissed by user',
      });
      removeItemLocally(item.id);
      toast.info('Review item dismissed');
    } catch (err) {
      toast.error(`Dismiss failed: ${err.message}`);
    } finally {
      setItemBusy(item.id, null);
    }
  };

  const uniqueSubjects = Array.from(
    new Map(items.filter((i) => i.subjects).map((i) => [i.subjects.id, i.subjects])).values()
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manual Review Queue</h1>
          <p className="page-subtitle">
            Verify uncertain AI classifications, poor OCR pages, and near-duplicate questions ({items.length} pending).
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          disabled={refreshing}
          onClick={() => loadQueue({ background: true })}
        >
          <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <select
          className="select"
          style={{ maxWidth: 240 }}
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
        >
          <option value="">All Subjects</option>
          {uniqueSubjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>

        <select
          className="select"
          style={{ maxWidth: 240 }}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="">All Review Types</option>
          <option value="uncertain_classification">Uncertain Classification</option>
          <option value="near_duplicate">Near Duplicate</option>
          <option value="poor_ocr">Poor OCR</option>
          <option value="uncategorised">Uncategorised</option>
        </select>
      </div>

      {errorBanner && (
        <div className="banner banner-danger" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{errorBanner}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => loadQueue({ background: items.length > 0 })}>
            Retry
          </button>
        </div>
      )}

      {initialLoading ? (
        <div className="card">Loading review queue...</div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Review queue is clear"
          description="All extracted questions and potential duplicates matching your filters have been reviewed."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {items.map((item) => {
            const subjectChapters = chaptersBySubject[item.subject_id] || [];
            const currentChId =
              selectedChapters[item.id] || item.questions?.chapter_id || item.suggested_chapter_id || '';
            const busyAction = busyById[item.id];
            const isEditingThis = editingText[item.id] !== undefined;

            return (
              <div key={item.id} className="card" style={{ opacity: busyAction ? 0.72 : 1, transition: 'opacity 0.15s' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="badge badge-warning">{item.review_type.replace(/_/g, ' ')}</span>
                    <span className="badge badge-info">{item.subjects?.name}</span>
                    {item.ai_confidence !== null && item.ai_confidence !== undefined && (
                      <span className="badge badge-neutral">
                        Confidence: {Math.round(Number(item.ai_confidence) * 100)}%
                      </span>
                    )}
                    {item.similarity_score && (
                      <span className="badge badge-teal">Similarity: {item.similarity_score}%</span>
                    )}
                  </div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {item.uploaded_files?.original_filename}
                  </span>
                </div>

                <p style={{ margin: '0 0 10px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  <strong>Reason:</strong> {item.reason}
                </p>

                {isEditingThis ? (
                  <div style={{ marginBottom: 12 }}>
                    <textarea
                      className="textarea"
                      rows={3}
                      value={editingText[item.id]}
                      onChange={(e) => setEditingText((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    />
                    <div style={{ marginTop: 6, display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() =>
                          setEditingText((prev) => {
                            const copy = { ...prev };
                            delete copy[item.id];
                            return copy;
                          })
                        }
                      >
                        Cancel Text Edit
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      padding: 12,
                      background: 'var(--bg)',
                      borderRadius: 8,
                      marginBottom: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                      alignItems: 'flex-start',
                    }}
                  >
                    <div>
                      <strong>Question:</strong> {item.questions?.question_text}
                    </div>
                    {item.review_type !== 'near_duplicate' && item.questions?.question_text && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          setEditingText((prev) => ({ ...prev, [item.id]: item.questions.question_text }))
                        }
                        title="Edit question text before approving"
                      >
                        <Pencil size={13} />
                      </button>
                    )}
                  </div>
                )}

                {item.review_type === 'near_duplicate' && item.candidate_duplicate && (
                  <div style={{ padding: 12, background: 'var(--primary-soft)', borderRadius: 8, marginBottom: 12 }}>
                    <strong>Existing Question Match:</strong> {item.candidate_duplicate.question_text}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  {item.review_type !== 'near_duplicate' ? (
                    <select
                      className="select"
                      style={{ maxWidth: 340 }}
                      disabled={Boolean(busyAction)}
                      value={currentChId}
                      onChange={(e) => setSelectedChapters((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    >
                      {subjectChapters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.is_uncategorised ? c.name : `Ch ${c.chapter_number}: ${c.name}`}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div />
                  )}

                  <div style={{ display: 'flex', gap: 8 }}>
                    {item.review_type === 'near_duplicate' ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleMerge(item)}
                        >
                          {busyAction === 'merging' ? <Loader2 size={14} className="spin" /> : <GitMerge size={14} />}
                          {busyAction === 'merging' ? 'Merging...' : 'Merge Duplicate'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleReject(item)}
                        >
                          {busyAction === 'rejecting' ? <Loader2 size={14} className="spin" /> : <X size={14} />}
                          {busyAction === 'rejecting' ? 'Dismissing...' : 'Not a Duplicate'}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleApprove(item)}
                        >
                          {busyAction === 'approving' ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
                          {busyAction === 'approving' ? 'Saving...' : 'Approve & Save'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleReject(item)}
                        >
                          {busyAction === 'rejecting' ? <Loader2 size={14} className="spin" /> : <X size={14} />}
                          {busyAction === 'rejecting' ? 'Dismissing...' : 'Dismiss'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
