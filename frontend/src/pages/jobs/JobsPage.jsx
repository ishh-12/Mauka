import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search, Briefcase, MapPin, Zap, Star, FileText, Mail, Sparkles,
  Globe, Building2, RefreshCw, ExternalLink, Layers, Send,
} from 'lucide-react';
import { jobsAPI, resumeAPI, applicationsAPI } from '../../services/api.js';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';

const LOCATION_PRESETS = [
  { key: 'all', label: 'All Locations' },
  { key: 'India', label: 'India' },
  { key: 'Bengaluru', label: 'Bengaluru' },
  { key: 'Remote', label: 'Remote' },
  { key: 'Abroad', label: 'Abroad' },
];

const WORK_MODES = [
  { key: 'all', label: 'All Work Modes' },
  { key: 'remote', label: 'Remote' },
  { key: 'hybrid', label: 'Hybrid' },
  { key: 'onsite', label: 'On-site' },
];

const SOURCE_FILTERS = [
  { key: 'all', label: 'All Sources' },
  { key: 'official', label: 'Official Sites' },
  { key: 'startups', label: 'Startups & UseAstra' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'internshala', label: 'Internshala' },
];

const CATEGORY_PRESETS = [
  { key: 'all', label: 'All Categories' },
  { key: 'fresher', label: 'Freshers & Interns' },
  { key: 'startup', label: 'Startups' },
  { key: 'product', label: 'Product-Based' },
  { key: 'fintech', label: 'FinTech' },
  { key: 'ai', label: 'AI & ML' },
];

