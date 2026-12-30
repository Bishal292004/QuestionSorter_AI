import React from 'react';

export default function JobStatusBadge({ status }) {
  const map = {
    completed: 'badge-success',
    failed: 'badge-danger',
    cancelled: 'badge-neutral',
    retry_waiting: 'badge-warning',
    queued: 'badge-info',
    uploaded: 'badge-info',
  };
  const cls = map[status] || 'badge-teal';
  return <span className={`badge ${cls}`}>{String(status || 'unknown').replace(/_/g, ' ')}</span>;
}
