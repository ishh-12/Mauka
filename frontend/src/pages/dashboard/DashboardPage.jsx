import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase, FileText, Send, Star,
  Zap, CheckCircle, Activity, ArrowRight, Play, Sparkles,
} from 'lucide-react';
import { analyticsAPI, agentAPI } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

export default function DashboardPage() {
  const { user, updateUser } = useAuth();
  const { liveEvents } = useSocket();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [agentStatus, setAgentStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startingAgent, setStartingAgent] = useState(false);

  useEffect(() => {
    Promise.all([analyticsAPI.dashboard(), agentAPI.status()])
      .then(([statsRes, agentRes]) => {
        setStats(statsRes.data.data);
        setAgentStatus(agentRes.data.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleStartOrRun = async () => {
    setStartingAgent(true);
    try {
      if (agentStatus?.status === 'running') {
        await agentAPI.runNow();
        toast.success('Discovery cycle started');
      } else {
        await agentAPI.start();
        updateUser({ agentStatus: 'running' });
        setAgentStatus((prev) => ({ ...prev, status: 'running' }));
        toast.success('Agent activated — discovering matching roles');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to start agent');
    } finally {
      setStartingAgent(false);
    }
  };

  const statCards = [
    { icon: Briefcase, label: 'Jobs Discovered', value: stats?.totalJobsDiscovered || 0, hint: 'Active openings' },
    { icon: CheckCircle, label: 'Eligible Roles', value: stats?.eligibleJobs || 0, hint: 'Matched to profile' },
    { icon: Star, label: 'High Matches (75%+)', value: stats?.highMatchOpportunities || 0, hint: 'Priority targets' },
    { icon: FileText, label: 'Resumes Tailored', value: stats?.resumesGenerated || 0, hint: 'ATS-optimised' },
  ];

  const isRunning = (agentStatus?.status || user?.agentStatus) === 'running';

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 'var(--content-max-width)', margin: '0 auto' }}>
      {/* Editorial Greeting Header */}
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 30, fontWeight: 800, marginBottom: 6, color: 'var(--c-primary)' }}>
            Good {getTimeOfDay()}, {user?.firstName || 'there'}
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 15 }}>
            {isRunning
              ? `Autonomous agent is active — last run ${agentStatus?.lastRun ? formatDistanceToNow(new Date(agentStatus.lastRun), { addSuffix: true }) : 'just now'}`
              : 'Your career command center is ready. Launch discovery or review matched roles.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn-secondary" onClick={() => navigate('/profile')}>
            Edit Profile
          </button>
          <button className="btn-primary" onClick={() => navigate('/jobs')}>
            Explore Jobs <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* Bento Grid */}
      <div className="bento-grid">
        {/* Hero Agent Command Tile (8 cols) */}
        <section
          className="bento-card-dark"
          style={{
            gridColumn: 'span 8',
            padding: '28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 12px',
                borderRadius: 999,
                background: 'rgba(79, 70, 229, 0.22)',
                border: '1px solid rgba(79, 70, 229, 0.5)',
                fontSize: 12,
                fontWeight: 600,
                color: '#F8FAFC',
                marginBottom: 14,
              }}>
                <Sparkles size={13} /> {isRunning ? 'Agent Running' : 'Agent Standby'}
              </div>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: '#F8FAFC', marginBottom: 8 }}>
                {isRunning ? 'Autonomous Pipeline Active' : 'Activate Your Mauka Copilot'}
              </h2>
              <p style={{ color: 'rgba(248, 250, 252, 0.72)', fontSize: 14, maxWidth: 520 }}>
                Scans company boards, evaluates eligibility against your profile, scores skill fit, and prepares tailored resumes automatically.
              </p>
            </div>

            <button
              className="btn-primary"
              onClick={handleStartOrRun}
              disabled={startingAgent}
              style={{ padding: '12px 22px', whiteSpace: 'nowrap' }}
            >
              <Play size={15} />
              {startingAgent ? 'Running...' : isRunning ? 'Run Cycle Now' : 'Start Agent'}
            </button>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 12,
            paddingTop: 16,
            borderTop: '1px solid rgba(248, 250, 252, 0.1)',
          }}>
            <div>
              <div style={{ fontSize: 12, color: 'rgba(248, 250, 252, 0.58)' }}>Applications</div>
              <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#F8FAFC' }}>
                {stats?.totalApplications ?? 0}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'rgba(248, 250, 252, 0.58)' }}>Submitted</div>
              <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#F8FAFC' }}>
                {stats?.submitted ?? 0}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'rgba(248, 250, 252, 0.58)' }}>Interviews</div>
              <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#F8FAFC' }}>
                {stats?.interviews ?? 0}
              </div>
            </div>
          </div>
        </section>

        {/* Quick Actions & Status Tile (4 cols) */}
        <section
          className="bento-card"
          style={{
            gridColumn: 'span 4',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--c-accent)', marginBottom: 8 }}>
              Quick Studio
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>Resume &amp; Profile</h3>
            <p style={{ fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
              Keep your master resume up to date for higher match precision and instant ATS tailoring.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button className="btn-secondary" onClick={() => navigate('/resume')} style={{ justifyContent: 'space-between' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={15} color="var(--c-accent)" /> Open Resume Studio
              </span>
              <ArrowRight size={14} />
            </button>
            <button className="btn-secondary" onClick={() => navigate('/applications')} style={{ justifyContent: 'space-between' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Send size={15} color="var(--c-accent)" /> Track Applications
              </span>
              <ArrowRight size={14} />
            </button>
          </div>
        </section>

        {/* 4 KPI Bento Tiles (3 cols each) */}
        {statCards.map(({ icon: Icon, label, value, hint }) => (
          <div
            key={label}
            className="stat-card"
            style={{ gridColumn: 'span 3', cursor: 'default' }}
          >
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <div style={{
                width: 40,
                height: 40,
                borderRadius: 11,
                background: 'rgba(79, 70, 229, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--c-accent)',
              }}>
                <Icon size={19} />
              </div>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-muted)' }}>{hint}</span>
            </div>
            {loading ? (
              <div className="skeleton" style={{ height: 32, width: 64, marginBottom: 6 }} />
            ) : (
              <div className="stat-value">{value}</div>
            )}
            <div className="stat-label">{label}</div>
          </div>
        ))}

        {/* Recent Applications Bento Tile (7 cols) */}
        <section className="bento-card" style={{ gridColumn: 'span 7', padding: 24 }}>
          <div className="flex-between" style={{ marginBottom: 18 }}>
            <div>
              <h3 style={{ fontSize: 17, fontWeight: 700 }}>Recent Applications</h3>
              <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>Latest pipeline updates</p>
            </div>
            <button className="btn-secondary" onClick={() => navigate('/applications')} style={{ padding: '7px 14px', fontSize: 12 }}>
              View all <ArrowRight size={13} />
            </button>
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 52 }} />)}
            </div>
          ) : (stats?.recentApplications?.length || 0) === 0 ? (
            <div className="empty-state" style={{ padding: '36px 16px' }}>
              <Briefcase size={32} color="var(--c-accent)" />
              <div style={{ fontWeight: 600, color: 'var(--c-primary)' }}>No applications yet</div>
              <p style={{ fontSize: 13, maxWidth: 320 }}>
                Explore discovered roles or start your agent to begin building your application pipeline.
              </p>
              <button className="btn-primary" onClick={() => navigate('/jobs')}>
                Browse Open Roles
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {stats.recentApplications.map((app) => (
                <div
                  key={app._id}
                  onClick={() => navigate(`/applications/${app._id}`)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    cursor: 'pointer',
                    transition: 'border-color var(--transition-fast)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="truncate" style={{ fontWeight: 600, fontSize: 14, color: 'var(--c-primary)' }}>
                      {app.jobTitle}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>{app.company}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {typeof app.matchScore === 'number' && (
                      <span className="badge badge-primary" style={{ fontFamily: 'var(--font-mono)' }}>
                        {app.matchScore}% match
                      </span>
                    )}
                    <span className="badge badge-warning" style={{ textTransform: 'capitalize' }}>
                      {app.status?.replace('-', ' ')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live Agent Feed Bento Tile (5 cols) */}
        <section className="bento-card" style={{ gridColumn: 'span 5', padding: 24 }}>
          <div className="flex-between" style={{ marginBottom: 18 }}>
            <div>
              <h3 style={{ fontSize: 17, fontWeight: 700 }}>Live Agent Feed</h3>
              <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>Real-time execution log</p>
            </div>
            <button className="btn-secondary" onClick={() => navigate('/agent-activity')} style={{ padding: '7px 14px', fontSize: 12 }}>
              Activity <Activity size={13} />
            </button>
          </div>

          {liveEvents.length === 0 ? (
            <div className="empty-state" style={{ padding: '36px 16px' }}>
              <Zap size={28} color="var(--c-accent)" />
              <div style={{ fontWeight: 600, color: 'var(--c-primary)' }}>Waiting for agent events</div>
              <p style={{ fontSize: 13 }}>
                Start the agent or trigger a discovery cycle to watch real-time progress here.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto' }}>
              {liveEvents.slice(0, 8).map((ev, idx) => (
                <div
                  key={ev._id || idx}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(15, 23, 42, 0.03)',
                    borderLeft: '3px solid var(--c-accent)',
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-primary)' }}>{ev.message}</div>
                  {ev.timestamp && (
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 2 }}>
                      {formatDistanceToNow(new Date(ev.timestamp), { addSuffix: true })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}
