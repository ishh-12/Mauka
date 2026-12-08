import React, { useEffect, useState } from 'react';
import { Shield, CheckCircle, XCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { permissionsAPI } from '../../services/api.js';
import toast from 'react-hot-toast';

const PERMISSION_INFO = {
  'job-discovery': { label: 'Job Discovery', desc: 'Automatically search company career pages and ATS feeds every 3 hours', icon: '🔍' },
  'resume-generation': { label: 'Resume Generation', desc: 'Generate tailored ATS-optimised Word resumes for each matching job', icon: '📄' },
  'cover-letter-generation': { label: 'Cover Letter Generation', desc: 'Write personalised cover letters for every application', icon: '✉️' },
  'document-storage': { label: 'Document Storage', desc: 'Save resumes and cover letters to secure cloud storage', icon: '☁️' },
  'application-preparation': { label: 'Application Preparation', desc: 'Prepare application answers and compile submission packages', icon: '📋' },
  'application-submission': { label: 'Application Submission', desc: 'Submit applications through authorised ATS integrations', icon: '🚀' },
  'browser-interaction': { label: 'Browser Interaction', desc: 'Interact with job portals using Playwright for permitted actions', icon: '🌐' },
  'linkedin-assistance': { label: 'LinkedIn Assistance', desc: 'Generate optimised LinkedIn profile content', icon: '💼' },
  'personal-data-sharing': { label: 'Personal Data Sharing', desc: 'Share profile information with job application systems', icon: '🔒' },
  'external-integrations': { label: 'External Integrations', desc: 'Connect with Greenhouse, Lever, Ashby and other ATS platforms', icon: '🔗' },
  'notifications': { label: 'Notifications', desc: 'Send in-app real-time notifications about agent activity', icon: '🔔' },
  'email-notifications': { label: 'Email Notifications', desc: 'Send email alerts for important updates and matches', icon: '📧' },
};

const STATE_STYLES = {
  'always-allowed': { label: 'Always Allowed', color: 'var(--color-success)', bg: 'var(--color-success-bg)', icon: CheckCircle },
  'ask-every-time': { label: 'Ask Every Time', color: 'var(--color-warning)', bg: 'var(--color-warning-bg)', icon: AlertCircle },
  'denied': { label: 'Denied', color: 'var(--color-error)', bg: 'var(--color-error-bg)', icon: XCircle },
  'revoked': { label: 'Revoked', color: 'var(--color-error)', bg: 'var(--color-error-bg)', icon: XCircle },
  'temporarily-allowed': { label: 'Temporarily Allowed', color: 'var(--color-info)', bg: 'var(--color-info-bg)', icon: CheckCircle },
};

export default function PermissionsPage() {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState({});

  useEffect(() => {
    permissionsAPI.list().then(({ data }) => setPermissions(data.data.permissions)).finally(() => setLoading(false));
  }, []);

  const handleUpdate = async (type, state) => {
    setUpdating((u) => ({ ...u, [type]: true }));
    try {
      await permissionsAPI.update(type, state);
      setPermissions((prev) => prev.map((p) => p.type === type ? { ...p, state } : p));
      toast.success(`Permission ${state === 'always-allowed' ? 'enabled' : 'updated'}`);
    } catch { toast.error('Update failed'); }
    finally { setUpdating((u) => ({ ...u, [type]: false })); }
  };

  const handleResetAll = async () => {
    try {
      await permissionsAPI.resetAll();
      const { data } = await permissionsAPI.list();
      setPermissions(data.data.permissions);
      toast.success('All permissions reset to autonomous mode');
    } catch { toast.error('Reset failed'); }
  };

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 4 }}>Permission Center</h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
            Control what your AI agent is authorised to do. By default all actions are always-allowed for autonomous operation.
          </p>
        </div>
        <button className="btn-secondary" onClick={handleResetAll} style={{ gap: 8 }}>
          <RefreshCw size={15} /> Reset All to Autonomous
        </button>
      </div>

      {/* Autonomous mode banner */}
      <div style={{
        padding: '14px 20px', marginBottom: 24,
        background: 'rgba(0,212,170,0.07)', border: '1px solid rgba(0,212,170,0.2)',
        borderRadius: 'var(--radius-xl)', display: 'flex', alignItems: 'center', gap: 12,
      }}>
        <Shield size={20} color="var(--color-success)" />
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-success)' }}>Autonomous Mode Recommended</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
            Setting all permissions to "Always Allowed" enables fully autonomous operation — your agent works without interrupting you.
            You can tighten individual permissions below at any time.
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {Array(8).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: 80, borderRadius: 'var(--radius-xl)' }} />)}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {permissions.map((perm) => {
            const info = PERMISSION_INFO[perm.type] || { label: perm.type, desc: '', icon: '⚙️' };
            const style = STATE_STYLES[perm.state] || STATE_STYLES['ask-every-time'];
            const Icon = style.icon;
            return (
              <div key={perm.type} className="glass-card" style={{ padding: '18px 22px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ fontSize: 24, flexShrink: 0 }}>{info.icon}</div>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 2 }}>{info.label}</div>
                  <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{info.desc}</div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px',
                    background: style.bg, borderRadius: 'var(--radius-full)',
                  }}>
                    <Icon size={13} style={{ color: style.color }} />
                    <span style={{ fontSize: 12, fontWeight: 600, color: style.color }}>{style.label}</span>
                  </div>

                  <select
                    value={perm.state}
                    onChange={(e) => handleUpdate(perm.type, e.target.value)}
                    disabled={updating[perm.type]}
                    className="input-field"
                    style={{ width: 180, padding: '6px 10px', fontSize: 13 }}
                  >
                    <option value="always-allowed">Always Allowed</option>
                    <option value="ask-every-time">Ask Every Time</option>
                    <option value="denied">Denied</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
