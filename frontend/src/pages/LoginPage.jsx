import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Info, Lock, UserCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { isAuthenticated, isAdmin, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectState = location.state || {};
  const fromPath = typeof redirectState.from === 'string' ? redirectState.from : '';
  const bannerMessage = typeof redirectState.message === 'string' ? redirectState.message : '';
  const initialMode = redirectState.defaultMode === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState(initialMode); // 'login' | 'register'
  const [identifier, setIdentifier] = useState(redirectState.prefillEmail || '');
  const [password, setPassword] = useState('');
  const [regForm, setRegForm] = useState({
    name: '',
    phone: '',
    email: redirectState.prefillEmail || '',
    company_name: '',
    city: '',
    user_id: '',
    password: '',
  });

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    const target = fromPath || (isAdmin ? '/admin' : '/');
    return <Navigate to={target} replace />;
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      if (fromPath) {
        navigate(fromPath, { replace: true });
      } else if (user?.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(regForm);
      navigate(fromPath || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container section">
      <div className="precision-card" style={{ maxWidth: 480, margin: '20px auto', padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <div className="brand-emblem">
            <UserCheck size={20} />
          </div>
          <div>
            <span className="eyebrow">Workshop &amp; Counter Account</span>
            <h1 style={{ fontSize: '1.45rem' }}>
              {mode === 'login' ? 'Sign In' : 'Create Workshop Account'}
            </h1>
          </div>
        </div>

        {bannerMessage && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              background: 'var(--tin-soft)',
              border: '1px solid rgba(196, 116, 18, 0.35)',
              color: 'var(--ink)',
              padding: 10,
              borderRadius: 4,
              fontSize: '0.86rem',
              marginBottom: 14,
            }}
          >
            <Info size={16} style={{ color: 'var(--tin)', flexShrink: 0, marginTop: 2 }} />
            <span>{bannerMessage}</span>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 18 }}>
          <button
            type="button"
            className={`btn ${mode === 'login' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`btn ${mode === 'register' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Register
          </button>
        </div>

        {error && (
          <div
            style={{
              color: 'var(--danger)',
              background: 'var(--danger-bg)',
              padding: 10,
              borderRadius: 4,
              fontSize: '0.86rem',
              marginBottom: 14,
            }}
          >
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>User ID or Email</label>
              <input
                className="input"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter your ID or email"
              />
            </div>

            <div className="field">
              <label>Password</label>
              <input
                className="input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </div>

            <button type="submit" className="btn btn-tin btn-lg" disabled={submitting}>
              <Lock size={16} />
              <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="grid-2">
              <div className="field">
                <label>Full Name *</label>
                <input
                  className="input"
                  required
                  value={regForm.name}
                  onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                  placeholder="e.g. Rajesh Kulkarni"
                />
              </div>
              <div className="field">
                <label>Phone / WhatsApp *</label>
                <input
                  className="input"
                  required
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  placeholder="+91 98..."
                />
              </div>
            </div>

            <div className="field">
              <label>Email Address *</label>
              <input
                className="input"
                type="email"
                required
                value={regForm.email}
                onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                placeholder="buyer@workshop.in"
              />
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Workshop / Company</label>
                <input
                  className="input"
                  value={regForm.company_name}
                  onChange={(e) => setRegForm({ ...regForm, company_name: e.target.value })}
                  placeholder="Precision Turning Works"
                />
              </div>
              <div className="field">
                <label>City / Industrial Area</label>
                <input
                  className="input"
                  value={regForm.city}
                  onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                  placeholder="Bhosari MIDC, Pune"
                />
              </div>
            </div>

            <div className="field">
              <label>Preferred Login ID (Optional)</label>
              <input
                className="input"
                value={regForm.user_id}
                onChange={(e) => setRegForm({ ...regForm, user_id: e.target.value })}
                placeholder="e.g. PTW-01"
              />
            </div>

            <div className="field">
              <label>Password (min 6 chars) *</label>
              <input
                className="input"
                type="password"
                minLength={6}
                required
                value={regForm.password}
                onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                placeholder="Create a password"
              />
            </div>

            <button type="submit" className="btn btn-tin btn-lg" disabled={submitting}>
              <UserPlus size={16} />
              <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
