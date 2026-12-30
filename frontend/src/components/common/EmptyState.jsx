import React from 'react';

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '44px 20px' }}>
      {Icon && (
        <div style={{ color: 'var(--text-muted)', marginBottom: 12 }}>
          <Icon size={36} />
        </div>
      )}
      <h3 style={{ margin: '0 0 6px' }}>{title}</h3>
      <p style={{ margin: '0 auto 18px', maxWidth: 420, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
        {description}
      </p>
      {action}
    </div>
  );
}
