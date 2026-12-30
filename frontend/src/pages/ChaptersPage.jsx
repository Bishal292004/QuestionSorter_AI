import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUp, ArrowDown, Plus, Pencil, Trash2, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/common/ConfirmDialog';

export default function ChaptersPage() {
  const { subjectId } = useParams();
  const toast = useToast();
  const [subject, setSubject] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editName, setEditName] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([api.get(`/subjects/${subjectId}`), api.get(`/subjects/${subjectId}/chapters`)])
      .then(([sRes, cRes]) => {
        setSubject(sRes.data.data);
        setChapters(cRes.data.data || []);
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [subjectId]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim() || adding) return;
    setAdding(true);
    try {
      const res = await api.post(`/subjects/${subjectId}/chapters`, { name: newName.trim() });
      const created = { ...res.data.data, question_count: 0 };
      setChapters((prev) => {
        const regular = prev.filter((c) => !c.is_uncategorised);
        const uncat = prev.filter((c) => c.is_uncategorised);
        return [...regular, created, ...uncat];
      });
      setNewName('');
      toast.success('Chapter added');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAdding(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editing || !editName.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      const res = await api.patch(`/chapters/${editing.id}`, { name: editName.trim() });
      const updated = res.data.data;
      setChapters((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
      setEditing(null);
      toast.success('Chapter updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const moveChapter = async (index, direction) => {
    if (reordering) return;
    const regular = chapters.filter((c) => !c.is_uncategorised);
    const uncat = chapters.filter((c) => c.is_uncategorised);
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= regular.length) return;

    const copy = [...regular];
    [copy[index], copy[targetIdx]] = [copy[targetIdx], copy[index]];
    const optimistic = copy.map((c, i) => ({ ...c, chapter_number: i + 1 }));
    setChapters([...optimistic, ...uncat]);

    setReordering(true);
    try {
      const res = await api.put(`/subjects/${subjectId}/chapters/reorder`, {
        chapterIds: copy.map((c) => c.id),
      });
      setChapters(res.data.data || [...optimistic, ...uncat]);
    } catch (err) {
      setChapters([...regular, ...uncat]);
      toast.error(err.message);
    } finally {
      setReordering(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/chapters/${deleteTarget.id}`);
      const movedCount = deleteTarget.question_count || 0;
      setChapters((prev) =>
        prev
          .filter((c) => c.id !== deleteTarget.id)
          .map((c) =>
            c.is_uncategorised ? { ...c, question_count: (c.question_count || 0) + movedCount } : c
          )
      );
      toast.success('Chapter deleted (questions moved to Uncategorised)');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const regularChapters = chapters.filter((c) => !c.is_uncategorised);
  const uncategorised = chapters.find((c) => c.is_uncategorised);

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/subjects" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.88rem', marginBottom: 6 }}>
            <ArrowLeft size={15} /> Back to Subjects
          </Link>
          <h1 className="page-title">{subject?.name || 'Subject'} — Chapters</h1>
          <p className="page-subtitle">Define the exact chapters AI will use to classify questions.</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: 10 }}>
          <input
            type="text"
            className="input"
            placeholder="Add new chapter name (e.g., Sexual Reproduction in Flowering Plants)"
            value={newName}
            disabled={adding}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }} disabled={adding || !newName.trim()}>
            {adding ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
            {adding ? 'Adding...' : 'Add Chapter'}
          </button>
        </form>
      </div>

      <div className="card">
        {loading ? (
          <div>Loading chapters...</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Chapter Name</th>
                  <th>Questions</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {regularChapters.map((c, idx) => (
                  <tr key={c.id}>
                    <td>{c.chapter_number}</td>
                    <td>
                      {editing?.id === c.id ? (
                        <form onSubmit={handleUpdate} style={{ display: 'flex', gap: 8 }}>
                          <input
                            type="text"
                            className="input"
                            value={editName}
                            disabled={savingEdit}
                            onChange={(e) => setEditName(e.target.value)}
                          />
                          <button type="submit" className="btn btn-primary btn-sm" disabled={savingEdit}>
                            {savingEdit ? 'Saving...' : 'Save'}
                          </button>
                          <button type="button" className="btn btn-outline btn-sm" disabled={savingEdit} onClick={() => setEditing(null)}>
                            Cancel
                          </button>
                        </form>
                      ) : (
                        c.name
                      )}
                    </td>
                    <td>{c.question_count}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button type="button" className="btn btn-outline btn-sm" disabled={idx === 0 || reordering} onClick={() => moveChapter(idx, -1)}>
                          <ArrowUp size={14} />
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" disabled={idx === regularChapters.length - 1 || reordering} onClick={() => moveChapter(idx, 1)}>
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setEditing(c);
                            setEditName(c.name);
                          }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setDeleteTarget(c)}>
                          <Trash2 size={14} color="var(--danger)" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {uncategorised && (
                  <tr style={{ background: 'var(--bg)' }}>
                    <td>—</td>
                    <td>
                      {uncategorised.name} <span className="badge badge-neutral">System Fallback</span>
                    </td>
                    <td>{uncategorised.question_count}</td>
                    <td style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: '0.82rem' }}>Protected</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Chapter"
        message={`Delete "${deleteTarget?.name}"? Any questions currently in this chapter will be moved to Uncategorised for review.`}
        confirmLabel={deleting ? 'Deleting...' : 'Delete Chapter'}
        danger
        onConfirm={handleDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
