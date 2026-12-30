import React from 'react';
import {
  Brain,
  CheckSquare,
  CopyCheck,
  Download,
  FileSearch,
  FolderTree,
  Library,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Brain,
    title: 'AI-Powered Question Extraction',
    description:
      'Extract actual examination questions from digital, scanned, and mixed PDF papers while filtering out headers and instructions.',
    status: 'Available',
  },
  {
    icon: FolderTree,
    title: 'Automatic Chapter-Wise Organisation',
    description:
      'Automatically classify questions into your custom subject chapters based on the core concepts needed to solve them.',
    status: 'Available',
  },
  {
    icon: CopyCheck,
    title: 'Duplicate Question Detection',
    description:
      'Detect exact and near-duplicate questions across multiple papers and keep one clean, consolidated question record.',
    status: 'Available',
  },
  {
    icon: CheckSquare,
    title: 'Question Review and Management',
    description:
      'Review uncertain classifications, edit question text, merge confirmed duplicates, and approve items before finalising.',
    status: 'Available',
  },
  {
    icon: FileSearch,
    title: 'Source Paper Tracking',
    description:
      'Retain references to every original PDF, page number, and question number so you can trace where each question appeared.',
    status: 'Available',
  },
  {
    icon: Library,
    title: 'Centralised Question Repository',
    description:
      'Search, filter, and browse all organised questions from a single workspace instead of juggling dozens of PDF files.',
    status: 'Available',
  },
  {
    icon: Download,
    title: 'Easy Export and Download',
    description:
      'Export filtered chapter-wise question collections as clean UTF-8 TXT files with source references. PDF export is planned next.',
    status: 'TXT Live • PDF Planned',
  },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="landing-section">
      <div className="landing-container">
        <div className="landing-section-head">
          <h2 className="landing-section-title">Everything You Need to Organise Exam Papers</h2>
          <p className="landing-section-subtitle">
            Built for students and educators working with multi-year PDF question papers.
          </p>
        </div>

        <div className="landing-features-grid">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <article key={feat.title} className="card landing-feature-card">
                <div className="landing-feature-top">
                  <div className="landing-icon-box">
                    <Icon size={20} />
                  </div>
                  <span className="badge badge-neutral">{feat.status}</span>
                </div>
                <h3 style={{ margin: '14px 0 8px', fontSize: '1.05rem' }}>{feat.title}</h3>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  {feat.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
