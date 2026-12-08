import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Star, ExternalLink, ChevronRight } from 'lucide-react';
import { applicationsAPI } from '../../services/api.js';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'matched', label: 'Matched' },
  { value: 'resume-generated', label: 'Resume Ready' },
  { value: 'application-prepared', label: 'Prepared' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
];

const STATUS_STYLES = {
  'submitted': 'badge-success',
  'interview': 'badge-primary',
  'offer': 'badge-success',
  'rejected': 'badge-error',
  'assessment': 'badge-info',
  'resume-generated': 'badge-info',
  'application-prepared': 'badge-info',
  'awaiting-permission': 'badge-warning',
  'awaiting-manual-action': 'badge-warning',
  'matched': 'badge-primary',
  'default': 'badge-muted',
};

export default function ApplicationsPage() {
  const navigate = useNavigate();
  const [apps, setApps] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [appsRes, statsRes] = await Promise.all([
        applicationsAPI.list({ page, limit: 20, status: statusFilter || undefined, search: search || undefined }),
        applicationsAPI.stats(),
      ]);
      setApps(appsRes.data.data);
      setPagination(appsRes.data.pagination);
      setStats(statsRes.data.data);
    } catch { toast.error('Failed to load applications'); }
    finally { setLoading(false); }
  }, [page, search, statusFilter]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleStar = async (id, e) => {
    e.stopPropagation();
    await applicationsAPI.toggleStar(id);
    fetchData();
  };

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 'var(--content-max-width)', margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 4 }}>Applications Tracker</h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>Every application your agent has prepared or submitted</p>
      </div>

      {/* Stats row */}
      {stats && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
          {[
            { label: 'Total', value: stats.total, color: 'var(--color-primary)' },
            { label: 'Submitted', value: stats.submitted || 0, color: 'var(--color-success)' },
            { label: 'Interview', value: stats.interview || 0, color: 'var(--color-info)' },
            { label: 'Offer', value: stats.offer || 0, color: 'var(--color-secondary)' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{
              padding: '12px 20px', background: 'var(--glass-bg)',
              border: '1px solid var(--color-border)', borderRadius: 'var(--radius-xl)',
            }}>
              <div style={{ fontSize: 22, fontWeight: 800, color }}>{value}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <div style={{ flex: 1, position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
          <input className="input-field" placeholder="Search applications..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} style={{ paddingLeft: 38 }} />
        </div>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="input-field" style={{ width: 200 }}>
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th></th>
              <th>Role & Company</th>
              <th>Status</th>
              <th>Match</th>
              <th>Updated</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array(5).fill(0).map((_, i) => (
                <tr key={i}>
                  {Array(6).fill(0).map((_, j) => (
                    <td key={j}><div className="skeleton" style={{ height: 16, borderRadius: 4 }} /></td>
                  ))}
                </tr>
              ))
            ) : apps.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 48, color: 'var(--color-text-muted)' }}>
                  No applications found
                </td>
              </tr>
            ) : (
              apps.map((app) => (
                <tr key={app._id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/applications/${app._id}`)}>
                  <td>
                    <button onClick={(e) => handleStar(app._id, e)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: app.isStarred ? 'var(--color-warning)' : 'var(--color-text-muted)' }}>
                      <Star size={15} fill={app.isStarred ? 'currentColor' : 'none'} />
                    </button>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-text-primary)' }}>{app.jobTitle}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{app.company}</div>
                  </td>
                  <td>
                    <span className={`badge ${STATUS_STYLES[app.status] || STATUS_STYLES.default}`}>
                      {app.status.replace(/-/g, ' ')}
                    </span>
                  </td>
                  <td>
                    {app.matchScore ? (
                      <span style={{ fontWeight: 700, fontSize: 13, color: app.matchScore >= 75 ? 'var(--color-success)' : app.matchScore >= 55 ? 'var(--color-warning)' : 'var(--color-text-muted)' }}>
                        {app.matchScore}%
                      </span>
                    ) : '—'}
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                    {formatDistanceToNow(new Date(app.updatedAt), { addSuffix: true })}
                  </td>
                  <td><ChevronRight size={16} style={{ color: 'var(--color-text-muted)' }} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 24 }}>
          <button className="btn-secondary" onClick={() => setPage((p) => p - 1)} disabled={!pagination.hasPrev} style={{ padding: '8px 16px' }}>Previous</button>
          <span style={{ padding: '8px 16px', color: 'var(--color-text-secondary)', fontSize: 14 }}>Page {pagination.page} of {pagination.totalPages}</span>
          <button className="btn-secondary" onClick={() => setPage((p) => p + 1)} disabled={!pagination.hasNext} style={{ padding: '8px 16px' }}>Next</button>
        </div>
      )}
    </div>
  );
}
