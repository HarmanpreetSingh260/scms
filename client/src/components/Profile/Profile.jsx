import React, { useEffect, useState } from 'react';
import authService from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import Icon from '../Common/Icon';

const Profile = () => {
  const { user, updateProfile } = useAuth();
  const [values, setValues] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
    dateOfBirth: user?.dateOfBirth || '',
    collegeName: user?.collegeName || '',
    urn: user?.urn || ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    authService.getProfile()
      .then((profile) => {
        if (active) {
          setValues({
            fullName: profile.fullName || '',
            phone: profile.phone || '',
            bio: profile.bio || '',
            dateOfBirth: profile.dateOfBirth || '',
            collegeName: profile.collegeName || '',
            urn: profile.urn || ''
          });
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setError('');
    setNotice('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const fullName = values.fullName.trim();
    const phone = values.phone.trim();
    const bio = values.bio.trim();
    const collegeName = values.collegeName.trim();
    const urn = values.urn.trim();

    if (!fullName) {
      setError('Enter your full name.');
      return;
    }
    if (fullName.length > 120 || phone.length > 32 || bio.length > 500
      || collegeName.length > 200 || urn.length > 80) {
      setError('One or more profile fields exceed the allowed length.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      await updateProfile({
        fullName,
        phone,
        bio,
        dateOfBirth: values.dateOfBirth,
        ...(user?.role === 'student' ? { collegeName, urn } : {})
      });
      setNotice('Your profile has been updated.');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSaving(false);
    }
  };

  const initials = values.fullName.trim().charAt(0).toUpperCase() || <Icon name="user" size={30} />;

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header-copy">
          <p className="eyebrow">Account settings</p>
          <h1 className="page-title">Your profile</h1>
          <p className="page-description">Keep your contact information and personal details current.</p>
        </div>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      {loading ? (
        <div className="card"><div className="loading-state"><div><div className="spinner" />Loading profile</div></div></div>
      ) : (
        <div className="profile-layout">
          <section className="card profile-summary">
            <span className="avatar avatar-profile">
              {initials}
            </span>
            <div>
              <h2>{values.fullName || 'Your name'}</h2>
              <p>{user?.role}</p>
            </div>
            <span className="badge badge-success">Account active</span>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Personal information</h2>
                <p className="card-subtitle">{user?.email}</p>
              </div>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-content">
                <div className="form-grid">
                  <label className="form-field form-field-full">
                    <span className="form-label">Full name *</span>
                    <input className="form-control" name="fullName" value={values.fullName} onChange={handleChange} maxLength="120" required autoComplete="name" />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Email</span>
                    <input className="form-control" value={user?.email || ''} disabled />
                    <span className="form-help">Email changes are not available in the current account API.</span>
                  </label>
                  <label className="form-field">
                    <span className="form-label">Phone</span>
                    <input className="form-control" name="phone" type="tel" value={values.phone} onChange={handleChange} maxLength="32" autoComplete="tel" />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Date of birth</span>
                    <input className="form-control" name="dateOfBirth" type="date" value={values.dateOfBirth} onChange={handleChange} max={new Date().toISOString().slice(0, 10)} />
                    <span className="form-help">Optional</span>
                  </label>
                  {user?.role === 'student' && (
                    <>
                      <label className="form-field form-field-full">
                        <span className="form-label">College / university name</span>
                        <input className="form-control" name="collegeName" value={values.collegeName} onChange={handleChange} maxLength="200" />
                      </label>
                      <label className="form-field">
                        <span className="form-label">URN</span>
                        <input className="form-control" name="urn" value={values.urn} onChange={handleChange} maxLength="80" />
                      </label>
                    </>
                  )}
                  <label className="form-field form-field-full">
                    <span className="form-label">About you</span>
                    <textarea className="form-control" name="bio" value={values.bio} onChange={handleChange} maxLength="500" rows="4" placeholder="Share a little about yourself" />
                    <span className="form-help">{values.bio.length}/500 characters</span>
                  </label>
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="button button-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save profile'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default Profile;
