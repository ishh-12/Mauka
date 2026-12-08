import React, { useState } from 'react';
import { Settings, Bell, Shield, User, Key } from 'lucide-react';
import { authAPI } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('account');
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [loading, setLoading] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await authAPI.changePassword({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
      toast.success('Password changed');
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { key: 'account', label: 'Account', icon: User },
    { key: 'security', label: 'Security', icon: Key },
    { key: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="animate-fadeIn" style={{ maxWidth: 700, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 4 }}>Settings</h1>
      </div>

      <div style={{ display: 'flex', gap: 24 }}>
        {/* Sidebar */}
        <div style={{ width: 200, flexShrink: 0 }}>
          {tabs.map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => setActiveTab(key)} style={{
              display: 'flex', alignItems: 'center', gap: 10, width: '100%',
              padding: '10px 14px', background: activeTab === key ? 'rgba(108,99,255,0.12)' : 'none',
              border: 'none', borderRadius: 'var(--radius-md)', cursor: 'pointer',
              color: activeTab === key ? 'var(--color-primary-light)' : 'var(--color-text-secondary)',
              fontWeight: activeTab === key ? 600 : 400, fontSize: 14, textAlign: 'left',
              marginBottom: 4,
            }}>
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{ flex: 1 }}>
          {activeTab === 'account' && (
            <div className="glass-card" style={{ padding: 28 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Account Information</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <label className="input-label">First name</label>
                    <input className="input-field" value={user?.firstName || ''} readOnly style={{ opacity: 0.7 }} />
                  </div>
                  <div>
                    <label className="input-label">Last name</label>
                    <input className="input-field" value={user?.lastName || ''} readOnly style={{ opacity: 0.7 }} />
                  </div>
                </div>
                <div>
                  <label className="input-label">Email</label>
                  <input className="input-field" value={user?.email || ''} readOnly style={{ opacity: 0.7 }} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="glass-card" style={{ padding: 28 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Change Password</h3>
              <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label className="input-label">Current password</label>
                  <input type="password" className="input-field" value={pwForm.currentPassword} onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))} required />
                </div>
                <div>
                  <label className="input-label">New password</label>
                  <input type="password" className="input-field" value={pwForm.newPassword} onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))} required />
                </div>
                <div>
                  <label className="input-label">Confirm new password</label>
                  <input type="password" className="input-field" value={pwForm.confirm} onChange={(e) => setPwForm((f) => ({ ...f, confirm: e.target.value }))} required />
                </div>
                <button type="submit" className="btn-primary" disabled={loading} style={{ width: 'fit-content' }}>
                  {loading ? 'Updating...' : 'Change Password'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="glass-card" style={{ padding: 28 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Notification Preferences</h3>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
                Email and in-app notifications are enabled by default. Manage granular permissions in the{' '}
                <a href="/permissions" style={{ color: 'var(--color-primary)' }}>Permission Center</a>.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
