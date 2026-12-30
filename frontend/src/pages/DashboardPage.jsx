import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileUp, BookOpen, CheckSquare, RefreshCw } from 'lucide-react';
import api from '../services/api';
import JobStatusBadge from '../components/common/JobStatusBadge';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setRefreshing(true);
    try {
      const [statsRes, jobsRes] = await Promise.all([
        api.get('/questions/stats'),
        api.get('/jobs?limit=6'),
      ]);
      setStats(statsRes.data.data);
      setJobs(jobsRes.data.data || []);
    } catch {
      // Keep existing dashboard state if background refresh fails
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard({ silent: true });
    const timer = setInterval(() => loadDashboard({ silent: true }), 10000);
    return () => clearInterval(timer);
  }, [loadDashboard]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Overview of your question banks, uploaded papers, and processing jobs.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-outline" disabled={refreshing} onClick={() => loadDashboard()}>
            <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <Link to="/subjects" className="btn btn-outline">
            <BookOpen size={16} />
            Manage Subjects
          </Link>
          <Link to="/upload" className="btn btn-primary">
            <FileUp size={16} />
            Upload Papers
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Subjects</span>
          <span className="stat-value">{initialLoading ? '—' : stats?.totalSubjects ?? 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Uploaded Papers</span>
          <span className="stat-value">{initialLoading ? '—' : stats?.totalPapers ?? 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Unique Questions</span>
          <span className="stat-value">{initialLoading ? '—' : stats?.uniqueQuestions ?? 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Source Occurrences</span>
          <span className="stat-value">{initialLoading ? '—' : stats?.totalSourceOccurrences ?? 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Raw Extracted</span>
          <span className="stat-value">{initialLoading ? '—' : stats?.rawExtractedOccurrences ?? 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Awaiting Review</span>
          <span className="stat-value" style={{ color: stats?.awaitingReview > 0 ? 'var(--warning)' : 'inherit' }}>
            {initialLoading ? '—' : stats?.awaitingReview ?? 0}
          </span>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>Recent Processing Jobs</h3>
          <Link to="/jobs" style={{ fontSize: '0.88rem' }}>View all</Link>
        </div>

        {jobs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No papers processed yet. Upload a PDF to get started.</p>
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
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td>{job.uploaded_files?.original_filename || 'Unknown.pdf'}</td>
                    <td>{job.subjects?.name || '—'}</td>
                    <td>{String(job.current_stage || '').replace(/_/g, ' ')}</td>
                    <td>{job.progress_percent}%</td>
                    <td><JobStatusBadge status={job.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {stats?.awaitingReview > 0 && (
        <div className="card" style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckSquare size={20} color="var(--warning)" />
            <span>You have <strong>{stats.awaitingReview}</strong> items awaiting manual review.</span>
          </div>
          <Link to="/reviews" className="btn btn-outline btn-sm">Open Review Queue</Link>
        </div>
      )}
    </div>
  );
}
