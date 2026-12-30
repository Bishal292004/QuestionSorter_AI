import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Menu, X, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function LandingNavbar() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '#home', label: 'Home' },
    { href: '#features', label: 'Features' },
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#about', label: 'About' },
    { href: '#contact', label: 'Contact' },
  ];

  const handleAnchorClick = () => {
    setMobileOpen(false);
  };

  return (
    <header className="landing-nav-wrap">
      <div className="landing-container landing-nav">
        <a href="#home" className="landing-brand">
          <BookOpen size={24} />
          <span>QuestionSorter AI</span>
        </a>

        <nav className="landing-nav-links" aria-label="Primary navigation">
          {navLinks.map((item) => (
            <a key={item.href} href={item.href} className="landing-nav-link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="landing-nav-actions">
          {user ? (
            <Link to="/dashboard" className="btn btn-primary">
              Go to Dashboard <ArrowRight size={16} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary">
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="btn btn-outline btn-sm landing-mobile-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="landing-mobile-menu">
          <div className="landing-container" style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 16 }}>
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="landing-nav-link"
                onClick={handleAnchorClick}
              >
                {item.label}
              </a>
            ))}
            <div style={{ display: 'flex', gap: 10, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
              {user ? (
                <Link to="/dashboard" className="btn btn-primary" style={{ flex: 1 }} onClick={handleAnchorClick}>
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/login" className="btn btn-outline" style={{ flex: 1 }} onClick={handleAnchorClick}>
                    Login
                  </Link>
                  <Link to="/register" className="btn btn-primary" style={{ flex: 1 }} onClick={handleAnchorClick}>
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
