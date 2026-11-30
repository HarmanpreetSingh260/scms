import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import Icon from '../Common/Icon';

const Register = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    fullName: '',
    role: 'student'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { register } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      await register(
        formData.email.trim(),
        formData.password,
        formData.fullName.trim(),
        formData.role
      );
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
      <div className="auth-brand">
        <span className="brand-mark">S</span>
        <div>
          <h1 className="auth-title">Create your account</h1>
          <p className="auth-subtitle">Join your campus learning community.</p>
        </div>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <label className="form-field">
          <span className="form-label">Full name</span>
          <input
            className="form-control"
            name="fullName"
            type="text"
            autoComplete="name"
            maxLength="120"
            placeholder="Your full name"
            value={formData.fullName}
            onChange={handleChange}
            required
          />
        </label>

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
            required
          />
        </label>

        <div className="form-grid">
          <label className="form-field">
            <span className="form-label">Password</span>
            <input
              className="form-control"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength="6"
              placeholder="6+ characters"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </label>
          <label className="form-field">
            <span className="form-label">Confirm password</span>
            <input
              className="form-control"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength="6"
              placeholder="Repeat password"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
            />
          </label>
        </div>

        <label className="form-field">
          <span className="form-label">Account type</span>
          <select className="form-control" name="role" value={formData.role} onChange={handleChange}>
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
          </select>
          <span className="form-help">Administrator access is assigned by an existing administrator.</span>
        </label>

        <button type="submit" className="button button-primary" disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
          {!loading && <Icon name="arrow" size={16} />}
        </button>
      </form>

      <p className="auth-footer">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </section>
  );
};

export default Register;
