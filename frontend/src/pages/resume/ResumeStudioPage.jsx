import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  FileText, Download, RefreshCw, Mail, Sparkles, Send, Eye, CheckCircle, X,
} from 'lucide-react';
import { resumeAPI, jobsAPI, applicationsAPI } from '../../services/api.js';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

function triggerFileDownload(url, filename) {
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename || 'document.docx');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function ResumeStudioPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') || 'resumes';

  const [activeTab, setActiveTab] = useState(tabParam === 'cover-letters' ? 'cover-letters' : 'resumes');
  const [resumes, setResumes] = useState([]);
  const [coverLetters, setCoverLetters] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [tone, setTone] = useState('professional');
  const [autoApply, setAutoApply] = useState(true);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState({});
  const [applying, setApplying] = useState({});
  const [appliedJobs, setAppliedJobs] = useState({});
  const [previewResume, setPreviewResume] = useState(null);

  useEffect(() => {
    setActiveTab(tabParam === 'cover-letters' ? 'cover-letters' : 'resumes');
  }, [tabParam]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [resRes, clRes, jobsRes, appsRes] = await Promise.all([
        resumeAPI.list({ page: 1, limit: 30 }),
        resumeAPI.listCoverLetters({ page: 1, limit: 30 }),
        jobsAPI.list({ page: 1, limit: 30 }),
        applicationsAPI.list({ page: 1, limit: 100 }),
      ]);
      setResumes(resRes.data.data || []);
      setCoverLetters(clRes.data.data || []);
      const jobList = jobsRes.data.data || [];
      setJobs(jobList);
      if (jobList.length > 0 && !selectedJobId) {
        setSelectedJobId(jobList[0]._id);
      }
      const appliedMap = {};
      for (const app of appsRes.data.data || []) {
        const jId = app.jobId?._id || app.jobId;
        if (jId && app.status === 'submitted') appliedMap[String(jId)] = true;
      }
      setAppliedJobs(appliedMap);
    } catch {
      toast.error('Failed to load studio documents');
    } finally {
      setLoading(false);
    }
  }, [selectedJobId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const switchTab = (key) => {
    setActiveTab(key);
    setSearchParams(key === 'cover-letters' ? { tab: 'cover-letters' } : {});
  };

  const handleGenerate = async () => {
    if (!selectedJobId) {
      toast.error('Select a target job first');
      return;
    }
    setGenerating(true);
    try {
      if (activeTab === 'cover-letters') {
        await resumeAPI.generateCoverLetter(selectedJobId, tone);
        toast.success('Cover letter generated');
      } else {
        const { data } = await resumeAPI.generate(selectedJobId, autoApply);
        toast.success(data.message || 'Tailored resume generated');
        if (data.data?.resume) {
          setPreviewResume(data.data.resume);
        }
      }
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadResume = async (resume) => {
    setDownloading((d) => ({ ...d, [resume._id]: true }));
    try {
      const { data } = await resumeAPI.downloadUrl(resume._id, resume.currentVersion);
      const safeName = `${(resume.targetCompany || 'Tailored').replace(/[^a-z0-9]+/gi, '_')}_Resume_v${resume.currentVersion}.docx`;
      triggerFileDownload(data.data.url, safeName);
      toast.success('Resume download started');
    } catch {
      toast.error('Download failed');
    } finally {
      setDownloading((d) => ({ ...d, [resume._id]: false }));
    }
  };

  const handleDownloadCoverLetter = async (cl) => {
    setDownloading((d) => ({ ...d, [cl._id]: true }));
    try {
      const { data } = await resumeAPI.downloadCoverLetter(cl._id);
      const safeName = `${(cl.targetCompany || 'Cover').replace(/[^a-z0-9]+/gi, '_')}_Cover_Letter.docx`;
      triggerFileDownload(data.data.url, safeName);
      toast.success('Cover letter download started');
    } catch {
      toast.error('Download failed');
    } finally {
      setDownloading((d) => ({ ...d, [cl._id]: false }));
    }
  };

  const handleDirectApply = async (jobId, resumeId) => {
    if (!jobId) return;
    setApplying((a) => ({ ...a, [jobId]: true }));
    try {
      const { data } = await applicationsAPI.quickApply({ jobId, resumeId });
      setAppliedJobs((prev) => ({ ...prev, [String(jobId)]: true }));
      toast.success(data.message || 'Application submitted!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Direct apply failed');
    } finally {
      setApplying((a) => ({ ...a, [jobId]: false }));
    }
  };

  const handleRegenerate = async (resumeId) => {
    try {
      const { data } = await resumeAPI.regenerate(resumeId);
      toast.success('Resume updated');
      if (data.data?.resume) setPreviewResume(data.data.resume);
      await loadData();
    } catch {
      toast.error('Regeneration failed');
    }
  };

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 'var(--content-max-width)', margin: '0 auto' }}>
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: 16, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 4, color: 'var(--c-primary)' }}>
            {activeTab === 'cover-letters' ? 'Cover Letters' : 'Resumes & Direct Apply'}
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
            Inspect tailored resume changes directly on screen, download DOCX without pop-ups, and apply in one click.
          </p>
        </div>

        <button className="btn-secondary" onClick={() => navigate('/applications')}>
          View Applications
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        {[
          { key: 'resumes', label: 'Tailored Resumes', icon: FileText, count: resumes.length },
          { key: 'cover-letters', label: 'Cover Letters', icon: Mail, count: coverLetters.length },
        ].map(({ key, label, icon: Icon, count }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              onClick={() => switchTab(key)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 18px',
                background: isActive ? 'var(--c-secondary)' : '#FFFFFF',
                border: `1px solid ${isActive ? 'var(--c-secondary)' : 'var(--color-border)'}`,
                borderRadius: 'var(--radius-full)',
                cursor: 'pointer',
                color: isActive ? '#FFFFFF' : 'var(--c-primary)',
                fontWeight: 600,
                fontSize: 13.5,
              }}
            >
              <Icon size={15} /> {label} ({count})
            </button>
          );
        })}
      </div>

      {/* Generator Bento Bar */}
      <div className="bento-card" style={{ padding: 18, marginBottom: 24, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          aria-label="Target job"
          className="input-field"
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
          style={{ flex: '1 1 280px' }}
        >
          {jobs.length === 0 ? (
            <option value="">No jobs available</option>
          ) : (
            jobs.map((j) => (
              <option key={j._id} value={j._id}>
                {j.title} — {j.company} ({j.location || j.workMode})
              </option>
            ))
          )}
        </select>

        {activeTab === 'cover-letters' ? (
          <select
            aria-label="Cover letter tone"
            className="input-field"
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            style={{ width: 170 }}
          >
            <option value="professional">Professional Tone</option>
            <option value="enthusiastic">Enthusiastic Tone</option>
            <option value="concise">Concise Tone</option>
            <option value="executive">Executive Tone</option>
          </select>
        ) : (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', color: 'var(--c-primary)' }}>
            <input
              type="checkbox"
              checked={autoApply}
              onChange={(e) => setAutoApply(e.target.checked)}
              style={{ accentColor: 'var(--c-secondary)', width: 16, height: 16 }}
            />
            Auto-apply after generating
          </label>
        )}

        <button className="btn-primary" onClick={handleGenerate} disabled={generating || !selectedJobId}>
          <Sparkles size={15} />
          {generating
            ? 'Generating...'
            : activeTab === 'cover-letters'
              ? 'Generate Cover Letter'
              : autoApply
                ? 'Generate Resume & Apply'
                : 'Generate Tailored Resume'}
        </button>
      </div>

      {/* Inline Resume Preview Drawer / Bento Panel */}
      {previewResume && (
        <div className="bento-card" style={{ padding: 24, marginBottom: 24, borderColor: 'var(--c-secondary)' }}>
          <div className="flex-between" style={{ marginBottom: 14, gap: 12 }}>
            <div>
              <span className="badge badge-success" style={{ marginBottom: 6 }}>Tailored Resume Preview</span>
              <h3 style={{ fontSize: 19, fontWeight: 800 }}>
                {previewResume.targetRole} — {previewResume.targetCompany} (v{previewResume.currentVersion})
              </h3>
            </div>
            <button className="btn-icon" aria-label="Close preview" onClick={() => setPreviewResume(null)}>
              <X size={16} />
            </button>
          </div>

          <ResumeContentView resume={previewResume} />

          <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
            <button className="btn-secondary" onClick={() => handleDownloadResume(previewResume)}>
              <Download size={14} /> Download DOCX
            </button>
            {previewResume.jobId && (
              <button
                className="btn-primary"
                onClick={() => handleDirectApply(previewResume.jobId?._id || previewResume.jobId, previewResume._id)}
                disabled={applying[previewResume.jobId?._id || previewResume.jobId]}
              >
                <Send size={14} />
                {appliedJobs[String(previewResume.jobId?._id || previewResume.jobId)]
                  ? 'Applied ✓'
                  : 'Apply Directly Now'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Content Grid */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 16 }}>
          {Array(4).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: 220, borderRadius: 'var(--radius-xl)' }} />)}
        </div>
      ) : activeTab === 'resumes' ? (
        resumes.length === 0 ? (
          <div className="bento-card empty-state">
            <FileText size={44} color="var(--c-secondary)" />
            <h3>No tailored resumes yet</h3>
            <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
              Pick a role above and click &quot;Generate Resume &amp; Apply&quot; to tailor your resume, preview changes, and submit directly.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 16 }}>
            {resumes.map((resume) => {
              const jobIdStr = String(resume.jobId?._id || resume.jobId || '');
              const isApplied = appliedJobs[jobIdStr];
              return (
                <div key={resume._id} className="bento-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                    <div style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      flexShrink: 0,
                      background: 'rgba(37, 99, 235, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <FileText size={18} color="var(--c-secondary)" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--c-primary)' }} className="truncate">
                        {resume.targetRole || 'Tailored Resume'}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-secondary)' }}>{resume.targetCompany}</div>
                    </div>
                    <span className="badge badge-muted">v{resume.currentVersion}</span>
                  </div>

                  {/* Inline Tailored Resume Content (just like Cover Letters!) */}
                  <ResumeContentView resume={resume} compact />

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={`badge ${resume.status === 'ready' ? 'badge-success' : 'badge-warning'}`}>
                      {resume.status}
                    </span>
                    {isApplied && (
                      <span className="badge badge-primary">
                        <CheckCircle size={11} /> Applied
                      </span>
                    )}
                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)', marginLeft: 'auto' }}>
                      {formatDistanceToNow(new Date(resume.createdAt), { addSuffix: true })}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 10, borderTop: '1px solid var(--color-border)' }}>
                    <button
                      className="btn-secondary"
                      style={{ padding: '7px 10px', fontSize: 12 }}
                      onClick={() => setPreviewResume(resume)}
                    >
                      <Eye size={13} /> View
                    </button>
                    <button
                      className="btn-secondary"
                      style={{ padding: '7px 10px', fontSize: 12 }}
                      onClick={() => handleDownloadResume(resume)}
                      disabled={resume.status !== 'ready' || downloading[resume._id]}
                    >
                      <Download size={13} /> {downloading[resume._id] ? '...' : 'DOCX'}
                    </button>
                    <button
                      className="btn-secondary"
                      style={{ padding: '7px 10px', fontSize: 12 }}
                      onClick={() => handleRegenerate(resume._id)}
                      title="Regenerate resume"
                    >
                      <RefreshCw size={13} />
                    </button>
                    {jobIdStr && (
                      <button
                        className="btn-primary"
                        style={{ padding: '7px 12px', fontSize: 12, marginLeft: 'auto' }}
                        onClick={() => handleDirectApply(jobIdStr, resume._id)}
                        disabled={applying[jobIdStr]}
                      >
                        <Send size={13} /> {isApplied ? 'Applied ✓' : applying[jobIdStr] ? 'Applying...' : 'Apply Now'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : coverLetters.length === 0 ? (
        <div className="bento-card empty-state">
          <Mail size={44} color="var(--c-secondary)" />
          <h3>No cover letters yet</h3>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
            Pick a target role and tone above, then click &quot;Generate Cover Letter&quot;.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 16 }}>
          {coverLetters.map((cl) => (
            <div key={cl._id} className="bento-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="flex-between" style={{ gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <div className="truncate" style={{ fontWeight: 700, fontSize: 15, color: 'var(--c-primary)' }}>
                    {cl.targetRole || 'Cover Letter'}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-secondary)' }}>
                    {cl.targetCompany}
                  </div>
                </div>
                <span className="badge badge-primary" style={{ textTransform: 'capitalize' }}>
                  {cl.tone || 'professional'}
                </span>
              </div>

              {cl.subject && (
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-primary)' }}>
                  Subject: {cl.subject}
                </div>
              )}

              {cl.body && (
                <p style={{
                  fontSize: 13,
                  color: 'var(--color-text-secondary)',
                  lineHeight: 1.55,
                  whiteSpace: 'pre-line',
                  maxHeight: 140,
                  overflowY: 'auto',
                  padding: 12,
                  background: 'rgba(9, 11, 14, 0.03)',
                  borderRadius: 'var(--radius-md)',
                }}>
                  {cl.body}
                </p>
              )}

              <div className="flex-between" style={{ marginTop: 'auto', paddingTop: 8 }}>
                <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                  {formatDistanceToNow(new Date(cl.createdAt), { addSuffix: true })}
                </span>
                <button
                  className="btn-primary"
                  style={{ padding: '7px 14px', fontSize: 12 }}
                  onClick={() => handleDownloadCoverLetter(cl)}
                  disabled={cl.status !== 'ready' || downloading[cl._id]}
                >
                  <Download size={13} /> {downloading[cl._id] ? '...' : 'Download DOCX'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ResumeContentView({ resume, compact = false }) {
  const pc = resume.previewContent || {};
  const summary = pc.summary || resume.summaryVariant;
  const skills = pc.relevantSkills?.length ? pc.relevantSkills : resume.emphasisedSkills || [];
  const keywords = pc.keywordsUsed || [];
  const experience = pc.experience || [];
  const projects = pc.projects || [];
  const education = pc.education || [];
  const certifications = pc.certifications || [];
  const achievements = pc.achievements || [];
  const tailoringNotes = pc.tailoringNotes || [];
  const fallbackHighlights = [
    ...(pc.experienceHighlights || []),
    ...(pc.projectHighlights || []),
  ];

  if (!summary && skills.length === 0 && experience.length === 0 && projects.length === 0 && fallbackHighlights.length === 0) {
    return (
      <div style={{
        padding: 12,
        background: 'rgba(9, 11, 14, 0.03)',
        borderRadius: 'var(--radius-md)',
        fontSize: 13,
        color: 'var(--color-text-secondary)',
      }}>
        Tailored DOCX resume is ready. Click <strong>Regenerate</strong> to refresh the inline preview.
      </div>
    );
  }

  if (compact) {
    return (
      <div style={{
        padding: 12,
        background: 'rgba(9, 11, 14, 0.03)',
        borderRadius: 'var(--radius-md)',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        maxHeight: 165,
        overflowY: 'auto',
      }}>
        {summary && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: 3 }}>
              Tailored Summary
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--c-primary)', lineHeight: 1.45, margin: 0 }}>{summary}</p>
          </div>
        )}
        {skills.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {skills.slice(0, 6).map((s) => (
              <span key={s} className="badge badge-primary" style={{ fontSize: 10.5 }}>{s}</span>
            ))}
          </div>
        )}
        {(experience.length > 0 || projects.length > 0) && (
          <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)' }}>
            Includes {experience.length} experience role{experience.length === 1 ? '' : 's'}, {projects.length} project{projects.length === 1 ? '' : 's'}, and {education.length} education entr{education.length === 1 ? 'y' : 'ies'}.
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {tailoringNotes.length > 0 && (
        <div style={{
          padding: 14,
          borderRadius: 'var(--radius-md)',
          background: 'rgba(163, 230, 53, 0.14)',
          border: '1px solid rgba(163, 230, 53, 0.45)',
        }}>
          <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: 'uppercase', color: 'var(--c-primary)', marginBottom: 6 }}>
            Changes Tailored for {resume.targetCompany || 'Target Company'}
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--c-primary)' }}>
            {tailoringNotes.map((note, idx) => <li key={idx} style={{ marginBottom: 3 }}>{note}</li>)}
          </ul>
        </div>
      )}

      {/* Full ATS Resume Sheet */}
      <div style={{
        padding: 24,
        background: '#FFFFFF',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}>
        {pc.header?.name && (
          <div style={{ textAlign: 'center', borderBottom: '2px solid var(--c-primary)', paddingBottom: 10 }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--c-primary)' }}>{pc.header.name}</div>
            {pc.header.contactLine && (
              <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 3 }}>{pc.header.contactLine}</div>
            )}
            {pc.header.linksLine && (
              <div style={{ fontSize: 12, color: 'var(--c-secondary)', marginTop: 2 }}>{pc.header.linksLine}</div>
            )}
          </div>
        )}

        {summary && (
          <AtsSection title="PROFESSIONAL SUMMARY">
            <p style={{ fontSize: 13, color: 'var(--c-primary)', lineHeight: 1.55, margin: 0 }}>{summary}</p>
          </AtsSection>
        )}

        {skills.length > 0 && (
          <AtsSection title="TECHNICAL SKILLS">
            <div style={{ fontSize: 13, color: 'var(--c-primary)', lineHeight: 1.5 }}>
              {skills.join('  •  ')}
            </div>
          </AtsSection>
        )}

        {experience.length > 0 && (
          <AtsSection title="EXPERIENCE">
            {experience.map((exp, i) => (
              <div key={i} style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--c-primary)' }}>
                  {exp.title}{exp.company ? ` — ${exp.company}` : ''}
                  {exp.dateRange ? <span style={{ fontWeight: 500, color: 'var(--color-text-muted)', fontSize: 12 }}>  |  {exp.dateRange}</span> : null}
                </div>
                {exp.bullets?.length > 0 && (
                  <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                    {exp.bullets.map((b, bi) => <li key={bi} style={{ marginBottom: 3 }}>{b}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </AtsSection>
        )}

        {projects.length > 0 && (
          <AtsSection title="PROJECTS">
            {projects.map((proj, i) => (
              <div key={i} style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--c-primary)' }}>
                  {proj.name}
                  {proj.techStack?.length ? (
                    <span style={{ fontWeight: 600, color: 'var(--c-secondary)', fontSize: 12 }}>  |  {proj.techStack.join(', ')}</span>
                  ) : null}
                </div>
                {proj.bullets?.length > 0 && (
                  <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                    {proj.bullets.map((b, bi) => <li key={bi} style={{ marginBottom: 3 }}>{b}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </AtsSection>
        )}

        {education.length > 0 && (
          <AtsSection title="EDUCATION">
            {education.map((edu, i) => (
              <div key={i} style={{ fontSize: 13, color: 'var(--c-primary)', marginBottom: 4 }}>
                <strong>{edu.degree}</strong>{edu.institution ? ` — ${edu.institution}` : ''}
                {edu.graduationYear ? ` | ${edu.graduationYear}` : ''}
                {edu.gpa ? ` | GPA: ${edu.gpa}` : ''}
              </div>
            ))}
          </AtsSection>
        )}

        {certifications.length > 0 && (
          <AtsSection title="CERTIFICATIONS">
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
              {certifications.map((c, i) => <li key={i}>{c}</li>)}
            </ul>
          </AtsSection>
        )}

        {achievements.length > 0 && (
          <AtsSection title="ACHIEVEMENTS">
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
              {achievements.map((a, i) => <li key={i}>{a}</li>)}
            </ul>
          </AtsSection>
        )}

        {experience.length === 0 && projects.length === 0 && fallbackHighlights.length > 0 && (
          <AtsSection title="HIGHLIGHTS">
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
              {fallbackHighlights.map((h, i) => <li key={i}>{h}</li>)}
            </ul>
          </AtsSection>
        )}

        {keywords.length > 0 && (
          <div style={{ paddingTop: 6, borderTop: '1px dashed var(--color-border)' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-text-muted)', marginRight: 8 }}>ATS KEYWORDS:</span>
            {keywords.map((k) => (
              <span key={k} className="badge badge-success" style={{ fontSize: 10.5, marginRight: 5, marginBottom: 4 }}>{k}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AtsSection({ title, children }) {
  return (
    <div>
      <div style={{
        fontSize: 11.5,
        fontWeight: 800,
        letterSpacing: '0.06em',
        color: 'var(--c-primary)',
        borderBottom: '1px solid var(--c-secondary)',
        paddingBottom: 3,
        marginBottom: 7,
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}
