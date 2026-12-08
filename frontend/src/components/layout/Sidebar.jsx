import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, User, Linkedin, Briefcase, FileText,
  ClipboardList, Shield, Activity, BarChart2, Settings, CreditCard,
  ChevronLeft, ChevronRight, LogOut, Zap, X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

const NAV_ITEMS = [
  { icon: LayoutDashboard, label: 'Overview', path: '/dashboard' },
  { icon: User, label: 'My Profile', path: '/profile' },
  { icon: Linkedin, label: 'LinkedIn', path: '/linkedin' },
  { icon: Briefcase, label: 'Jobs & Matches', path: '/jobs' },
  { icon: FileText, label: 'Resumes & Letters', path: '/resume' },
  { icon: ClipboardList, label: 'Applications', path: '/applications' },
  { icon: Shield, label: 'Permissions', path: '/permissions' },
  { icon: Activity, label: 'Live Activity', path: '/agent-activity' },
  { icon: BarChart2, label: 'Analytics', path: '/analytics' },
  { icon: CreditCard, label: 'Plans & Credits', path: '/pricing' },
  { icon: Settings, label: 'Settings', path: '/settings' },
];

export default function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/auth/login');
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(11, 15, 20, 0.52)',
            backdropFilter: 'blur(4px)',
            zIndex: 95,
          }}
        />
      )}

      <aside
        aria-label="Primary Navigation"
        className={`cc-sidebar ${mobileOpen ? 'open' : ''}`}
        style={{
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          width: collapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-width)',
          background: 'rgba(11, 15, 20, 0.94)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          color: '#FFFFFF',
          borderRight: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          transition: 'width var(--transition-base), transform var(--transition-base)',
          zIndex: 100,
          overflowX: 'hidden',
          overflowY: 'auto',
        }}
      >
        {/* Brand Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '16px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          minHeight: 'var(--header-height)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              flexShrink: 0,
              background: 'var(--c-accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 16px rgba(13, 148, 136, 0.45)',
            }}>
              <Zap size={18} color="#FFFFFF" />
            </div>
            {!collapsed && (
              <div style={{ minWidth: 0 }}>
                <div style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: 17,
                  color: '#FFFFFF',
                  lineHeight: 1.15,
                  letterSpacing: '-0.02em',
                }}>
                  Mauka
                </div>
                <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.6)', fontWeight: 500 }}>
                  Opportunity Copilot
                </div>
              </div>
            )}
          </div>

          {mobileOpen && (
            <button
              onClick={onCloseMobile}
              aria-label="Close navigation"
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: 'none',
                borderRadius: 8,
                color: '#FFFFFF',
                width: 32,
                height: 32,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav style={{ flex: 1, padding: '14px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {NAV_ITEMS.map(({ icon: Icon, label, path }) => (
            <NavLink
              key={path}
              to={path}
              onClick={onCloseMobile}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 'var(--radius-md)',
                textDecoration: 'none',
                transition: 'all var(--transition-fast)',
                color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.68)',
                background: isActive ? 'var(--c-accent)' : 'transparent',
                fontWeight: isActive ? 600 : 500,
                fontSize: 13.5,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                boxShadow: isActive ? '0 4px 14px rgba(13, 148, 136, 0.38)' : 'none',
              })}
            >
              <Icon size={17} style={{ flexShrink: 0 }} />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* User Profile & Footer Controls */}
        <div style={{ padding: '12px 10px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
          {!collapsed && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              marginBottom: 8,
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              borderRadius: 'var(--radius-md)',
            }}>
              <div style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'var(--c-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                fontWeight: 700,
                color: '#FFFFFF',
                flexShrink: 0,
              }}>
                {user?.firstName?.[0]}{user?.lastName?.[0]}
              </div>
              <div style={{ overflow: 'hidden', flex: 1 }}>
                <div className="truncate" style={{ fontSize: 13, fontWeight: 600, color: '#FFFFFF' }}>
                  {user?.firstName} {user?.lastName}
                </div>
                <div className="truncate" style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.55)' }}>
                  {user?.email}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={handleLogout}
              title="Sign out"
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '9px 10px',
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 'var(--radius-md)',
                color: 'rgba(255, 255, 255, 0.85)',
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <LogOut size={15} />
              {!collapsed && <span>Sign Out</span>}
            </button>

            <button
              onClick={onToggle}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="cc-desktop-only"
              style={{
                width: 38,
                height: 38,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 'var(--radius-md)',
                color: '#FFFFFF',
                cursor: 'pointer',
              }}
            >
              {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
