import React, { useEffect, useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { User, Upload, Plus, Trash2, Edit3, CheckCircle, AlertCircle } from 'lucide-react';
import { profileAPI } from '../../services/api.js';
import toast from 'react-hot-toast';

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});

  useEffect(() => {
    profileAPI.get().then(({ data }) => {
      setProfile(data.data.profile);
      setForm(data.data.profile);
    }).finally(() => setLoading(false));
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] },
    maxFiles: 1,
    onDrop: async ([file]) => {
      if (!file) return;
      setUploading(true);
      try {
        await profileAPI.uploadResume(file);
        toast.success('Resume uploaded — parsing in progress');
        const { data } = await profileAPI.get();
        setProfile(data.data.profile);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Upload failed');
      } finally {
        setUploading(false);
      }
    },
  });

  const handleSave = async () => {
    try {
      const { data } = await profileAPI.update(form);
      setProfile(data.data.profile);
      setEditing(false);
      toast.success('Profile updated');
    } catch { toast.error('Update failed'); }
  };

  if (loading) return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 900, margin: '0 auto' }}>
      {Array(4).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: 120, borderRadius: 'var(--radius-xl)' }} />)}
    </div>
  );

  const completeness = profile?.completenessScore || 0;

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 4 }}>My Career Profile</h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
          This is the master profile your AI agent uses to match jobs, generate resumes, and prepare applications.
        </p>
      </div>

      {/* Completeness bar */}
      <div className="glass-card" style={{ padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>Profile Completeness</span>
          <span style={{ fontWeight: 800, fontSize: 14, color: completeness >= 80 ? 'var(--color-success)' : 'var(--color-warning)' }}>
            {completeness}%
          </span>
        </div>
        <div style={{ height: 8, background: 'rgba(15,23,42,0.08)', borderRadius: 4, overflow: 'hidden' }}>
          <div style={{
            height: '100%', width: `${completeness}%`,
            background: `linear-gradient(90deg, var(--color-primary), var(--color-secondary))`,
            borderRadius: 4, transition: 'width 0.5s ease',
          }} />
        </div>
        {profile?.missingFields?.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Missing:</span>
            {profile.missingFields.map((f) => (
              <span key={f} className="badge badge-warning">{f}</span>
            ))}
          </div>
        )}
      </div>

      {/* Resume upload */}
      <div className="glass-card" style={{ padding: 24, marginBottom: 20 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>Master Resume</h3>
        {profile?.masterResume?.fileKey ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px', background: 'var(--glass-bg)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(0,212,170,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle size={18} color="var(--color-success)" />
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{profile.masterResume.originalName}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Parse status: {profile.masterResume.parseStatus}
              </div>
            </div>
          </div>
        ) : (
          <div {...getRootProps()} style={{
            padding: '32px 24px', border: `2px dashed ${isDragActive ? 'var(--color-primary)' : 'var(--color-border)'}`,
            borderRadius: 'var(--radius-xl)', textAlign: 'center', cursor: 'pointer',
            background: isDragActive ? 'rgba(108,99,255,0.05)' : 'transparent',
            transition: 'all var(--transition-fast)',
          }}>
            <input {...getInputProps()} />
            <Upload size={28} style={{ color: 'var(--color-primary)', marginBottom: 10 }} />
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{uploading ? 'Uploading...' : 'Upload your master resume'}</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>PDF or DOCX · Max 10MB · Drag & drop or click</div>
          </div>
        )}
      </div>

      {/* Basic info */}
      <div className="glass-card" style={{ padding: 24, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700 }}>Basic Information</h3>
          <button onClick={() => editing ? handleSave() : setEditing(true)} className={editing ? 'btn-success' : 'btn-secondary'} style={{ gap: 6 }}>
            <Edit3 size={14} /> {editing ? 'Save Changes' : 'Edit'}
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {[
            { key: 'firstName', label: 'First Name' },
            { key: 'lastName', label: 'Last Name' },
            { key: 'email', label: 'Email' },
            { key: 'phone', label: 'Phone' },
            { key: 'location', label: 'Location' },
            { key: 'linkedinUrl', label: 'LinkedIn URL' },
            { key: 'githubUrl', label: 'GitHub URL' },
            { key: 'portfolioUrl', label: 'Portfolio URL' },
          ].map(({ key, label }) => (
            <div key={key}>
              <label className="input-label">{label}</label>
              <input
                className="input-field"
                value={form[key] || ''}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                readOnly={!editing}
                style={{ opacity: editing ? 1 : 0.8 }}
              />
            </div>
          ))}
        </div>
        {editing && (
          <div style={{ marginTop: 16 }}>
            <label className="input-label">Professional Summary</label>
            <textarea
              className="input-field"
              value={form.summary || ''}
              onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              rows={4}
              style={{ resize: 'vertical' }}
            />
          </div>
        )}
      </div>

      {/* Skills summary */}
      {profile?.skills?.length > 0 && (
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>Skills ({profile.skills.length})</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {profile.skills.map((s) => (
              <span key={s._id} style={{
                padding: '4px 12px', borderRadius: 'var(--radius-full)', fontSize: 13,
                background: 'rgba(108,99,255,0.1)', color: 'var(--color-primary-light)',
                border: '1px solid rgba(108,99,255,0.2)',
                display: 'flex', alignItems: 'center', gap: 4,
              }}>
                {s.name}
                {s.isVerified && <CheckCircle size={10} color="var(--color-success)" />}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
