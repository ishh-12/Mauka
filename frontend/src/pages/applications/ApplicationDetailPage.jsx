import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink, Clock } from 'lucide-react';
import { applicationsAPI, resumeAPI } from '../../services/api.js';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

export default function ApplicationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusNote, setStatusNote] = useState('');

  useEffect(() => {
    applicationsAPI.get(id)
      .then(({ data }) => setApp(data.data.application))
      .finally(() => setLoading(false));
  }, [id]);

  const handleStatusUpdate = async (status) => {
    try {
      const { data } = await applicationsAPI.updateStatus(id, status, statusNote);
      setApp(data.data.application);
      toast.success('Status updated');
    } catch { toast.error('Update failed'); }
  };

  const handleDownloadResume = async () => {
    try {
      const { data } = await resumeAPI.downloadUrl(app.resumeId._id, app.resumeId.currentVersion);
      window.open(data.data.url, '_blank');
    } catch { toast.error('Download failed'); }
  };

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Loading...</div>;
  if (!app) return <div style={{ padding: 40 }}>Application not found</div>;

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 800, margin: '0 auto' }}>
      <button onClick={() => navigate(-1)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)', fontSize: 14, marginBottom: 24 }}>
        <ArrowLeft size={16} /> Back to applications
      </button>

      <div className="glass-card" style={{ padding: 28, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>{app.jobTitle}</h1>
            <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-primary-light)', marginBottom: 10 }}>{app.company}</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span className={`badge ${app.status === 'submitted' ? 'badge-success' : app.status === 'interview' ? 'badge-primary' : 'badge-muted'}`}>
                {app.status.replace(/-/g, ' ')}
              </span>
              {app.matchScore && (
                <span className="badge badge-primary">{app.matchScore}% match</span>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {app.resumeId && (
              <button className="btn-secondary" onClick={handleDownloadResume} style={{ gap: 6 }}>
                <Download size={15} /> Resume
              </button>
            )}
            {app.applicationUrl && (
              <a href={app.applicationUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ gap: 6 }}>
                <ExternalLink size={15} /> View Job
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Status update */}
      <div className="glass-card" style={{ padding: 24, marginBottom: 20 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Update Status</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {['submitted', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'].map((s) => (
            <button key={s} onClick={() => handleStatusUpdate(s)} style={{
              padding: '6px 14px', borderRadius: 'var(--radius-full)',
              background: app.status === s ? 'rgba(108,99,255,0.2)' : 'var(--glass-bg)',
              border: `1px solid ${app.status === s ? 'rgba(108,99,255,0.5)' : 'var(--color-border)'}`,
              cursor: 'pointer', color: 'var(--color-text-secondary)', fontSize: 13,
            }}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline */}
      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>
          <Clock size={15} style={{ display: 'inline', marginRight: 6 }} />
          Status Timeline
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(app.statusHistory || []).map((h, i) => (
            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-primary)', marginTop: 6, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>{h.status.replace(/-/g, ' ')}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                  {format(new Date(h.changedAt), 'MMM d, yyyy HH:mm')} · by {h.changedBy}
                </div>
                {h.note && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>{h.note}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
