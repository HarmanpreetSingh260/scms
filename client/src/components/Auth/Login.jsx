import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import Icon from '../Common/Icon';

const DEMO_CREDENTIALS = {
  student: { email: 'demo.student@scms-demo.com', password: 'DemoStudent123!' },
  teacher: { email: 'demo.teacher@scms-demo.com', password: 'DemoTeacher123!' },
  admin: { email: 'demo.admin@scms-demo.com', password: 'DemoAdmin123!' }
};

const ROLE_LABELS = {
  student: 'Student',
  teacher: 'Teacher',
  admin: 'Admin'
};

const validRole = (role) => Object.prototype.hasOwnProperty.call(ROLE_LABELS, role);
const demoAccountsEnabled =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_ACCOUNTS === 'true';

const Login = () => {
  const [searchParams] = useSearchParams();
  const requestedRole = searchParams.get('role');
  const [role, setRole] = useState(validRole(requestedRole) ? requestedRole : 'student');
  const [mode, setMode] = useState(demoAccountsEnabled ? 'demo' : 'existing');
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const usingDemo = demoAccountsEnabled && mode === 'demo';

  useEffect(() => {
    setFormData(usingDemo ? DEMO_CREDENTIALS[role] : { email: '', password: '' });
    setPasswordVisible(false);
    setError('');
  }, [role, usingDemo]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(formData.email.trim(), formData.password, role);
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-card">
      <button
        type="button"
        className="icon-button auth-theme-toggle"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      >
        <Icon name={theme === 'light' ? 'moon' : 'sun'} />
      </button>
      <Link to="/" className="auth-brand">
        <span className="brand-mark">S</span>
        <div>
          <h1 className="auth-title">Welcome to SCMS</h1>
          <p className="auth-subtitle">Your academic workspace, in one place.</p>
        </div>
      </Link>

      <div className="auth-role-picker" aria-label="Choose a portal">
        {Object.entries(ROLE_LABELS).map(([value, label]) => (
          <button
            type="button"
            key={value}
            className={`auth-role-option${role === value ? ' auth-role-option-active' : ''}`}
            aria-pressed={role === value}
            onClick={() => setRole(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="auth-mode-tabs" role="tablist" aria-label="Account type">
        {demoAccountsEnabled && (
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'demo'}
            className={mode === 'demo' ? 'auth-mode-tab auth-mode-tab-active' : 'auth-mode-tab'}
            onClick={() => setMode('demo')}
          >
            Demo account
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'existing'}
          className={mode === 'existing' ? 'auth-mode-tab auth-mode-tab-active' : 'auth-mode-tab'}
          onClick={() => setMode('existing')}
        >
          Existing account
        </button>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {usingDemo && (
          <div className="demo-notice" role="status">
            You are using the {ROLE_LABELS[role].toLowerCase()} demo account. Credentials are filled in for you.
          </div>
        )}

        <label className="form-field">
          <span className="form-label">Email address</span>
          <input
            className="form-control"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@university.edu"
            value={formData.email}
            onChange={handleChange}
            readOnly={usingDemo}
            required
          />
        </label>

        <label className="form-field">
          <span className="form-label">Password</span>
          <div className="password-input-wrap">
            <input
              className="form-control"
              name="password"
              type={passwordVisible ? 'text' : 'password'}
              autoComplete={usingDemo ? 'off' : 'current-password'}
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              readOnly={usingDemo}
              required
            />
            <button
              type="button"
              className="password-visibility-toggle"
              aria-label={passwordVisible ? 'Hide password' : 'Show password'}
              aria-pressed={passwordVisible}
              onClick={() => setPasswordVisible((visible) => !visible)}
            >
              <Icon name={passwordVisible ? 'eyeOff' : 'eye'} size={17} />
            </button>
          </div>
        </label>

        <button type="submit" className="button button-primary" disabled={loading}>
          {loading ? 'Signing in…' : usingDemo ? `Continue as ${ROLE_LABELS[role]}` : 'Sign in'}
          {!loading && <Icon name="arrow" size={16} />}
        </button>
      </form>

      <p className="auth-footer">
        New to SCMS? <Link to="/register">Create an account</Link>
      </p>
      <p className="auth-footer"><Link to="/">Back to homepage</Link></p>
    </section>
  );
};

export default Login;
