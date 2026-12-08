import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Zap, ArrowRight, CheckCircle, Sparkles, Briefcase, FileText,
  Send, Globe, Shield, ChevronDown, ChevronUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

const PLANS = [
  {
    id: 'free',
    name: 'Starter',
    priceInr: '₹0',
    priceUsd: '$0',
    period: 'forever',
    credits: '10 auto-apply credits / mo',
    features: [
      'Discover newly launched India, Bengaluru & Remote roles',
      'AI match scoring & eligibility checks',
      'Tailored DOCX resume & cover letter preview',
      'Direct one-click apply tracking',
    ],
    cta: 'Start Free',
    highlight: false,
  },
  {
    id: 'pro',
    name: 'Pro Copilot',
    priceInr: '₹799',
    priceUsd: '$12',
    period: '/ month',
    credits: '150 auto-apply credits / mo',
    features: [
      'Priority sync from Official Sites, UseAstra, LinkedIn & Internshala',
      'Unlimited tailored resumes & cover letters',
      '24/7 autonomous discovery & auto-apply agent',
      'LinkedIn headline & About optimiser',
      'Abroad & visa-sponsored job filters',
    ],
    cta: 'Get Pro Copilot',
    highlight: true,
  },
  {
    id: 'turbo',
    name: 'Turbo Unlimited',
    priceInr: '₹1,999',
    priceUsd: '$29',
    period: '/ month',
    credits: '1,000 auto-apply credits / mo',
    features: [
      'Everything in Pro Copilot',
      'Instant priority alerts for newly launched startup roles',
      'Multi-tone cover letters & ATS keyword tuning',
      'Dedicated high-concurrency background agent',
    ],
    cta: 'Go Turbo',
    highlight: false,
  },
];

