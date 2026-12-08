import React, { useEffect, useState } from 'react';
import { CheckCircle, Zap, Sparkles, ArrowRight } from 'lucide-react';
import { billingAPI } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import toast from 'react-hot-toast';

export default function PricingPage() {
  const { user, updateUser } = useAuth();
  const [plans, setPlans] = useState([]);
  const [current, setCurrent] = useState(null);
  const [currency, setCurrency] = useState('INR');
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState('');

  useEffect(() => {
    billingAPI.plans()
      .then(({ data }) => {
        setPlans(data.data.plans || []);
        setCurrent(data.data.current);
      })
      .catch(() => toast.error('Failed to load plans'))
      .finally(() => setLoading(false));
  }, []);

  const handleSelectPlan = async (planId) => {
    setSubscribing(planId);
    try {
      const { data } = await billingAPI.subscribe(planId);
      setCurrent(data.data);
      updateUser({ plan: data.data.plan, applicationCredits: data.data.applicationCredits });
      toast.success(data.message || 'Plan updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update plan');
    } finally {
      setSubscribing('');
    }
  };

  const activePlan = current?.plan || user?.plan || 'free';
  const credits = current?.applicationCredits ?? user?.applicationCredits ?? 10;

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 'var(--content-max-width)', margin: '0 auto' }}>
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 4, color: 'var(--c-primary)' }}>
            Plans &amp; Auto-Apply Credits
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
            Choose a plan to power your autonomous job discovery, tailored resumes, and direct applications.
          </p>
        </div>

        <div style={{ display: 'inline-flex', padding: 4, background: '#FFFFFF', borderRadius: 999, border: '1px solid var(--color-border)' }}>
          {['INR', 'USD'].map((cur) => (
            <button
              key={cur}
              onClick={() => setCurrency(cur)}
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                border: 'none',
                cursor: 'pointer',
                fontSize: 12.5,
                fontWeight: 700,
                background: currency === cur ? 'var(--c-primary)' : 'transparent',
                color: currency === cur ? '#FFFFFF' : 'var(--c-primary)',
              }}
            >
              {cur}
            </button>
          ))}
        </div>
      </div>

      {/* Current Plan Bento Banner */}
      <div className="bento-card-dark" style={{ padding: 24, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'var(--c-accent)',
            color: 'var(--c-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Zap size={20} />
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)', textTransform: 'uppercase', fontWeight: 700 }}>
              Active Plan
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, textTransform: 'capitalize' }}>
              {activePlan} Plan
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)' }}>Available Auto-Apply Credits</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 800, color: 'var(--c-accent)' }}>
            {credits}
          </div>
        </div>
      </div>

      {/* Plan Cards */}
      {loading ? (
        <div className="bento-grid">
          {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ gridColumn: 'span 4', height: 340 }} />)}
        </div>
      ) : (
        <div className="bento-grid">
          {plans.map((plan) => {
            const isCurrent = activePlan === plan.id;
            const isPro = plan.id === 'pro';
            return (
              <div
                key={plan.id}
                className="bento-card"
                style={{
                  gridColumn: 'span 4',
                  padding: 26,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 20,
                  borderColor: isCurrent ? 'var(--c-secondary)' : isPro ? 'var(--c-primary)' : undefined,
                }}
              >
                <div>
                  <div className="flex-between" style={{ marginBottom: 12 }}>
                    <h3 style={{ fontSize: 20, fontWeight: 800 }}>{plan.name}</h3>
                    <span className={isCurrent ? 'badge badge-success' : 'badge badge-primary'}>
                      {isCurrent ? 'Current Plan' : plan.badge}
                    </span>
                  </div>

                  <p style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', marginBottom: 16 }}>
                    {plan.description}
                  </p>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 18 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: 36, fontWeight: 800 }}>
                      {currency === 'INR' ? `₹${plan.priceInr.toLocaleString()}` : `$${plan.priceUsd}`}
                    </span>
                    <span style={{ fontSize: 13.5, color: 'var(--color-text-muted)' }}>
                      /{plan.period}
                    </span>
                  </div>

                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {plan.features.map((f) => (
                      <li key={f} style={{ display: 'flex', gap: 8, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                        <CheckCircle size={15} color="var(--c-secondary)" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  className={isCurrent ? 'btn-secondary' : 'btn-primary'}
                  disabled={isCurrent || subscribing === plan.id}
                  onClick={() => handleSelectPlan(plan.id)}
                  style={{ width: '100%', padding: '11px 18px' }}
                >
                  <Sparkles size={14} />
                  {isCurrent
                    ? 'Active Plan'
                    : subscribing === plan.id
                      ? 'Activating...'
                      : `Switch to ${plan.name}`}
                  {!isCurrent && <ArrowRight size={14} />}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
