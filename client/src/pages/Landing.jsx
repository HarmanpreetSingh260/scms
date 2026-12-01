import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Icon from '../components/Common/Icon';

const roles = [
  {
    role: 'student',
    title: 'For students',
    description: 'Explore courses, manage enrollments, and keep track of attendance.',
    icon: 'book'
  },
  {
    role: 'teacher',
    title: 'For teachers',
    description: 'Manage your courses, review rosters, and take class attendance.',
    icon: 'users'
  },
  {
    role: 'admin',
    title: 'For administrators',
    description: 'Oversee accounts, permissions, system activity, and reports.',
    icon: 'chart'
  }
];

const features = [
  {
    title: 'Course management',
    description: 'Keep course details, capacity, and student enrollments organized in one workspace.',
    image: '/feature-courses.jpg',
    alt: 'University student desk with laptop, textbook, and study notes in a sunlit library'
  },
  {
    title: 'Simple class attendance',
    description: 'Teachers open a password-protected session. Enrolled students check in from their own account.',
    image: '/feature-attendance.jpg',
    alt: 'Professor leading an interactive university seminar with engaged students'
  },
  {
    title: 'One campus workspace',
    description: 'Role-based dashboards, account controls, profile settings, and reports in a responsive interface.',
    image: '/feature-campus.jpg',
    alt: 'Students walking across a sunlit university campus courtyard'
  }
];

const Landing = () => {
  const { isAuthenticated, user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="landing-page">
      <header className="landing-header">
        <Link to="/" className="brand-lockup landing-brand">
          <span className="brand-mark">S</span>
          <span className="brand-name">SCMS<small>ACADEMIC HUB</small></span>
        </Link>
        <nav className="landing-nav" aria-label="Landing page navigation">
          <a href="#features">Features</a>
          <a href="#portals">Portals</a>
          <button
            type="button"
            className="icon-button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            <Icon name={theme === 'light' ? 'moon' : 'sun'} />
          </button>
          {isAuthenticated ? (
            <Link to="/dashboard" className="button button-primary landing-nav-cta">
              Go to workspace <Icon name="arrow" size={16} />
            </Link>
          ) : (
            <Link to="/login" className="button button-primary landing-nav-cta">
              Sign in <Icon name="arrow" size={16} />
            </Link>
          )}
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="landing-kicker"><span className="landing-kicker-dot" /> A better organized campus</span>
            <h1>Learning, teaching, and campus life — <span>in sync.</span></h1>
            <p className="landing-hero-description">
              SCMS brings courses, student enrollments, class attendance, and academic administration together in one calm, clear workspace.
            </p>
            <div className="landing-hero-actions">
              <a className="button button-primary" href="#portals">Choose your portal <Icon name="arrow" size={16} /></a>
              <a className="landing-text-link" href="#features">Explore the features <span aria-hidden="true">↓</span></a>
            </div>
            <div className="landing-proof-points">
              <span><Icon name="check" size={16} /> Role-based workspace</span>
              <span><Icon name="check" size={16} /> Mobile-friendly</span>
            </div>
          </div>
          <div className="landing-hero-visual">
            <img src="/hero-campus.jpg" alt="University students collaborating with laptops in a modern sunlit library" />
            <div className="landing-floating-card">
              <span className="landing-floating-icon"><Icon name="check" /></span>
              <span><strong>Attendance made simple</strong><small>Check in securely, right from class</small></span>
            </div>
            <div className="landing-visual-caption"><span className="landing-caption-dot" /> A connected academic community</div>
          </div>
        </section>

        <section className="landing-feature-strip" aria-label="Platform highlights">
          <div><span className="landing-strip-icon"><Icon name="book" /></span><span><strong>Courses & enrollments</strong><small>Find, manage, and follow classes</small></span></div>
          <div><span className="landing-strip-icon"><Icon name="check" /></span><span><strong>Class attendance</strong><small>Fast password-based check-in</small></span></div>
          <div><span className="landing-strip-icon"><Icon name="users" /></span><span><strong>One space for every role</strong><small>Student, teacher, and admin portals</small></span></div>
        </section>

        <section id="features" className="landing-section">
          <div className="landing-section-heading">
            <p className="eyebrow">Built for campus life</p>
            <h2>Everything in its <span>right place.</span></h2>
            <p>Less time navigating systems. More time focused on learning and teaching.</p>
          </div>
          <div className="landing-feature-grid">
            {features.map((feature) => (
              <article className="landing-feature-card" key={feature.title}>
                <div className="landing-feature-image">
                  <img src={feature.image} alt={feature.alt} loading="lazy" />
                </div>
                <div className="landing-feature-copy">
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="portals" className="landing-portals">
          <div className="landing-section-heading">
            <p className="eyebrow">Welcome to your space</p>
            <h2>Choose how you <span>want to sign in.</span></h2>
            <p>Use a demo account to explore, or sign in with an account you already created.</p>
          </div>
          <div className="landing-role-grid">
            {roles.map((item) => (
              <article className="landing-role-card" key={item.role}>
                <span className="landing-role-icon"><Icon name={item.icon} size={22} /></span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <Link to={`/login?role=${item.role}`} className="landing-role-link">
                  Enter {item.role} portal <Icon name="arrow" size={16} />
                </Link>
              </article>
            ))}
          </div>
          <p className="landing-demo-note">
            On the sign-in page, choose <strong>Demo account</strong> to explore with prefilled credentials, or <strong>Existing account</strong> to use your own.
          </p>
        </section>

        <section className="landing-cta">
          <div>
            <p className="eyebrow">Start in your own space</p>
            <h2>Ready to get <span>organized?</span></h2>
            <p>{isAuthenticated ? `Continue to your ${user?.role || ''} workspace.` : 'Choose your role and step into a more connected campus.'}</p>
          </div>
          {isAuthenticated ? (
            <Link to="/dashboard" className="button button-primary">Open workspace <Icon name="arrow" size={16} /></Link>
          ) : (
            <Link to="/login" className="button button-primary">Sign in to SCMS <Icon name="arrow" size={16} /></Link>
          )}
        </section>
      </main>

      <footer className="landing-footer">
        <Link to="/" className="brand-lockup landing-brand">
          <span className="brand-mark">S</span><span className="brand-name">SCMS<small>ACADEMIC HUB</small></span>
        </Link>
        <p>Supporting a more connected learning community.</p>
      </footer>
    </div>
  );
};

export default Landing;
