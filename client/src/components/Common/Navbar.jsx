import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import Icon from './Icon';

const Navbar = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const navigation = [
    { to: '/dashboard', label: 'Overview', icon: 'grid' },
    { to: '/courses', label: user?.role === 'student' ? 'Course catalog' : 'Courses', icon: 'book' },
    { to: '/attendance', label: 'Attendance', icon: 'check' },
    { to: '/calendar', label: 'Calendar', icon: 'calendar' }
  ];

  if (user?.role === 'student') {
    navigation.push({ to: '/notifications', label: 'Notifications', icon: 'bell' });
  }

  if (user?.role === 'admin') {
    navigation.push({ to: '/admin', label: 'Administration', icon: 'users' });
  }

  const pageTitle = location.pathname.startsWith('/admin/users/')
    ? 'User details'
    : location.pathname === '/admin'
      ? 'Administration'
    : location.pathname === '/courses'
      ? 'Course workspace'
      : location.pathname === '/profile'
        ? 'My profile'
        : location.pathname === '/calendar'
          ? 'Calendar'
          : location.pathname === '/notifications'
            ? 'Notifications'
        : location.pathname === '/attendance'
          ? 'Attendance'
        : 'Overview';

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      {menuOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={closeMenu}
        />
      )}
      <aside className={`app-sidebar ${menuOpen ? 'app-sidebar-open' : ''}`} aria-label="Main navigation">
        <Link to="/dashboard" className="brand-lockup" onClick={closeMenu}>
          <span className="brand-mark">S</span>
          <span className="brand-name">
            SCMS
            <small>ACADEMIC HUB</small>
          </span>
        </Link>

        <p className="sidebar-label">Workspace</p>
        <nav className="sidebar-nav">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={closeMenu}
              className={({ isActive }) => `sidebar-link${isActive ? ' sidebar-link-active' : ''}`}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <Link to="/profile" className="sidebar-profile" onClick={closeMenu}>
            <span className="avatar avatar-sidebar">
              {user?.avatar
                ? <img src={user.avatar} alt="" />
                : user?.fullName?.trim().charAt(0).toUpperCase() || <Icon name="user" />}
            </span>
            <span className="sidebar-profile-copy">
              <strong>{user?.fullName || 'Your account'}</strong>
              <small>{user?.role || 'Member'}</small>
            </span>
            <Icon name="arrow" size={16} />
          </Link>
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            <Icon name="logout" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <header className="app-topbar">
        <div className="topbar-title">
          <button
            type="button"
            className="icon-button mobile-menu-button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((isOpen) => !isOpen)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} />
          </button>
          <div>
            <span className="topbar-context">Student Course Management System</span>
            <h1>{pageTitle}</h1>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="icon-button theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            <Icon name={theme === 'light' ? 'moon' : 'sun'} />
          </button>
          <Link to="/profile" className="topbar-account" aria-label="Open profile">
            <span className="avatar avatar-topbar">
              {user?.avatar
                ? <img src={user.avatar} alt="" />
                : user?.fullName?.trim().charAt(0).toUpperCase() || <Icon name="user" />
              }
            </span>
            <span className="topbar-account-name">{user?.fullName || 'Profile'}</span>
          </Link>
          <button type="button" className="topbar-signout" onClick={handleLogout}>
            <Icon name="logout" />
            <span>Sign out</span>
          </button>
        </div>
      </header>
    </>
  );
};

export default Navbar;