export default function JobsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') || 'all';

  const [jobs, setJobs] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterLocation, setFilterLocation] = useState('all');
  const [filterWorkMode, setFilterWorkMode] = useState('all');
  const [filterSource, setFilterSource] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [activeTab, setActiveTab] = useState(tabParam === 'recommended' ? 'recommended' : 'all');
  const [analysing, setAnalysing] = useState({});
  const [scoringAll, setScoringAll] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setActiveTab(tabParam === 'recommended' ? 'recommended' : 'all');
    setPage(1);
  }, [tabParam]);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const commonParams = {
        page,
        limit: 24,
        search: search || undefined,
        type: filterType || undefined,
        location: filterLocation !== 'all' ? filterLocation : undefined,
        workMode: filterWorkMode !== 'all' ? filterWorkMode : undefined,
        source: filterSource !== 'all' ? filterSource : undefined,
        category: filterCategory !== 'all' ? filterCategory : undefined,
      };

      if (activeTab === 'recommended') {
        const { data } = await jobsAPI.recommended({ ...commonParams, minScore: 0 });
        setRecommended(data.data || []);
        setPagination(data.pagination);
      } else {
        const { data } = await jobsAPI.list(commonParams);
        setJobs(data.data || []);
        setPagination(data.pagination);
      }
    } catch {
      toast.error('Failed to load jobs');
    } finally {
      setLoading(false);
    }
  }, [page, search, filterType, filterLocation, filterWorkMode, filterSource, filterCategory, activeTab]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const switchTab = (key) => {
    setActiveTab(key);
    setPage(1);
    setSearchParams(key === 'recommended' ? { tab: 'recommended' } : {});
  };

  const handleSyncLatest = async () => {
    setSyncing(true);
    try {
      const { data } = await jobsAPI.discoverLatest();
      toast.success(data.message || 'Synced latest roles from official sites & boards');
      await fetchJobs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not sync latest roles');
    } finally {
      setSyncing(false);
    }
  };

  const handleAnalyse = async (jobId) => {
    setAnalysing((a) => ({ ...a, [jobId]: true }));
    try {
      const { data } = await jobsAPI.analyse(jobId);
      const score = data.data?.match?.overallScore;
      toast.success(score ? `Match score: ${score}%` : 'Job scored');
      await fetchJobs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Scoring failed');
    } finally {
      setAnalysing((a) => ({ ...a, [jobId]: false }));
    }
  };

  const handleScoreAll = async () => {
    setScoringAll(true);
    try {
      const { data } = await jobsAPI.analyseAll();
      toast.success(data.message || 'Scored available jobs against your profile');
      await fetchJobs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not score jobs');
    } finally {
      setScoringAll(false);
    }
  };

  const handleGenerateResume = async (jobId) => {
    try {
      const { data } = await resumeAPI.generate(jobId, true);
      toast.success(data.message || 'Tailored resume generated & applied');
      navigate('/resume');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Resume generation failed');
    }
  };

  const handleQuickApply = async (jobId) => {
    try {
      const { data } = await applicationsAPI.quickApply({ jobId });
      toast.success(data.message || 'Application submitted!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Direct apply failed');
    }
  };

  const handleGenerateCoverLetter = async (jobId) => {
    try {
      await resumeAPI.generateCoverLetter(jobId, 'professional');
      toast.success('Cover letter generated');
      navigate('/resume?tab=cover-letters');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cover letter generation failed');
    }
  };

  const displayItems = activeTab === 'recommended' ? recommended : jobs;

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 'var(--content-max-width)', margin: '0 auto' }}>
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 4, color: 'var(--c-primary)' }}>
            Jobs &amp; Matches
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
            Freshers, Startups, Product-Based &amp; FinTech roles — auto-updated every 30 min from Official Sites, UseAstra, Internshala, LinkedIn, Remotive, Arbeitnow &amp; RemoteOK.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-secondary" onClick={handleScoreAll} disabled={scoringAll}>
            <Sparkles size={15} />
            {scoringAll ? 'Scoring...' : 'Score All Roles'}
          </button>
          <button className="btn-primary" onClick={handleSyncLatest} disabled={syncing}>
            <RefreshCw size={15} />
            {syncing ? 'Syncing...' : 'Sync Latest Roles'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        {[
          { key: 'all', label: 'Latest & All Jobs', icon: Briefcase },
          { key: 'recommended', label: 'Recommended Matches', icon: Star },
        ].map(({ key, label, icon: Icon }) => {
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
                background: isActive ? 'var(--c-accent)' : 'var(--glass-bg)',
                backdropFilter: 'var(--glass-backdrop)',
                border: `1px solid ${isActive ? 'var(--c-accent)' : 'var(--color-border)'}`,
                borderRadius: 'var(--radius-full)',
                cursor: 'pointer',
                color: isActive ? '#FFFFFF' : 'var(--c-primary)',
                fontWeight: 600,
                fontSize: 13.5,
              }}
            >
              <Icon size={15} /> {label}
            </button>
          );
        })}
      </div>

      {/* Filter Glass Bar */}
      <div className="bento-card" style={{ padding: 18, marginBottom: 22 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <div style={{ flex: '1 1 260px', position: 'relative' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--color-text-muted)',
              }}
            />
            <input
              className="input-field"
              placeholder="Search role, company, skill, city, or source..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              style={{ paddingLeft: 38 }}
            />
          </div>

          <select
            aria-label="Job type filter"
            value={filterType}
            onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
            className="input-field"
            style={{ width: 170 }}
          >
            <option value="">All Job Types</option>
            <option value="full-time">Full-time</option>
            <option value="internship">Internship</option>
            <option value="graduate">Graduate</option>
            <option value="contract">Contract</option>
          </select>
        </div>

        {/* Category + Location + Work Mode + Source Pills */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 4 }}>
              <Sparkles size={13} /> Category:
            </span>
            {CATEGORY_PRESETS.map((cat) => {
              const selected = filterCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  onClick={() => { setFilterCategory(cat.key); setPage(1); }}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: `1px solid ${selected ? 'var(--c-secondary)' : 'var(--color-border)'}`,
                    background: selected ? 'var(--c-secondary)' : '#FFFFFF',
                    color: selected ? '#FFFFFF' : 'var(--c-primary)',
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 4 }}>
                <Globe size={13} /> Location:
              </span>
              {LOCATION_PRESETS.map((loc) => {
                const selected = filterLocation === loc.key;
                return (
                  <button
                    key={loc.key}
                    onClick={() => { setFilterLocation(loc.key); setPage(1); }}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: `1px solid ${selected ? 'var(--c-accent)' : 'var(--color-border)'}`,
                      background: selected ? 'rgba(13, 148, 136, 0.14)' : 'rgba(255,255,255,0.6)',
                      color: selected ? 'var(--color-primary-dark)' : 'var(--color-text-secondary)',
                    }}
                  >
                    {loc.label}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 4 }}>
                <Building2 size={13} /> Mode:
              </span>
              {WORK_MODES.map((wm) => {
                const selected = filterWorkMode === wm.key;
                return (
                  <button
                    key={wm.key}
                    onClick={() => { setFilterWorkMode(wm.key); setPage(1); }}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: `1px solid ${selected ? 'var(--c-primary)' : 'var(--color-border)'}`,
                      background: selected ? 'var(--c-primary)' : 'rgba(255,255,255,0.6)',
                      color: selected ? '#FFFFFF' : 'var(--color-text-secondary)',
                    }}
                  >
                    {wm.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 4 }}>
              <Layers size={13} /> Source:
            </span>
            {SOURCE_FILTERS.map((src) => {
              const selected = filterSource === src.key;
              return (
                <button
                  key={src.key}
                  onClick={() => { setFilterSource(src.key); setPage(1); }}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: `1px solid ${selected ? 'var(--c-accent)' : 'var(--color-border)'}`,
                    background: selected ? 'var(--c-accent)' : 'rgba(255,255,255,0.6)',
                    color: selected ? '#FFFFFF' : 'var(--color-text-secondary)',
                  }}
                >
                  {src.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results count */}
      {pagination && (
        <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginBottom: 16 }}>
          {pagination.total.toLocaleString()} {pagination.total === 1 ? 'role' : 'roles'} found (sorted newest first)
        </p>
      )}

      {/* Job grid */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 16 }}>
          {Array(6).fill(0).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 220, borderRadius: 'var(--radius-xl)' }} />
          ))}
        </div>
      ) : displayItems.length === 0 ? (
        <div className="bento-card empty-state">
          <Briefcase size={44} color="var(--c-accent)" />
          <h3 style={{ fontSize: 18 }}>No matching roles found</h3>
          <p style={{ color: 'var(--color-text-secondary)', maxWidth: 440, fontSize: 14 }}>
            {activeTab === 'recommended'
              ? 'Click "Score All Roles" above to evaluate India, Bengaluru, Startup, Remote, and Abroad openings against your profile.'
              : 'Try clearing a filter or click "Sync Latest Roles" to pull fresh openings.'}
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            {activeTab === 'recommended' && (
              <button className="btn-primary" onClick={handleScoreAll} disabled={scoringAll}>
                <Sparkles size={15} /> {scoringAll ? 'Scoring...' : 'Score All Roles'}
              </button>
            )}
            <button className="btn-secondary" onClick={handleSyncLatest} disabled={syncing}>
              <RefreshCw size={15} /> Sync Latest Roles
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 16 }}>
          {displayItems.map((item) => {
            const job = item.jobId || item;
            const match = typeof item.overallScore === 'number' ? item.overallScore : job.matchScore;
            return (
              <JobCard
                key={item._id}
                job={job}
                matchScore={match}
                analysing={analysing[job._id]}
                onView={() => navigate(`/jobs/${job._id}`)}
                onAnalyse={() => handleAnalyse(job._id)}
                onGenerateResume={() => handleGenerateResume(job._id)}
                onGenerateCoverLetter={() => handleGenerateCoverLetter(job._id)}
                onQuickApply={() => handleQuickApply(job._id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatSalary(job) {
  if (!job.salaryMin) return null;
  if (job.salaryCurrency === 'INR') {
    if (job.salaryPeriod === 'monthly') {
      return `₹${(job.salaryMin / 1000).toFixed(0)}k–₹${((job.salaryMax || job.salaryMin) / 1000).toFixed(0)}k / mo`;
    }
    const minLpa = (job.salaryMin / 100000).toFixed(1);
    const maxLpa = ((job.salaryMax || job.salaryMin) / 100000).toFixed(1);
    return `₹${minLpa}L–₹${maxLpa}L / yr`;
  }
  if (job.salaryPeriod === 'hourly') {
    return `$${job.salaryMin}–$${job.salaryMax || job.salaryMin}/hr`;
  }
  return `$${Math.round(job.salaryMin / 1000)}k–$${Math.round((job.salaryMax || job.salaryMin) / 1000)}k`;
}

function JobCard({ job, matchScore, analysing, onView, onAnalyse, onGenerateResume, onGenerateCoverLetter, onQuickApply }) {
  const salaryText = formatSalary(job);
  const postedDate = job.postedAt || job.discoveredAt;
  const isNew = postedDate && (Date.now() - new Date(postedDate).getTime()) < 24 * 60 * 60 * 1000;

  return (
    <div
      className="bento-card"
      style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer' }}
      onClick={onView}
    >
      <div>
        <div className="flex-between" style={{ alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
              {isNew && (
                <span className="badge badge-primary" style={{ fontSize: 10.5 }}>NEW</span>
              )}
              {job.sourceLabel && (
                <span className="badge badge-muted" style={{ fontSize: 10.5 }}>{job.sourceLabel}</span>
              )}
            </div>
            <h4 className="truncate" style={{ fontSize: 16, fontWeight: 700, marginBottom: 3, color: 'var(--c-primary)' }}>
              {job.title}
            </h4>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--c-accent)' }}>
              {job.company}
            </div>
          </div>

          {typeof matchScore === 'number' && (
            <span className="badge badge-primary" style={{ fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
              {matchScore}% match
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
          {job.location && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <MapPin size={13} color="var(--c-accent)" /> {job.location}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {job.workMode && (
            <span className="badge badge-primary" style={{ textTransform: 'capitalize' }}>
              {job.workMode === 'onsite' ? 'On-site' : job.workMode}
            </span>
          )}
          {job.type && (
            <span className="badge badge-warning" style={{ textTransform: 'capitalize' }}>
              {job.type}
            </span>
          )}
          {salaryText && (
            <span className="badge badge-muted" style={{ fontFamily: 'var(--font-mono)' }}>
              {salaryText}
            </span>
          )}
        </div>

        {job.requiredSkills?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
            {job.requiredSkills.slice(0, 4).map((s) => (
              <span
                key={s}
                style={{
                  padding: '3px 9px',
                  background: 'rgba(11, 15, 20, 0.04)',
                  borderRadius: 6,
                  fontSize: 11.5,
                  color: 'var(--color-text-secondary)',
                  border: '1px solid rgba(11, 15, 20, 0.1)',
                }}
              >
                {s}
              </span>
            ))}
            {job.requiredSkills.length > 4 && (
              <span style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                +{job.requiredSkills.length - 4}
              </span>
            )}
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          gap: 6,
          paddingTop: 12,
          borderTop: '1px solid var(--color-border)',
          flexWrap: 'wrap',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="btn-secondary"
          style={{ padding: '7px 10px', fontSize: 12 }}
          onClick={onAnalyse}
          disabled={analysing}
        >
          <Zap size={13} /> {analysing ? 'Scoring...' : 'Score'}
        </button>
        <button
          className="btn-secondary"
          style={{ padding: '7px 10px', fontSize: 12 }}
          onClick={onGenerateCoverLetter}
        >
          <Mail size={13} /> Cover Letter
        </button>
        <button
          className="btn-secondary"
          style={{ padding: '7px 10px', fontSize: 12 }}
          onClick={onGenerateResume}
        >
          <FileText size={13} /> Tailor &amp; Apply
        </button>
        <button
          className="btn-primary"
          style={{ padding: '7px 11px', fontSize: 12, marginLeft: 'auto' }}
          onClick={onQuickApply}
        >
          <Send size={13} /> Apply Now
        </button>
        {(job.applicationUrl || job.sourceUrl) && (
          <a
            href={job.applicationUrl || job.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-icon"
            title="Apply on official site"
            style={{ width: 32, height: 32 }}
          >
            <ExternalLink size={13} />
          </a>
        )}
      </div>

      {postedDate && (
        <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 10 }}>
          Launched {formatDistanceToNow(new Date(postedDate), { addSuffix: true })}
        </div>
      )}
    </div>
  );
}
