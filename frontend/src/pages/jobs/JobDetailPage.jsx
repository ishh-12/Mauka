import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, ExternalLink, FileText, Mail, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { jobsAPI, resumeAPI } from '../../services/api.js';
import toast from 'react-hot-toast';

export default function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analysing, setAnalysing] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    jobsAPI.get(id).then(({ data }) => {
      setJob(data.data.job);
      setMatch(data.data.match);
    }).catch(() => toast.error('Job not found')).finally(() => setLoading(false));
  }, [id]);

  const handleAnalyse = async () => {
    setAnalysing(true);
    try {
      const { data } = await jobsAPI.analyse(id);
      setMatch(data.data.match);
      toast.success('Analysis complete');
    } catch { toast.error('Analysis failed'); }
    finally { setAnalysing(false); }
  };

  const handleGenerateResume = async () => {
    setGenerating(true);
    try {
      await resumeAPI.generate(id);
      toast.success('Resume generation started');
      navigate('/resume');
    } catch { toast.error('Generation failed'); }
    finally { setGenerating(false); }
  };

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading...</div>;
  if (!job) return <div style={{ padding: 40, textAlign: 'center' }}>Job not found</div>;

  const scoreColor = match?.overallScore >= 75 ? 'var(--color-success)' : match?.overallScore >= 55 ? 'var(--color-warning)' : 'var(--color-text-muted)';

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 900, margin: '0 auto' }}>
      <button onClick={() => navigate(-1)} style={{
        display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none',
        cursor: 'pointer', color: 'var(--color-text-secondary)', fontSize: 14, marginBottom: 24,
      }}>
        <ArrowLeft size={16} /> Back to jobs
      </button>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 24 }}>
        {/* Main content */}
        <div>
          <div className="glass-card" style={{ padding: 28, marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
              <div>
                <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>{job.title}</h1>
                <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-primary-light)', marginBottom: 10 }}>{job.company}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {job.location && <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: 'var(--color-text-muted)' }}><MapPin size={13} />{job.location}</div>}
                  <span className={`badge ${job.type === 'internship' ? 'badge-primary' : 'badge-muted'}`}>{job.type}</span>
                  {job.isRemote && <span className="badge badge-success">Remote</span>}
                </div>
              </div>
              <a href={job.applicationUrl || job.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ gap: 6, flexShrink: 0 }}>
                View Original <ExternalLink size={13} />
              </a>
            </div>
          </div>

          <div className="glass-card" style={{ padding: 28, marginBottom: 20 }}>
            <h3 style={{ marginBottom: 16, fontSize: 16, fontWeight: 700 }}>Job Description</h3>
            <div style={{
              color: 'var(--color-text-secondary)', fontSize: 14, lineHeight: 1.8,
              whiteSpace: 'pre-wrap', maxHeight: 500, overflowY: 'auto',
            }}>
              {job.description || 'No description available — view the original listing for full details.'}
            </div>
          </div>

          {job.requiredSkills?.length > 0 && (
            <div className="glass-card" style={{ padding: 28 }}>
              <h3 style={{ marginBottom: 14, fontSize: 16, fontWeight: 700 }}>Required Skills</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {job.requiredSkills.map((s) => (
                  <span key={s} style={{
                    padding: '5px 12px', background: 'rgba(108,99,255,0.1)',
                    borderRadius: 'var(--radius-full)', fontSize: 13,
                    color: 'var(--color-primary-light)',
                    border: '1px solid rgba(108,99,255,0.25)',
                  }}>{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Match card */}
          {match ? (
            <div className="glass-card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Your Match</h3>
              <div style={{
                fontSize: 48, fontWeight: 900, textAlign: 'center',
                color: scoreColor, lineHeight: 1, marginBottom: 8,
              }}>
                {match.overallScore}%
              </div>
              <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 13, marginBottom: 16 }}>
                overall match score
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                <EligibilityRow status={match.eligibilityStatus} />
              </div>

              {match.matchedSkills?.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-success)', marginBottom: 6 }}>✓ Skills matched</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {match.matchedSkills.slice(0, 5).map((s) => (
                      <span key={s} className="badge badge-success">{s}</span>
                    ))}
                  </div>
                </div>
              )}

              {match.missingSkills?.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-warning)', marginBottom: 6 }}>⚠ Skills missing</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {match.missingSkills.slice(0, 5).map((s) => (
                      <span key={s} className="badge badge-warning">{s}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="glass-card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Not analysed yet</h3>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginBottom: 16 }}>
                Run an analysis to see your match score and eligibility status.
              </p>
              <button className="btn-primary" onClick={handleAnalyse} disabled={analysing} style={{ width: '100%', justifyContent: 'center' }}>
                {analysing ? 'Analysing...' : '📊 Analyse Now'}
              </button>
            </div>
          )}

          {/* Actions */}
          <div className="glass-card" style={{ padding: 20 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Actions</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button className="btn-primary" onClick={handleGenerateResume} disabled={generating} style={{ justifyContent: 'center' }}>
                <FileText size={15} /> {generating ? 'Generating...' : 'Generate Resume'}
              </button>
              <a href={job.applicationUrl || job.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ justifyContent: 'center', textAlign: 'center' }}>
                <ExternalLink size={15} /> Apply Directly
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EligibilityRow({ status }) {
  const map = {
    'eligible': { icon: CheckCircle, label: 'Eligible to apply', color: 'var(--color-success)' },
    'not-eligible': { icon: XCircle, label: 'Not eligible', color: 'var(--color-error)' },
    'potentially-eligible': { icon: AlertCircle, label: 'Potentially eligible', color: 'var(--color-warning)' },
    'insufficient-info': { icon: AlertCircle, label: 'Need more info', color: 'var(--color-warning)' },
  };
  const cfg = map[status] || map['insufficient-info'];
  const Icon = cfg.icon;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: `${cfg.color}10`, borderRadius: 'var(--radius-md)' }}>
      <Icon size={16} style={{ color: cfg.color, flexShrink: 0 }} />
      <span style={{ fontSize: 13, fontWeight: 600, color: cfg.color }}>{cfg.label}</span>
    </div>
  );
}
