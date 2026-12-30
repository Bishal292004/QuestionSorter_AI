import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || 'bishalnath438@gmail.com';

export default function LandingFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="landing-footer">
      <div className="landing-container landing-footer-grid">
        <div>
          <div className="landing-brand" style={{ marginBottom: 10 }}>
            <BookOpen size={22} />
            <span>QuestionSorter AI</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)', maxWidth: 320 }}>
            An AI-powered platform for organising previous-year question papers chapter-wise with
            duplicate detection and source-paper tracking.
          </p>
        </div>

        <div>
          <h4 className="landing-footer-heading">Quick Links</h4>
          <ul className="landing-footer-list">
            <li><a href="#home">Home</a></li>
            <li><a href="#features">Features</a></li>
            <li><a href="#how-it-works">How It Works</a></li>
            <li><a href="#about">About</a></li>
            <li><a href="#contact">Contact</a></li>
          </ul>
        </div>

        <div>
          <h4 className="landing-footer-heading">Account</h4>
          <ul className="landing-footer-list">
            <li><Link to="/login">Login</Link></li>
            <li><Link to="/register">Register</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="landing-footer-heading">Support</h4>
          <ul className="landing-footer-list">
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </li>
          </ul>
        </div>
      </div>

      <div className="landing-container landing-footer-bottom">
        <span>&copy; {currentYear} QuestionSorter AI. All rights reserved.</span>
      </div>
    </footer>
  );
}
