import React, { useEffect, useState } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from 'recharts';
import { analyticsAPI } from '../../services/api.js';

const COLORS = ['#2563EB', '#84CC16', '#090B0E', 'rgba(37, 99, 235, 0.65)', 'rgba(163, 230, 53, 0.7)', 'rgba(9, 11, 14, 0.45)'];

export default function AnalyticsPage() {
  const [stats, setStats] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([analyticsAPI.dashboard(), analyticsAPI.timeline(30)])
      .then(([statsRes, timeRes]) => {
        setStats(statsRes.data.data);
        setTimeline(timeRes.data.data.timeline || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, maxWidth: 1200, margin: '0 auto' }}>
      {Array(4).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: 300, borderRadius: 'var(--radius-xl)' }} />)}
    </div>
  );

  const statusData = stats?.applicationsByStatus
    ? Object.entries(stats.applicationsByStatus).map(([name, value]) => ({ name: name.replace(/-/g, ' '), value }))
    : [];

  const funnelData = [
    { stage: 'Discovered', count: stats?.totalJobsDiscovered || 0 },
    { stage: 'Eligible', count: stats?.eligibleJobs || 0 },
    { stage: 'High Match', count: stats?.highMatchOpportunities || 0 },
    { stage: 'Applied', count: stats?.submitted || 0 },
    { stage: 'Interview', count: stats?.interviews || 0 },
    { stage: 'Offer', count: stats?.offers || 0 },
  ];

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 'var(--content-max-width)', margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 4 }}>Career Analytics</h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>Data-driven insights into your job search progress</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* Application Funnel */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>Application Funnel</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={funnelData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.08)" />
              <XAxis dataKey="stage" tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-text-primary)' }}
              />
              <Bar dataKey="count" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Applications over time */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>Applications — Last 30 Days</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={timeline}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.08)" />
              <XAxis dataKey="_id" tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-text-primary)' }} />
              <Line type="monotone" dataKey="count" stroke="var(--color-secondary)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Status pie */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>Applications by Status</h3>
          {statusData.length > 0 ? (
            <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
              <ResponsiveContainer width={180} height={180}>
                <PieChart>
                  <Pie data={statusData} dataKey="value" cx="50%" cy="50%" innerRadius={50} outerRadius={80}>
                    {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {statusData.map((item, i) => (
                  <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 2, background: COLORS[i % COLORS.length], flexShrink: 0 }} />
                    <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{item.name}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-primary)', marginLeft: 'auto' }}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="empty-state" style={{ padding: 40 }}>No application data yet</div>
          )}
        </div>

        {/* Key numbers */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>Key Metrics</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {[
              { label: 'Response Rate', value: stats?.submitted ? `${Math.round((stats.interviews / Math.max(stats.submitted, 1)) * 100)}%` : '—' },
              { label: 'Offer Rate', value: stats?.interviews ? `${Math.round((stats.offers / Math.max(stats.interviews, 1)) * 100)}%` : '—' },
              { label: 'Avg Match Score', value: '—' },
              { label: 'Active Jobs', value: stats?.totalJobsDiscovered || 0 },
            ].map(({ label, value }) => (
              <div key={label} style={{ padding: '14px 16px', background: 'var(--glass-bg)', borderRadius: 'var(--radius-lg)' }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--color-primary-light)' }}>{value}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
