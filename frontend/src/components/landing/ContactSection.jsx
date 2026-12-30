import React from 'react';
import { Mail } from 'lucide-react';

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || 'bishalnath438@gmail.com';

export default function ContactSection() {
  return (
    <section id="contact" className="landing-section">
      <div className="landing-container">
        <div className="card landing-contact-card">
          <h2 style={{ margin: '0 0 10px', fontSize: '1.5rem' }}>
            Have questions, suggestions, or feedback?
          </h2>
          <p style={{ margin: '0 auto 22px', maxWidth: 620, color: 'var(--text-muted)' }}>
            We would love to hear from you. Whether you have encountered an issue, want to suggest
            an improvement, or simply have a question about the platform, feel free to get in touch.
          </p>

          <div className="landing-contact-details">
            <a href={`mailto:${CONTACT_EMAIL}`} className="btn btn-primary">
              <Mail size={16} />
              <span>{CONTACT_EMAIL}</span>
            </a>
            <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              General enquiries, technical support, feedback, and suggestions.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
