import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { Zap, ArrowRight, Upload, CheckCircle } from 'lucide-react';
import { profileAPI } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import toast from 'react-hot-toast';
import api from '../../services/api.js';

const STEPS = [
  { id: 'basics', title: 'Basic Details' },
  { id: 'education', title: 'Education' },
  { id: 'preferences', title: 'Career Goals' },
  { id: 'resume', title: 'Upload Resume' },
];

export default function OnboardingPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadDone, setUploadDone] = useState(false);
  const [form, setForm] = useState({
    location: '', phone: '', linkedinUrl: '', githubUrl: '',
    education: [{ institution: '', degree: '', field: '', graduationYear: new Date().getFullYear() + 1 }],
    preferences: { targetRoles: [], workMode: 'any', openToRelocation: false, careerGoal: '' },
  });

  const handle = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const handlePref = (field) => (e) => setForm((f) => ({ ...f, preferences: { ...f.preferences, [field]: e.target.value } }));
  const handleEdu = (field) => (e) => setForm((f) => ({
    ...f,
    education: f.education.map((edu, i) => i === 0 ? { ...edu, [field]: e.target.value } : edu),
  }));

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] },
    maxFiles: 1,
    onDrop: async ([file]) => {
      if (!file) return;
      setUploading(true);
      try {
        await profileAPI.uploadResume(file);
        setUploadDone(true);
        toast.success('Resume uploaded and parsing started!');
      } catch (err) {
        toast.error('Upload failed — you can upload again from your profile');
      } finally {
        setUploading(false);
      }
    },
  });

  const handleNext = async () => {
    if (step === 0) {
      // Only update fields that have values
      const basics = {};
      if (form.location) basics.location = form.location;
      if (form.phone) basics.phone = form.phone;
      if (form.linkedinUrl) basics.linkedinUrl = form.linkedinUrl;
      if (form.githubUrl) basics.githubUrl = form.githubUrl;
      if (Object.keys(basics).length > 0) await profileAPI.update(basics);
    } else if (step === 1) {
      const edu = form.education[0];
      // Only save if at least institution or degree filled in
      if (edu.institution || edu.degree || edu.field) {
        await profileAPI.addEducation(edu);
      }
    } else if (step === 2) {
      const prefs = { ...form.preferences };
      if (Object.keys(prefs).length > 0) await profileAPI.updatePreferences(prefs);
    }

    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    }
  };

  const handleFinish = async () => {
    try {
      if (form.preferences.targetRoles?.length > 0 || form.preferences.careerGoal) {
        await profileAPI.updatePreferences(form.preferences);
      }
      // Always mark onboarding complete
      await profileAPI.completeOnboarding();
      await refreshUser();
      toast.success('Welcome to Career Copilot! Starting your agent...');
    } catch (err) {
      console.warn('Finish step error:', err?.message);
    } finally {
      navigate('/dashboard');
    }
  };

  const currentStep = STEPS[step];

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--color-bg)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', padding: 24,
    }}>
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 48 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 12,
          background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: 'var(--shadow-glow)',
        }}><Zap size={22} color="white" /></div>
        <div style={{ fontWeight: 800, fontSize: 20, color: 'var(--color-text-primary)' }}>Career Copilot</div>
      </div>

      {/* Progress */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 40 }}>
        {STEPS.map((s, i) => (
          <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              background: i <= step ? 'var(--color-primary)' : 'var(--glass-bg)',
              border: `1px solid ${i <= step ? 'var(--color-primary)' : 'var(--color-border)'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 13, fontWeight: 700,
              color: i <= step ? 'white' : 'var(--color-text-muted)',
            }}>
              {i < step ? <CheckCircle size={14} /> : i + 1}
            </div>
            <span style={{ fontSize: 13, color: i === step ? 'var(--color-text-primary)' : 'var(--color-text-muted)', fontWeight: i === step ? 600 : 400 }}>
              {s.title}
            </span>
            {i < STEPS.length - 1 && <div style={{ width: 32, height: 1, background: 'var(--color-border)' }} />}
          </div>
        ))}
      </div>

      <div style={{ width: '100%', maxWidth: 520 }}>
        <div className="glass-card" style={{ padding: 40 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>
            {step === 0 && `Welcome, ${user?.firstName}!`}
            {step === 1 && 'Tell us about your education'}
            {step === 2 && 'What are your career goals?'}
            {step === 3 && 'Upload your master resume'}
          </h2>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: 28, fontSize: 14 }}>
            {step === 0 && 'A few quick details to set up your profile.'}
            {step === 1 && 'Your agent uses this to filter eligible opportunities.'}
            {step === 2 && 'Your agent will use this to find relevant jobs automatically.'}
            {step === 3 && 'Upload once — your agent generates tailored resumes for every job.'}
          </p>

          {step === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="input-label">Current Location</label>
                <input className="input-field" placeholder="City, Country" value={form.location} onChange={handle('location')} />
              </div>
              <div>
                <label className="input-label">Phone Number (optional)</label>
                <input className="input-field" placeholder="+1 234 567 8900" value={form.phone} onChange={handle('phone')} />
              </div>
              <div>
                <label className="input-label">LinkedIn URL (optional)</label>
                <input className="input-field" placeholder="https://linkedin.com/in/..." value={form.linkedinUrl} onChange={handle('linkedinUrl')} />
              </div>
              <div>
                <label className="input-label">GitHub URL (optional)</label>
                <input className="input-field" placeholder="https://github.com/..." value={form.githubUrl} onChange={handle('githubUrl')} />
              </div>
            </div>
          )}

          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="input-label">Institution / University</label>
                <input className="input-field" placeholder="MIT, Stanford..." value={form.education[0].institution} onChange={handleEdu('institution')} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="input-label">Degree</label>
                  <input className="input-field" placeholder="B.S., M.S., B.Tech..." value={form.education[0].degree} onChange={handleEdu('degree')} />
                </div>
                <div>
                  <label className="input-label">Field of Study</label>
                  <input className="input-field" placeholder="Computer Science..." value={form.education[0].field} onChange={handleEdu('field')} />
                </div>
              </div>
              <div>
                <label className="input-label">Expected Graduation Year</label>
                <input className="input-field" type="number" min={2020} max={2035} value={form.education[0].graduationYear} onChange={handleEdu('graduationYear')} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="input-label">Target Roles (comma-separated)</label>
                <input
                  className="input-field"
                  placeholder="Software Engineer Intern, Backend Developer..."
                  value={form.preferences.targetRoles.join(', ')}
                  onChange={(e) => setForm((f) => ({ ...f, preferences: { ...f.preferences, targetRoles: e.target.value.split(',').map((r) => r.trim()).filter(Boolean) } }))}
                />
              </div>
              <div>
                <label className="input-label">Preferred Work Mode</label>
                <select className="input-field" value={form.preferences.workMode} onChange={handlePref('workMode')}>
                  <option value="any">Any</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </select>
              </div>
              <div>
                <label className="input-label">Career Goal</label>
                <textarea className="input-field" placeholder="e.g. Land a software engineering internship at a top tech company..." value={form.preferences.careerGoal} onChange={handlePref('careerGoal')} rows={3} />
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              {uploadDone ? (
                <div style={{ padding: '24px', background: 'var(--color-success-bg)', border: '1px solid rgba(0,212,170,0.3)', borderRadius: 'var(--radius-xl)', textAlign: 'center' }}>
                  <CheckCircle size={40} color="var(--color-success)" style={{ marginBottom: 12 }} />
                  <div style={{ fontWeight: 700, color: 'var(--color-success)', marginBottom: 4 }}>Resume uploaded!</div>
                  <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Parsing in progress — your agent will start matching jobs shortly.</div>
                </div>
              ) : (
                <div {...getRootProps()} style={{
                  padding: '48px 24px', border: `2px dashed ${isDragActive ? 'var(--color-primary)' : 'var(--color-border)'}`,
                  borderRadius: 'var(--radius-xl)', textAlign: 'center', cursor: 'pointer',
                  background: isDragActive ? 'rgba(79,70,229,0.08)' : 'rgba(15,23,42,0.02)',
                  transition: 'all 0.2s',
                }}>
                  <input {...getInputProps()} />
                  <Upload size={36} style={{ color: 'var(--color-primary)', marginBottom: 12 }} />
                  <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>
                    {uploading ? 'Uploading...' : 'Drop your resume here or click to upload'}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>PDF or DOCX · Max 10 MB</div>
                </div>
              )}
              <p style={{ marginTop: 12, fontSize: 13, color: 'var(--color-text-muted)', textAlign: 'center' }}>
                You can skip this and upload from your profile later.
              </p>
            </div>
          )}

          <div style={{ display: 'flex', gap: 12, marginTop: 32, justifyContent: 'flex-end' }}>
            {step > 0 && (
              <button className="btn-secondary" onClick={() => setStep((s) => s - 1)}>Back</button>
            )}
            {step < STEPS.length - 1 ? (
              <button className="btn-primary" onClick={handleNext}>
                Continue <ArrowRight size={15} />
              </button>
            ) : (
              <button className="btn-success" onClick={handleFinish}>
                Launch My Agent 🚀
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
