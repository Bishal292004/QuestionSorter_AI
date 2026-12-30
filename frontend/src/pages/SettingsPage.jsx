import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { user, backendSetup } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState('');
  const [aiConfig, setAiConfig] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/profile')
      .then((res) => setFullName(res.data.data?.full_name || ''))
      .catch(() => {});
    api
      .get('/config/ai')
      .then((res) => setAiConfig(res.data.data))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/profile', { full_name: fullName });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage your profile and view server-side AI &amp; system configuration.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Account Profile</h3>
          <form onSubmit={handleSaveProfile}>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input type="text" className="input" value={user?.email || ''} disabled />
            </div>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <Loader2 size={15} className="spin" /> : null}
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>AI Processing Gateway</h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            AI keys and model routing are managed securely on the backend via environment variables.
          </p>
          {aiConfig ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.9rem' }}>
              <div>
                <strong>Extraction (Model A):</strong> {aiConfig.routing.extraction.provider} /{' '}
                <code>{aiConfig.routing.extraction.model}</code>
              </div>
              <div>
                <strong>Classification (Model B):</strong> {aiConfig.routing.classification.provider} /{' '}
                <code>{aiConfig.routing.classification.model}</code>
              </div>
              <div>
                <strong>Fallback:</strong> {aiConfig.routing.fallback.provider} /{' '}
                <code>{aiConfig.routing.fallback.model}</code>
              </div>
              <div>
                <strong>Confidence Threshold:</strong> {aiConfig.routing.confidenceThreshold}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                {aiConfig.providers.map((p) => (
                  <span key={p.name} className={`badge ${p.configured ? 'badge-success' : 'badge-neutral'}`}>
                    {p.name}: {p.configured ? 'Configured' : 'Not set'}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>Unavailable while backend is unconfigured.</p>
          )}
        </div>
      </div>

      {backendSetup && (
        <div className="card" style={{ marginTop: 20 }}>
          <h3 style={{ marginTop: 0 }}>System Status</h3>
          <p style={{ margin: 0, fontSize: '0.9rem' }}>
            Supabase: <strong>{backendSetup.supabaseConfigured ? 'Connected' : 'Missing credentials'}</strong> |{' '}
            Missing keys: {backendSetup.missing.length ? backendSetup.missing.join(', ') : 'None'}
          </p>
        </div>
      )}
    </div>
  );
}
