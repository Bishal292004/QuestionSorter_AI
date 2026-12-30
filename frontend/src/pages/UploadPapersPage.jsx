import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileUp, FileText, X, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

export default function UploadPapersPage() {
  const toast = useToast();
  const fileInputRef = useRef(null);
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState('');
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState([]);

  useEffect(() => {
    api
      .get('/subjects')
      .then((res) => {
        const list = res.data.data || [];
        setSubjects(list);
        if (list.length > 0) setSubjectId(list[0].id);
      })
      .catch((err) => toast.error(err.message));
  }, []);

  const addFiles = (incoming) => {
    const pdfs = Array.from(incoming).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfs.length !== incoming.length) {
      toast.error('Only PDF files are accepted');
    }
    setFiles((prev) => [...prev, ...pdfs]);
  };

  const removeFile = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!subjectId) return toast.error('Please select a subject');
    if (files.length === 0) return toast.error('Please select at least one PDF');

    const formData = new FormData();
    formData.append('subjectId', subjectId);
    files.forEach((f) => formData.append('files', f));

    setUploading(true);
    setProgress(0);
    try {
      const res = await api.post('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });
      setResults(res.data.data || []);
      setFiles([]);
      toast.success('Upload complete! Processing jobs queued.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Upload Question Papers</h1>
          <p className="page-subtitle">Upload digital, scanned, or mixed PDF question papers for automatic extraction and sorting.</p>
        </div>
      </div>

      <form onSubmit={handleUpload} className="card">
        <div className="form-group">
          <label className="form-label">Target Subject *</label>
          <select className="select" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} required>
            <option value="">Select a subject...</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.chapter_count} chapters)
              </option>
            ))}
          </select>
        </div>

        <div
          className={`dropzone ${dragActive ? 'active' : ''}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            addFiles(e.dataTransfer.files);
          }}
        >
          <FileUp size={32} color="var(--primary)" />
          <p style={{ margin: '10px 0 4px', fontWeight: 600 }}>Click or drag &amp; drop PDF files here</p>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Supports multiple digital, scanned, and mixed PDFs (max 25 MB per file)
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            hidden
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>

        {files.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <h4 style={{ margin: '0 0 10px' }}>Selected Files ({files.length})</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {files.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FileText size={16} color="var(--primary)" />
                    <span>{f.name}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      ({(f.size / 1024 / 1024).toFixed(2)} MB)
                    </span>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => removeFile(idx)}>
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {uploading && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: '0.86rem', marginBottom: 4 }}>Uploading... {progress}%</div>
            <div style={{ height: 8, background: 'var(--border)', borderRadius: 99 }}>
              <div style={{ width: `${progress}%`, height: '100%', background: 'var(--primary)', borderRadius: 99 }} />
            </div>
          </div>
        )}

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary" disabled={uploading || files.length === 0}>
            {uploading ? <Loader2 size={16} className="spin" /> : <FileUp size={16} />}
            {uploading ? `Uploading (${progress}%)...` : `Upload & Queue ${files.length || ''} PDF(s)`}
          </button>
        </div>
      </form>

      {results.length > 0 && (
        <div className="card" style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Upload Results</h3>
            <Link to="/jobs" className="btn btn-outline btn-sm">View Processing History</Link>
          </div>
          {results.map((r, idx) => (
            <div key={idx} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <strong>{r.file?.original_filename}</strong> — {r.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
