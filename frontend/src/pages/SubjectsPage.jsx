import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Plus, Pencil, Trash2, FolderKanban, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';

export default function SubjectsPage() {
  const toast = useToast();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api
      .get('/subjects')
      .then((res) => setSubjects(res.data.data || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (subj) => {
    setEditing(subj);
    setForm({ name: subj.name, code: subj.code || '', description: subj.description || '' });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      if (editing) {
        const res = await api.patch(`/subjects/${editing.id}`, form);
        const updated = res.data.data;
        setSubjects((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)));
        toast.success('Subject updated');
      } else {
        const res = await api.post('/subjects', form);
        const created = { ...res.data.data, chapter_count: 1, file_count: 0, question_count: 0 };
        setSubjects((prev) => [created, ...prev]);
        toast.success('Subject created');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/subjects/${deleteTarget.id}`);
      setSubjects((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      toast.success('Subject deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Subjects</h1>
          <p className="page-subtitle">Create subjects and configure chapter lists before uploading papers.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          New Subject
        </button>
      </div>

      {loading ? (
        <div className="card">Loading subjects...</div>
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No subjects yet"
          description="Create your first subject (e.g., Biology, Physics, Mathematics) and add its chapters."
          action={
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> Create Subject
            </button>
          }
        />
      ) : (
        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))' }}>
          {subjects.map((s) => (
            <div key={s.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ margin: 0 }}>{s.name}</h3>
                  {s.code && <span className="badge badge-info" style={{ marginTop: 4 }}>{s.code}</span>}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(s)}>
                    <Pencil size={14} />
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setDeleteTarget(s)}>
                    <Trash2 size={14} color="var(--danger)" />
                  </button>
                </div>
              </div>

              {s.description && (
                <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>{s.description}</p>
              )}

              <div style={{ display: 'flex', gap: 12, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                <span>{s.chapter_count} chapters</span>
                <span>{s.file_count} papers</span>
                <span>{s.question_count} questions</span>
              </div>

              <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                <Link to={`/subjects/${s.id}/chapters`} className="btn btn-outline" style={{ width: '100%' }}>
                  <FolderKanban size={16} />
                  Manage Chapters
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <h3 style={{ marginTop: 0 }}>{editing ? 'Edit Subject' : 'Create Subject'}</h3>
            <form onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Subject Name *</label>
                <input
                  type="text"
                  className="input"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Biology"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Subject Code</label>
                <input
                  type="text"
                  className="input"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="e.g. BIO-12"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" disabled={saving} onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <Loader2 size={15} className="spin" /> : null}
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Subject"
        message={`Deleting "${deleteTarget?.name}" will also delete all its chapters, uploaded papers, and questions. This cannot be undone.`}
        confirmLabel={deleting ? 'Deleting...' : 'Delete Subject'}
        danger
        onConfirm={handleDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
