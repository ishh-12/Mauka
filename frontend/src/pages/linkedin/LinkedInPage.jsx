import React, { useState } from 'react';
import { Linkedin, Sparkles, Copy, CheckCircle } from 'lucide-react';
import { agentAPI } from '../../services/api.js';
import toast from 'react-hot-toast';

export default function LinkedInPage() {
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState({});

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const { data } = await agentAPI.linkedinOptimise();
      setContent(data.data.content);
      toast.success('LinkedIn content generated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Generation failed');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (key, text) => {
    await navigator.clipboard.writeText(text);
    setCopied((c) => ({ ...c, [key]: true }));
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied((c) => ({ ...c, [key]: false })), 2000);
  };

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 'var(--content-max-width)', margin: '0 auto' }}>
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 4, color: 'var(--c-primary)' }}>
            LinkedIn Profile Optimiser
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
            Generate recruiter-ready headlines, About copy, and skill sets tailored from your Mauka profile.
          </p>
        </div>

        <button className="btn-primary" onClick={handleGenerate} disabled={loading}>
          <Sparkles size={15} /> {loading ? 'Generating...' : 'Generate LinkedIn Content'}
        </button>
      </div>

      {!content ? (
        <div className="bento-card-dark" style={{ padding: 36, textAlign: 'center' }}>
          <div style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: 'var(--c-accent)',
            color: 'var(--c-primary)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}>
            <Linkedin size={26} />
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: '#FFFFFF', marginBottom: 8 }}>
            Copy-Ready LinkedIn Content
          </h2>
          <p style={{ color: 'rgba(255, 255, 255, 0.72)', maxWidth: 520, margin: '0 auto 24px', fontSize: 14.5 }}>
            Click below to generate 3 headline variants, an ATS-optimised About section, and skill recommendations you can paste directly into LinkedIn.
          </p>
          <button className="btn-primary" onClick={handleGenerate} disabled={loading} style={{ padding: '12px 28px' }}>
            <Sparkles size={16} /> {loading ? 'Generating...' : 'Generate LinkedIn Content'}
          </button>
        </div>
      ) : (
        <div className="bento-grid">
          {/* Headlines (7 cols) */}
          <section className="bento-card" style={{ gridColumn: 'span 7', padding: 24 }}>
            <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Linkedin size={18} color="var(--c-secondary)" /> Headline Options
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {content.headlines?.map((headline, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 14px',
                    background: 'rgba(9, 11, 14, 0.03)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <span className="badge badge-primary" style={{ fontFamily: 'var(--font-mono)' }}>#{i + 1}</span>
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 500, color: 'var(--c-primary)' }}>{headline}</span>
                  <button
                    onClick={() => copyToClipboard(`headline-${i}`, headline)}
                    className="btn-icon"
                    title="Copy headline"
                  >
                    {copied[`headline-${i}`] ? <CheckCircle size={14} color="var(--c-secondary)" /> : <Copy size={14} />}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Skills & Tips (5 cols) */}
          <section className="bento-card" style={{ gridColumn: 'span 5', padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
            {content.skills?.length > 0 && (
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 12 }}>Recommended Skills</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                  {content.skills.map((s) => (
                    <span key={s} className="badge badge-primary">{s}</span>
                  ))}
                </div>
              </div>
            )}

            {content.tips?.length > 0 && (
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 10 }}>Profile Tips</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {content.tips.map((tip, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                      <span style={{ color: 'var(--c-secondary)', fontWeight: 700 }}>✓</span>
                      <span>{tip}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* About Section (12 cols) */}
          <section className="bento-card" style={{ gridColumn: 'span 12', padding: 24 }}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 style={{ fontSize: 17, fontWeight: 700 }}>About Section</h3>
              <button
                onClick={() => copyToClipboard('about', content.about)}
                className="btn-secondary"
                style={{ padding: '7px 14px', fontSize: 12 }}
              >
                {copied.about ? <CheckCircle size={13} color="var(--c-secondary)" /> : <Copy size={13} />}
                {copied.about ? 'Copied!' : 'Copy About'}
              </button>
            </div>
            <div style={{
              padding: 16,
              background: 'rgba(9, 11, 14, 0.03)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              fontSize: 14,
              color: 'var(--c-primary)',
              lineHeight: 1.7,
              whiteSpace: 'pre-wrap',
            }}>
              {content.about}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
