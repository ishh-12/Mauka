import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Zap, ArrowRight, CheckCircle, Sparkles, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handle = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate(from, { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed';
      toast.error(msg);
      setErrors({ general: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: 'var(--c-secondary)' }}>
      {/* Left: Minimalist Form */}
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 24px',
        background: 'var(--c-secondary)',
      }}>
        <div className="animate-fadeIn" style={{ width: '100%', maxWidth: 420 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 40 }}>
            <div style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'var(--c-accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 20px rgba(79, 70, 229, 0.28)',
            }}>
              <Zap size={22} color="#F8FAFC" />
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 20, color: 'var(--c-primary)' }}>
                Mauka
              </div>
              <div style={{ fontSize: 12, color: 'var(--c-accent)', fontWeight: 600 }}>
                AI Career &amp; Opportunity Copilot
              </div>
            </div>
          </div>

          <h1 style={{ fontSize: 30, fontWeight: 800, marginBottom: 8, color: 'var(--c-primary)' }}>
            Welcome back
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: 28, fontSize: 15 }}>
            Sign in to review matched roles, tailored resumes, and live agent activity.
          </p>

          {errors.general && (
            <div
              role="alert"
              style={{
                padding: '12px 16px',
                background: 'rgba(15, 23, 42, 0.06)',
                border: '1px solid rgba(15, 23, 42, 0.2)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--c-primary)',
                fontSize: 14,
                fontWeight: 500,
                marginBottom: 20,
              }}
            >
              {errors.general}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <label htmlFor="login-email" className="input-label">Email address</label>
              <input
                id="login-email"
                type="email"
                value={form.email}
                onChange={handle('email')}
                className="input-field"
                placeholder="you@example.com"
                required
                autoFocus
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label htmlFor="login-password" className="input-label" style={{ marginBottom: 0 }}>Password</label>
                <Link to="/auth/forgot-password" style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-accent)' }}>
                  Forgot password?
                </Link>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={handle('password')}
                  className="input-field"
                  placeholder="••••••••"
                  required
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
              style={{ width: '100%', padding: '12px 24px', marginTop: 4 }}
            >
              {loading ? 'Signing in...' : (<><span>Sign in</span><ArrowRight size={16} /></>)}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 28, fontSize: 14, color: 'var(--color-text-secondary)' }}>
            Don&apos;t have an account?{' '}
            <Link to="/auth/register" style={{ color: 'var(--c-accent)', fontWeight: 600 }}>
              Create one free
            </Link>
          </p>
        </div>
      </div>

      {/* Right: Deep Slate Bento Showcase (hidden on narrow screens via CSS) */}
      <div
        className="d-none d-lg-flex"
        style={{
          flex: 1,
          background: 'var(--c-primary)',
          color: 'var(--c-secondary)',
          padding: 48,
          flexDirection: 'column',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ maxWidth: 500, margin: '0 auto', width: '100%' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 14px',
            borderRadius: 999,
            background: 'rgba(79, 70, 229, 0.2)',
            border: '1px solid rgba(79, 70, 229, 0.45)',
            fontSize: 12,
            fontWeight: 600,
            marginBottom: 24,
            color: '#F8FAFC',
          }}>
            <Sparkles size={14} /> Built for Focused Job Searches
          </div>

          <h2 style={{ fontSize: 34, fontWeight: 800, color: '#F8FAFC', marginBottom: 14, lineHeight: 1.15 }}>
            Your career profile, working around the clock.
          </h2>
          <p style={{ color: 'rgba(248, 250, 252, 0.72)', fontSize: 15, marginBottom: 32, lineHeight: 1.65 }}>
            Discover relevant engineering roles, score eligibility automatically, and generate tailored ATS resumes in one unified workspace.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{
              padding: 18,
              borderRadius: 16,
              background: 'rgba(248, 250, 252, 0.06)',
              border: '1px solid rgba(248, 250, 252, 0.1)',
            }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 700, color: '#F8FAFC' }}>92%</div>
              <div style={{ fontSize: 13, color: 'rgba(248, 250, 252, 0.65)', marginTop: 4 }}>Avg. Skill Match Precision</div>
            </div>
            <div style={{
              padding: 18,
              borderRadius: 16,
              background: 'rgba(79, 70, 229, 0.18)',
              border: '1px solid rgba(79, 70, 229, 0.45)',
            }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 700, color: '#F8FAFC' }}>24/7</div>
              <div style={{ fontSize: 13, color: 'rgba(248, 250, 252, 0.8)', marginTop: 4 }}>Autonomous Discovery</div>
            </div>
            <div style={{
              gridColumn: 'span 2',
              padding: 18,
              borderRadius: 16,
              background: 'rgba(248, 250, 252, 0.04)',
              border: '1px solid rgba(248, 250, 252, 0.1)',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}>
              <div style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'var(--c-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <Shield size={18} color="#F8FAFC" />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14, color: '#F8FAFC' }}>Permission-First Automation</div>
                <div style={{ fontSize: 13, color: 'rgba(248, 250, 252, 0.65)' }}>
                  You control every action — from resume tailoring to final submission.
                </div>
              </div>
              <CheckCircle size={18} color="#F8FAFC" style={{ marginLeft: 'auto', opacity: 0.7 }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
