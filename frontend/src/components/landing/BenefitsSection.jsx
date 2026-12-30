import React from 'react';
import { CheckCircle2 } from 'lucide-react';

const BENEFITS = [
  'Saves hours of manual copying and chapter-by-chapter sorting.',
  'Helps you spot recurring questions across multiple exam years.',
  'Makes chapter-wise revision structured and straightforward.',
  'Reduces the hassle of switching between dozens of separate PDFs.',
  'Highlights frequently tested topics through consolidated question lists.',
  'Provides a single, searchable study repository tailored to your syllabus.',
  'Supports focused, offline revision via clean chapter-wise TXT exports.',
];

export default function BenefitsSection() {
  return (
    <section className="landing-section landing-section-alt">
      <div className="landing-container">
        <div className="landing-section-head">
          <h2 className="landing-section-title">How It Helps Students Prepare</h2>
          <p className="landing-section-subtitle">
            Spend less time organising study material and more time practising actual exam questions.
          </p>
        </div>

        <div className="card landing-benefits-card">
          <div className="landing-benefits-grid">
            {BENEFITS.map((benefit) => (
              <div key={benefit} className="landing-benefit-item">
                <CheckCircle2 size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{benefit}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
