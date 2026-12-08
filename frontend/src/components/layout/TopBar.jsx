import React, { useState } from 'react';
import { Bell, Menu, Play, Pause, Square, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { agentAPI } from '../../services/api.js';
import toast from 'react-hot-toast';

export default function TopBar({ sidebarCollapsed, onToggleSidebar }) {
  const { user, updateUser } = useAuth();
  const { unreadCount, resetUnread } = useSocket();
  const [agentLoading, setAgentLoading] = useState(false);
  const navigate = useNavigate();

  const agentStatus = user?.agentStatus || 'stopped';

  const handleAgentAction = async (action) => {
    setAgentLoading(true);
    try {
      if (action === 'start') {
        await agentAPI.start();
        updateUser({ agentStatus: 'running' });
        toast.success('Agent started — running discovery cycle');
      } else if (action === 'pause') {
        await agentAPI.pause();
        updateUser({ agentStatus: 'paused' });
        toast('Agent paused');
      } else if (action === 'stop') {
        await agentAPI.stop();
        updateUser({ agentStatus: 'stopped' });
        toast('Agent stopped');
      } else if (action === 'run-now') {
        await agentAPI.runNow();
        toast.success('Discovery cycle triggered');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Agent action failed');
    } finally {
      setAgentLoading(false);
    }
  };

  return (
    <header
      className="cc-topbar"
      style={{
        position: 'fixed',
        top: 0,
        left: sidebarCollapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-width)',
        right: 0,
        height: 'var(--header-height)',
        background: 'rgba(248, 250, 252, 0.9)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--color-border)',
        display: 'flex',
        alignItems: 'center',
        padding: '0 24px',
        gap: 14,
        zIndex: 50,
        transition: 'left var(--transition-base)',
      }}
    >
      <button onClick={onToggleSidebar} className="btn-icon" aria-label="Toggle navigation" title="Toggle navigation">
        <Menu size={18} />
      </button>

      {/* Agent status + controls */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '6px 14px',
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-full)',
        boxShadow: 'var(--shadow-sm)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className={`agent-pulse ${agentStatus === 'running' ? '' : agentStatus}`} />
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-primary)' }}>
            Agent {agentStatus === 'running' ? 'Active' : agentStatus === 'paused' ? 'Paused' : 'Standby'}
          </span>
        </div>

        <div style={{ width: 1, height: 16, background: 'var(--color-border)' }} />

        {agentStatus !== 'running' ? (
          <button
            onClick={() => handleAgentAction('start')}
            disabled={agentLoading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 12px',
              background: 'var(--c-accent)',
              border: 'none',
              borderRadius: 'var(--radius-full)',
              cursor: 'pointer',
              color: '#F8FAFC',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <Play size={12} /> Start
          </button>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              onClick={() => handleAgentAction('run-now')}
              disabled={agentLoading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 11px',
                background: 'rgba(79, 70, 229, 0.1)',
                border: '1px solid rgba(79, 70, 229, 0.25)',
                borderRadius: 'var(--radius-full)',
                cursor: 'pointer',
                color: 'var(--c-accent)',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <Zap size={12} /> Run Now
            </button>
            <button
              onClick={() => handleAgentAction('pause')}
              disabled={agentLoading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 10px',
                background: 'rgba(15, 23, 42, 0.06)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-full)',
                cursor: 'pointer',
                color: 'var(--c-primary)',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <Pause size={12} /> Pause
            </button>
            <button
              onClick={() => handleAgentAction('stop')}
              disabled={agentLoading}
              aria-label="Stop agent"
              title="Stop agent"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 26,
                height: 26,
                background: 'rgba(15, 23, 42, 0.06)',
                border: '1px solid var(--color-border)',
                borderRadius: '50%',
                cursor: 'pointer',
                color: 'var(--c-primary)',
              }}
            >
              <Square size={11} />
            </button>
          </div>
        )}
      </div>

      {/* Right actions */}
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          className="btn-icon"
          aria-label="Notifications"
          onClick={() => {
            resetUnread();
            navigate('/agent-activity');
          }}
          style={{ position: 'relative' }}
        >
          <Bell size={17} />
          {unreadCount > 0 && (
            <span style={{
              position: 'absolute',
              top: -4,
              right: -4,
              minWidth: 18,
              height: 18,
              padding: '0 5px',
              borderRadius: 999,
              background: 'var(--c-accent)',
              color: '#F8FAFC',
              fontSize: 10,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
