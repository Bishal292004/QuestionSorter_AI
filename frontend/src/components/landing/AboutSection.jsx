import React from 'react';
import { Layers, ShieldCheck, FileCheck2 } from 'lucide-react';

export default function AboutSection() {
  return (
    <section id="about" className="landing-section">
      <div className="landing-container landing-about-grid">
        <div>
          <h2 className="landing-section-title" style={{ textAlign: 'left', marginBottom: 14 }}>
            Built to Solve the Hardest Part of Exam Prep: Sorting Papers
          </h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 14 }}>
            Preparing for board or university exams often means downloading dozens of previous-year
            question paper PDFs and manually hunting for which questions belong to which chapter.
          </p>
          <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
            QuestionSorter AI automates that tedious sorting process. It extracts questions from
            your uploaded PDFs, groups unique questions under your syllabus chapters, flags similar
            or repeated questions, and preserves the exact source paper and page number for every
            occurrence.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <div className="landing-icon-box"><Layers size={18} /></div>
            <div>
              <h4 style={{ margin: '0 0 4px' }}>Unique Questions, Full History</h4>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Repeated questions are stored once while keeping links to every paper and page where they appeared.
              </p>
            </div>
          </div>

          <div className="card" style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <div className="landing-icon-box"><FileCheck2 size={18} /></div>
            <div>
              <h4 style={{ margin: '0 0 4px' }}>Human-in-the-Loop Accuracy</h4>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Low-confidence classifications and near-duplicates are routed to a Review Queue so you stay in control.
              </p>
            </div>
          </div>

          <div className="card" style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <div className="landing-icon-box"><ShieldCheck size={18} /></div>
            <div>
              <h4 style={{ margin: '0 0 4px' }}>Private Student Workspaces</h4>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Each account has its own isolated subjects, uploaded PDFs, and chapter-wise question bank.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
