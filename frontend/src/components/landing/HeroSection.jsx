import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileText, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function HeroSection() {
  const { user } = useAuth();

  return (
    <section id="home" className="landing-hero">
      <div className="landing-container landing-hero-grid">
        <div>
          <div className="landing-eyebrow">
            <Sparkles size={14} />
            <span>AI-Powered Chapter-Wise Question Bank</span>
          </div>
          <h1 className="landing-hero-title">
            Smarter Exam Preparation Starts with Organised Questions.
          </h1>
          <p className="landing-hero-desc">
            An intelligent question paper management platform designed to help students organise
            previous-year question papers, identify frequently asked questions, and prepare more
            effectively. Upload your question papers, let AI organise them chapter-wise, and focus
            on what matters most.
          </p>

          <div className="landing-hero-ctas">
            {user ? (
              <Link to="/dashboard" className="btn btn-primary landing-btn-lg">
                Go to Dashboard <ArrowRight size={17} />
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary landing-btn-lg">
                  Get Started <ArrowRight size={17} />
                </Link>
                <Link to="/login" className="btn btn-outline landing-btn-lg">
                  Login
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="landing-preview-card" aria-label="Application preview">
          <div className="landing-preview-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: '0.9rem' }}>
              <FileText size={16} color="var(--primary)" />
              <span>Question Bank Preview — Biology</span>
            </div>
            <span className="badge badge-teal">Chapter-Wise View</span>
          </div>

          <div className="landing-preview-item">
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="badge badge-info">Ch 1: Sexual Reproduction</span>
              <span className="badge badge-success">
                <CheckCircle2 size={12} /> Verified
              </span>
            </div>
            <p style={{ margin: '0 0 8px', fontSize: '0.88rem', fontWeight: 500 }}>
              Q1. Explain the process of double fertilization in angiosperms.
            </p>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Sources: Biology_2024.pdf (p. 3) • Biology_2022.pdf (p. 5)
            </div>
          </div>

          <div className="landing-preview-item">
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="badge badge-info">Ch 6: Evolution</span>
              <span className="badge badge-warning">Has Figure</span>
            </div>
            <p style={{ margin: '0 0 8px', fontSize: '0.88rem', fontWeight: 500 }}>
              Q2. Describe adaptive radiation with the example of Darwin&apos;s finches.
            </p>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Sources: Biology_2023.pdf (p. 7)
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
