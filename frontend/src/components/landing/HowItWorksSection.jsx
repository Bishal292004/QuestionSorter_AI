import React from 'react';
import { UploadCloud, Cpu, ClipboardCheck, Download } from 'lucide-react';

const STEPS = [
  {
    step: '01',
    icon: UploadCloud,
    title: 'Upload Question Papers',
    description: 'Select your subject and upload one or multiple previous-year PDFs—digital, scanned, or mixed.',
  },
  {
    step: '02',
    icon: Cpu,
    title: 'AI Processing',
    description: 'The system extracts text, identifies actual questions, detects duplicates, and maps them to chapters.',
  },
  {
    step: '03',
    icon: ClipboardCheck,
    title: 'Review Questions',
    description: 'Check any flagged items in the Review Queue to edit wording, confirm chapters, or merge near-duplicates.',
  },
  {
    step: '04',
    icon: Download,
    title: 'Study and Export',
    description: 'Search and filter your chapter-wise question bank or download clean TXT collections for offline revision.',
  },
];

export default function HowItWorksSection() {
  return (
    <section id="how-it-works" className="landing-section landing-section-alt">
      <div className="landing-container">
        <div className="landing-section-head">
          <h2 className="landing-section-title">How It Works</h2>
          <p className="landing-section-subtitle">
            Go from scattered PDF papers to an organised chapter-wise question bank in four steps.
          </p>
        </div>

        <div className="landing-steps-grid">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="card landing-step-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div className="landing-icon-box">
                    <Icon size={20} />
                  </div>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent)' }}>
                    STEP {item.step}
                  </span>
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: '1.05rem' }}>{item.title}</h3>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
