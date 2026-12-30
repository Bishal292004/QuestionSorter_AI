import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CheckSquare,
  FileUp,
  History,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Settings,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AppLayout() {
  const { user, signOut, backendSetup } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login');
    } finally {
      setSigningOut(false);
    }
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/subjects', label: 'Subjects', icon: BookOpen },
    { to: '/upload', label: 'Upload Papers', icon: FileUp },
    { to: '/jobs', label: 'Processing History', icon: History },
    { to: '/questions', label: 'Question Bank', icon: Library },
    { to: '/reviews', label: 'Review Queue', icon: CheckSquare },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <BookOpen size={22} />
          <span>QuestionSorter AI</span>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '0 10px 8px', wordBreak: 'break-all' }}>
            {user?.email}
          </div>
          <button type="button" className="btn btn-outline" style={{ width: '100%' }} disabled={signingOut} onClick={handleLogout}>
            {signingOut ? <Loader2 size={16} className="spin" /> : <LogOut size={16} />}
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="btn btn-outline btn-sm mobile-menu-btn"
            onClick={() => setSidebarOpen((v) => !v)}
          >
            <Menu size={18} />
          </button>
          <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            AI-Powered Chapter-Wise Question Paper Sorter
          </div>
          <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>
            {user?.user_metadata?.full_name || user?.email}
          </div>
        </header>

        <main className="page-content">
          {backendSetup && !backendSetup.configured && (
            <div className="banner banner-warning">
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Setup mode:</strong> Backend credentials are missing ({backendSetup.missing.join(', ')}).
                Add them to <code>backend/.env</code> to enable database &amp; AI processing.
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
