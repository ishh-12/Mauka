import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar.jsx';
import TopBar from '../components/layout/TopBar.jsx';

export default function DashboardLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 900 : false
  );

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth < 900;
      setIsMobile(mobile);
      if (!mobile) setMobileOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleToggle = () => {
    if (isMobile) setMobileOpen((v) => !v);
    else setSidebarCollapsed((v) => !v);
  };

  return (
    <div style={{
      display: 'flex',
      minHeight: '100vh',
      background: 'var(--color-bg)',
    }}>
      <style>{`
        @media (max-width: 899px) {
          .cc-sidebar {
            transform: translateX(-100%);
            width: var(--sidebar-width) !important;
          }
          .cc-sidebar.open {
            transform: translateX(0);
          }
          .cc-topbar {
            left: 0 !important;
          }
          .cc-main-shell {
            margin-left: 0 !important;
          }
          .cc-desktop-only {
            display: none !important;
          }
        }
      `}</style>

      <Sidebar
        collapsed={!isMobile && sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div
        className="cc-main-shell"
        style={{
          flex: 1,
          marginLeft: isMobile ? 0 : (sidebarCollapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-width)'),
          transition: 'margin-left var(--transition-base)',
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh',
          overflow: 'hidden',
        }}
      >
        <TopBar sidebarCollapsed={!isMobile && sidebarCollapsed} onToggleSidebar={handleToggle} />

        <main style={{
          flex: 1,
          padding: isMobile ? '16px' : '28px 32px',
          overflowY: 'auto',
          overflowX: 'hidden',
          marginTop: 'var(--header-height)',
        }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
