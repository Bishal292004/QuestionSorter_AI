import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, RotateCcw, XCircle } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import JobStatusBadge from '../components/common/JobStatusBadge';

export default function ProcessingHistoryPage() {
  const toast = useToast();
  const [jobs, setJobs] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyById, setBusyById] = useState({});

  const loadJobs = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await api.get('/jobs');
      setJobs(res.data.data || []);
    } catch (err) {
      if (!silent) toast.error(err.message);
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadJobs({ silent: true });
    const timer = setInterval(() => loadJobs({ silent: true }), 5000);
    return () => clearInterval(timer);
  }, [loadJobs]);

  const handleRetry = async (jobId) => {
    if (busyById[jobId]) return;
    setBusyById((prev) => ({ ...prev, [jobId]: 'retrying' }));
    try {
      const res = await api.post(`/jobs/${jobId}/retry`);
      const updated = res.data.data;
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, ...updated } : j)));
      toast.success('Job re-queued');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyById((prev) => {
        const copy = { ...prev };
        delete copy[jobId];
        return copy;
      });
    }
  };

  const handleCancel = async (jobId) => {
    if (busyById[jobId]) return;
    setBusyById((prev) => ({ ...prev, [jobId]: 'cancelling' }));
    try {
      const res = await api.post(`/jobs/${jobId}/cancel`);
      const updated = res.data.data;
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, ...updated } : j)));
      toast.info('Job cancelled');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyById((prev) => {
        const copy = { ...prev };
        delete copy[jobId];
        return copy;
      });
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Processing History</h1>
          <p className="page-subtitle">Live status of PDF extraction, AI parsing, classification, and deduplication jobs.</p>
        </div>
        <button type="button" className="btn btn-outline" disabled={refreshing} onClick={() => loadJobs()}>
          <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="card">
        {initialLoading ? (
          <div>Loading jobs...</div>
        ) : jobs.length === 0 ? (
          <div style={{ color: 'var(--text-muted)' }}>No processing jobs found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>File</th>
                  <th>Subject</th>
                  <th>Stage</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th>Error</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const busy = busyById[job.id];
                  return (
                    <tr key={job.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{job.uploaded_files?.original_filename || 'Unknown.pdf'}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {new Date(job.created_at).toLocaleString()}
                        </div>
                      </td>
                      <td>{job.subjects?.name || '—'}</td>
                      <td>{String(job.current_stage || '').replace(/_/g, ' ')}</td>
                      <td>{job.progress_percent}%</td>
                      <td><JobStatusBadge status={job.status} /></td>
                      <td style={{ maxWidth: 240, fontSize: '0.82rem', color: 'var(--danger)' }}>
                        {job.last_error || '—'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          {['failed', 'cancelled'].includes(job.status) && (
                            <button type="button" className="btn btn-outline btn-sm" disabled={Boolean(busy)} onClick={() => handleRetry(job.id)}>
                              {busy === 'retrying' ? <Loader2 size={14} className="spin" /> : <RotateCcw size={14} />}
                              {busy === 'retrying' ? 'Retrying...' : 'Retry'}
                            </button>
                          )}
                          {!['completed', 'failed', 'cancelled'].includes(job.status) && (
                            <button type="button" className="btn btn-outline btn-sm" disabled={Boolean(busy)} onClick={() => handleCancel(job.id)}>
                              {busy === 'cancelling' ? <Loader2 size={14} className="spin" /> : <XCircle size={14} />}
                              {busy === 'cancelling' ? 'Cancelling...' : 'Cancel'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
