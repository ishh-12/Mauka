import React from 'react';

export default function LoadingScreen({ message = 'Loading...' }) {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--color-bg)',
      gap: '24px',
    }}>
      {/* Animated logo mark */}
      <div style={{ position: 'relative', width: 56, height: 56 }}>
        <div style={{
          width: '100%', height: '100%',
          borderRadius: '16px',
          background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 24,
        }}>
          🚀
        </div>
        <div style={{
          position: 'absolute', inset: -4,
          borderRadius: 20,
          border: '2px solid var(--color-primary)',
          opacity: 0.4,
          animation: 'spin 2s linear infinite',
          borderTopColor: 'transparent',
        }} />
      </div>

      <div style={{ textAlign: 'center' }}>
        <div style={{
          fontSize: 'var(--text-xl)', fontWeight: 700,
          background: 'linear-gradient(135deg, var(--color-text-primary), var(--color-primary-light))',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          marginBottom: 8,
        }}>
          Career Copilot
        </div>
        <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{message}</div>
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
