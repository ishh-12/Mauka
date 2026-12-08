import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Zap, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import toast from 'react-hot-toast';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handle = (f) => (e) => setForm((v) => ({ ...v, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    if (form.password.length < 8 || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(form.password)) {
      setErrors({ password: 'Password must be 8+ chars with uppercase, lowercase, and a number' });
      return;
    }
    setLoading(true);
    try {
      const user = await register(form);
      toast.success(`Welcome, ${user.firstName}! Setting up your career agent...`);
      navigate('/onboarding');
    } catch (err) {
      if (!err.response) {
        toast.error('Cannot reach the server. Please ensure the backend is running on port 5001.');
        return;
      }
      const apiErrors = err.response?.data?.errors;
      if (apiErrors) {
        const map = {};
        apiErrors.forEach((e) => { map[e.field] = e.message; });
        setErrors(map);
      } else {
        toast.error(err.response?.data?.message || 'Registration failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg)', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 480 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 40, justifyContent: 'center' }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
            display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-glow)',
          }}>
            <Zap size={22} color="white" />
          </div>
          <div style={{ fontWeight: 800, fontSize: 18, color: 'var(--color-text-primary)' }}>Mauka</div>
        </div>

        <div className="glass-card" style={{ padding: 40 }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8, textAlign: 'center' }}>Create your account</h1>
          <p style={{ color: 'var(--color-text-secondary)', textAlign: 'center', marginBottom: 32, fontSize: 14 }}>
            Your AI career agent will be ready in minutes.
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <label className="input-label">First name</label>
                <input type="text" value={form.firstName} onChange={handle('firstName')} className="input-field" placeholder="Alex" required />
                {errors.firstName && <span style={{ color: 'var(--color-error)', fontSize: 12 }}>{errors.firstName}</span>}
              </div>
              <div>
                <label className="input-label">Last name</label>
                <input type="text" value={form.lastName} onChange={handle('lastName')} className="input-field" placeholder="Johnson" required />
              </div>
            </div>
            <div>
              <label className="input-label">Email address</label>
              <input type="email" value={form.email} onChange={handle('email')} className="input-field" placeholder="you@example.com" required />
              {errors.email && <span style={{ color: 'var(--color-error)', fontSize: 12 }}>{errors.email}</span>}
            </div>
            <div>
              <label className="input-label">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password} onChange={handle('password')}
                  className="input-field" placeholder="Min. 8 characters" required
                  style={{ paddingRight: 44 }}
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)',
                }}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && <span style={{ color: 'var(--color-error)', fontSize: 12 }}>{errors.password}</span>}
            </div>

            <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', marginTop: 8 }}>
              {loading ? 'Creating account...' : <><span>Create account</span><ArrowRight size={16} /></>}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 24, fontSize: 14, color: 'var(--color-text-secondary)' }}>
            Already have an account?{' '}
            <Link to="/auth/login" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
