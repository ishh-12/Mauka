import React, { useEffect, useState, useRef } from 'react';
import { Activity, Play, Pause, Square, Zap, RefreshCw } from 'lucide-react';
import { agentAPI } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { formatDistanceToNow, format } from 'date-fns';
import toast from 'react-hot-toast';

const EVENT_ICONS = {
  'discovery-started': '🔍',
  'discovery-completed': '✅',
  'job-found': '✨',
  'resume-generated': '📄',
  'cover-letter-generated': '✉️',
  'application-submitted': '🚀',
  'task-failed': '⚠️',
  'worker-started': '🟢',
  'worker-stopped': '🔴',
  'eligibility-checked': '📋',
  'match-calculated': '📊',
  'default': '⚡',
};

export default function AgentActivityPage() {
  const { user, updateUser } = useAuth();
  const { liveEvents } = useSocket();
  const [status, setStatus] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const feedRef = useRef(null);

  useEffect(() => {
    Promise.all([agentAPI.status(), agentAPI.events()])
      .then(([statusRes, eventsRes]) => {
        setStatus(statusRes.data.data);
        setEvents(eventsRes.data.data.events || []);
      })
      .finally(() => setLoading(false));
  }, []);

  // Scroll to top when new events arrive
  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = 0;
  }, [liveEvents]);

  const handleAction = async (action) => {
    setActionLoading(action);
    try {
      if (action === 'start') { await agentAPI.start(); updateUser({ agentStatus: 'running' }); toast.success('Agent started'); }
      else if (action === 'pause') { await agentAPI.pause(); updateUser({ agentStatus: 'paused' }); toast('Agent paused', { icon: '⏸️' }); }
      else if (action === 'stop') { await agentAPI.stop(); updateUser({ agentStatus: 'stopped' }); toast('Agent stopped', { icon: '⏹️' }); }
      else if (action === 'run-now') { await agentAPI.runNow(); toast.success('Discovery cycle queued — processing in background'); }

      const { data } = await agentAPI.status();
      setStatus(data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading('');
    }
  };

  const agentStatus = user?.agentStatus || 'stopped';
  const allEvents = [...liveEvents.filter((e) => e.isAgentEvent || e.type), ...events].slice(0, 100);

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 'var(--content-max-width)', margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 4 }}>Agent Activity</h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>Real-time view of your autonomous career agent</p>
      </div>

      {/* Agent control panel */}
      <div className="glass-card" style={{ padding: 24, marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div className={`agent-pulse ${agentStatus}`} style={{ width: 14, height: 14 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 18 }}>
                Agent is {agentStatus === 'running' ? 'Running' : agentStatus === 'paused' ? 'Paused' : 'Stopped'}
              </div>
              <div style={{ color: 'var(--color-text-secondary)', fontSize: 13, marginTop: 2 }}>
                {status?.lastRun ? `Last run: ${formatDistanceToNow(new Date(status.lastRun), { addSuffix: true })}` : 'Never run'}
                {status?.nextRun && agentStatus === 'running' && ` · Next: ${formatDistanceToNow(new Date(status.nextRun), { addSuffix: true })}`}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            {agentStatus !== 'running' && (
              <button className="btn-success" onClick={() => handleAction('start')} disabled={!!actionLoading} style={{ gap: 8 }}>
                <Play size={15} /> Start Agent
              </button>
            )}
            {agentStatus === 'running' && (
              <button className="btn-secondary" onClick={() => handleAction('pause')} disabled={!!actionLoading} style={{ gap: 8 }}>
                <Pause size={15} /> Pause
              </button>
            )}
            <button className="btn-primary" onClick={() => handleAction('run-now')} disabled={!!actionLoading} style={{ gap: 8 }}>
              <Zap size={15} /> Run Now
            </button>
            {agentStatus !== 'stopped' && (
              <button className="btn-danger" onClick={() => handleAction('stop')} disabled={!!actionLoading} style={{ gap: 8 }}>
                <Square size={15} /> Stop
              </button>
            )}
            <button className="btn-secondary" onClick={() => handleAction('run-now')} style={{ gap: 8 }}>
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        </div>

        {/* Queue stats */}
        {status?.queueStats && (
          <div style={{ display: 'flex', gap: 16, marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--color-border)', flexWrap: 'wrap' }}>
            {Object.entries(status.queueStats).map(([queue, counts]) => (
              <div key={queue} style={{ padding: '8px 16px', background: 'var(--glass-bg)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{queue}</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 4 }}>
                  {counts.active || 0} active · {counts.waiting || 0} waiting
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live event feed */}
      <div className="glass-card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <div className={`agent-pulse ${agentStatus}`} />
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>Live Event Feed</h3>
          <span style={{ fontSize: 12, color: 'var(--color-text-muted)', marginLeft: 'auto' }}>{allEvents.length} events</span>
        </div>

        <div ref={feedRef} style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 500, overflowY: 'auto', paddingRight: 4 }}>
          {allEvents.length === 0 ? (
            <div className="empty-state">
              <Activity size={40} style={{ opacity: 0.3 }} />
              <p>No events yet — start the agent to see activity here</p>
            </div>
          ) : (
            allEvents.map((event, i) => (
              <div key={i} style={{
                display: 'flex', gap: 12, padding: '12px 14px',
                background: 'rgba(15,23,42,0.025)', borderRadius: 'var(--radius-md)',
                border: `1px solid ${event.severity === 'error' ? 'rgba(15,23,42,0.28)' : event.severity === 'success' ? 'rgba(79,70,229,0.28)' : 'rgba(15,23,42,0.08)'}`,
                animation: i === 0 ? 'fadeIn 0.3s ease' : 'none',
              }}>
                <span style={{ fontSize: 18, flexShrink: 0, lineHeight: 1.4 }}>
                  {EVENT_ICONS[event.type] || EVENT_ICONS.default}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, color: 'var(--color-text-primary)', lineHeight: 1.5 }}>
                    {event.message || event.title}
                  </div>
                  {event.taskType && (
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 2 }}>
                      {event.taskType.replace(/-/g, ' ')}
                    </div>
                  )}
                </div>
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)', flexShrink: 0, whiteSpace: 'nowrap' }}>
                  {event.timestamp
                    ? formatDistanceToNow(new Date(event.timestamp), { addSuffix: true })
                    : event.createdAt
                    ? formatDistanceToNow(new Date(event.createdAt), { addSuffix: true })
                    : 'just now'}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