const FAQS = [
  {
    q: 'What does the Mauka Autonomous Agent actually do?',
    a: 'Think of the agent as your personal 24/7 job-application assistant. Once you upload your resume or fill your profile, it continuously scans company career sites and job boards, scores each role against your skills, tailors an ATS-ready resume and cover letter for high-match roles, and submits or queues applications based on your permissions.',
  },
  {
    q: 'How is Mauka similar to UseAstra?',
    a: 'Just like UseAstra, Mauka lets you choose a plan, set your target roles and locations (India, Bengaluru, Remote, or Abroad), and let the AI copilot discover newly launched roles, tailor your resume per job, and apply directly — saving hours of manual form-filling.',
  },
  {
    q: 'Can I review my tailored resume before applying?',
    a: 'Yes. In Resumes & Letters, every tailored resume displays its updated summary, highlighted skills, and ATS keywords right on the page, and you can either enable auto-apply or click Apply Now manually.',
  },
  {
    q: 'Which job sources and locations are covered?',
    a: 'Mauka aggregates roles from official company career pages (Greenhouse, Lever, Ashby), startup boards like UseAstra & YC, Internshala, LinkedIn, and global remote boards (Remotive, Arbeitnow) across Bengaluru, India, Remote, and Abroad.',
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [currency, setCurrency] = useState('INR');
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', color: 'var(--c-primary)' }}>
      {/* Navigation */}
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        background: 'rgba(245, 247, 251, 0.9)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--color-border)',
      }}>
        <div style={{
          maxWidth: 1240,
          margin: '0 auto',
          padding: '14px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              background: 'var(--c-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Zap size={18} color="var(--c-accent)" />
            </div>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 20, color: 'var(--c-primary)' }}>
              Mauka
            </span>
          </div>

          <nav className="d-none d-md-flex" style={{ gap: 28, fontSize: 14, fontWeight: 600 }}>
            <a href="#how-it-works" style={{ color: 'var(--c-primary)' }}>How Agent Works</a>
            <a href="#sources" style={{ color: 'var(--c-primary)' }}>Job Sources</a>
            <a href="#pricing" style={{ color: 'var(--c-primary)' }}>Pricing</a>
            <a href="#faq" style={{ color: 'var(--c-primary)' }}>FAQ</a>
          </nav>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {isAuthenticated ? (
              <button className="btn-primary" onClick={() => navigate('/dashboard')}>
                Open Workspace <ArrowRight size={15} />
              </button>
            ) : (
              <>
                <Link to="/auth/login" className="btn-secondary" style={{ padding: '8px 16px' }}>
                  Sign In
                </Link>
                <Link to="/auth/register" className="btn-primary" style={{ padding: '8px 18px' }}>
                  Start Free <ArrowRight size={15} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1240, margin: '0 auto', padding: '48px 24px 80px' }}>
        {/* Hero Bento Section */}
        <section className="bento-grid" style={{ marginBottom: 64 }}>
          <div
            className="bento-card-dark"
            style={{
              gridColumn: 'span 8',
              padding: '44px 36px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 24,
            }}
          >
            <div>
              <span className="badge badge-success" style={{ marginBottom: 18 }}>
                <Sparkles size={12} /> Autonomous AI Job-Application Copilot
              </span>
              <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3.1rem)', fontWeight: 800, color: '#FFFFFF', lineHeight: 1.1, marginBottom: 16 }}>
                Stop applying manually. Let Mauka apply to matching jobs for you.
              </h1>
              <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.74)', maxWidth: 580, lineHeight: 1.65 }}>
                Mauka monitors official company sites, startups (UseAstra, YC), LinkedIn, Internshala, and global remote boards — scores your fit, tailors your resume, and applies in one click or on autopilot.
              </p>
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to={isAuthenticated ? '/dashboard' : '/auth/register'} className="btn-primary" style={{ padding: '13px 26px', fontSize: 15 }}>
                Start Applying Free <ArrowRight size={16} />
              </Link>
              <a href="#pricing" className="btn-secondary" style={{ padding: '13px 22px', fontSize: 15 }}>
                View Plans
              </a>
            </div>
          </div>

          {/* Hero Right Bento Stack */}
          <div style={{ gridColumn: 'span 4', display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="bento-card" style={{ padding: 24, flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-secondary)', textTransform: 'uppercase', marginBottom: 6 }}>
                Live Multi-Source Coverage
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 34, fontWeight: 800, color: 'var(--c-primary)' }}>
                20+ Feeds
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', marginTop: 6 }}>
                Bengaluru, India, Remote &amp; Abroad roles sorted newest-launched first.
              </p>
            </div>

            <div className="bento-card" style={{ padding: 24, flex: 1, borderColor: 'var(--c-secondary)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-secondary)', textTransform: 'uppercase', marginBottom: 6 }}>
                1-Click Tailoring + Apply
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 34, fontWeight: 800, color: 'var(--c-primary)' }}>
                &lt; 5 sec
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', marginTop: 6 }}>
                Tailored ATS resume preview, cover letter, and direct application tracking.
              </p>
            </div>
          </div>
        </section>

        {/* How the Agent Works */}
        <section id="how-it-works" style={{ marginBottom: 72 }}>
          <div style={{ marginBottom: 28 }}>
            <span className="badge badge-primary" style={{ marginBottom: 10 }}>How the Agent Works</span>
            <h2 style={{ fontSize: 32, fontWeight: 800 }}>Four autonomous steps from profile to submitted application</h2>
          </div>

          <div className="bento-grid">
            {[
              {
                step: '01',
                icon: Briefcase,
                title: 'Discover Newly Launched Roles',
                desc: 'Agent scans official company ATS boards, startups (UseAstra, YC), LinkedIn, Internshala, and global remote APIs.',
              },
              {
                step: '02',
                icon: Zap,
                title: 'Score Eligibility & Skill Fit',
                desc: 'Checks your skills, projects, and experience against every role so you focus on high-probability matches.',
              },
              {
                step: '03',
                icon: FileText,
                title: 'Tailor Resume & Cover Letter',
                desc: 'Generates an ATS-optimised DOCX resume and role-specific cover letter you can inspect right on screen.',
              },
              {
                step: '04',
                icon: Send,
                title: 'Auto-Apply or Direct Apply',
                desc: 'Submits applications automatically with your permission or lets you apply in one click and track status.',
              },
            ].map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="bento-card" style={{ gridColumn: 'span 3', padding: 24 }}>
                <div className="flex-between" style={{ marginBottom: 16 }}>
                  <div style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    background: 'rgba(37, 99, 235, 0.1)',
                    color: 'var(--c-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <Icon size={20} />
                  </div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 700, color: 'var(--color-text-muted)' }}>
                    {step}
                  </span>
                </div>
                <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>{title}</h3>
                <p style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Job Sources Bento */}
        <section id="sources" style={{ marginBottom: 72 }}>
          <div className="bento-card" style={{ padding: 32 }}>
            <div className="flex-between" style={{ flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
              <div>
                <h2 style={{ fontSize: 26, fontWeight: 800, marginBottom: 6 }}>Every major opportunity channel in one feed</h2>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: 14.5 }}>
                  Filter effortlessly by India, Bengaluru, Remote, Hybrid, On-site, and Abroad.
                </p>
              </div>
              <Globe size={28} color="var(--c-secondary)" />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {[
                'Official Company Career Sites',
                'UseAstra & Early-Stage Startups',
                'Internshala Internships',
                'LinkedIn Jobs',
                'Bengaluru Tech Hubs (Razorpay, Swiggy, Zerodha, CRED)',
                'Remotive & Arbeitnow Global Remote',
                'Visa-Sponsored Abroad Roles',
              ].map((tag) => (
                <span key={tag} className="badge badge-primary" style={{ padding: '8px 14px', fontSize: 13 }}>
                  <CheckCircle size={13} /> {tag}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" style={{ marginBottom: 72 }}>
          <div className="flex-between" style={{ flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
            <div>
              <span className="badge badge-success" style={{ marginBottom: 10 }}>Simple Plans</span>
              <h2 style={{ fontSize: 32, fontWeight: 800 }}>Pay only for the velocity you need</h2>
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

          <div className="bento-grid">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={plan.highlight ? 'bento-card-dark' : 'bento-card'}
                style={{
                  gridColumn: 'span 4',
                  padding: 28,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 20,
                }}
              >
                <div>
                  <div className="flex-between" style={{ marginBottom: 14 }}>
                    <h3 style={{ fontSize: 20, fontWeight: 800, color: plan.highlight ? '#FFFFFF' : 'var(--c-primary)' }}>
                      {plan.name}
                    </h3>
                    <span className={plan.highlight ? 'badge badge-success' : 'badge badge-primary'}>
                      {plan.credits}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 18 }}>
                    <span style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 38,
                      fontWeight: 800,
                      color: plan.highlight ? '#FFFFFF' : 'var(--c-primary)',
                    }}>
                      {currency === 'INR' ? plan.priceInr : plan.priceUsd}
                    </span>
                    <span style={{ fontSize: 14, color: plan.highlight ? 'rgba(255,255,255,0.65)' : 'var(--color-text-muted)' }}>
                      {plan.period}
                    </span>
                  </div>

                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {plan.features.map((feat) => (
                      <li
                        key={feat}
                        style={{
                          display: 'flex',
                          gap: 8,
                          fontSize: 13.5,
                          color: plan.highlight ? 'rgba(255,255,255,0.84)' : 'var(--color-text-secondary)',
                        }}
                      >
                        <CheckCircle size={15} color={plan.highlight ? 'var(--c-accent)' : 'var(--c-secondary)'} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={isAuthenticated ? '/pricing' : '/auth/register'}
                  className={plan.highlight ? 'btn-primary' : 'btn-secondary'}
                  style={{ width: '100%', padding: '12px 18px' }}
                >
                  {plan.cta} <ArrowRight size={15} />
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" style={{ marginBottom: 48 }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 20 }}>Frequently Asked Questions</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="bento-card" style={{ padding: '18px 22px' }}>
                  <button
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    style={{
                      width: '100%',
                      background: 'none',
                      border: 'none',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontSize: 16,
                      fontWeight: 700,
                      color: 'var(--c-primary)',
                    }}
                  >
                    <span>{item.q}</span>
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  {isOpen && (
                    <p style={{ marginTop: 10, fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.65 }}>
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer style={{ borderTop: '1px solid var(--color-border)', padding: '24px', textAlign: 'center', fontSize: 13, color: 'var(--color-text-muted)' }}>
        <Shield size={13} style={{ marginRight: 6 }} />
        Mauka — AI Career &amp; Opportunity Copilot · Built for focused job seekers
      </footer>
    </div>
  );
}
