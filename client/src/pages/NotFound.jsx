import React from 'react';
import { Link } from 'react-router-dom';

const NotFound = () => (
  <section className="status-card">
    <span className="status-code">404</span>
    <p className="eyebrow">Page not found</p>
    <h1 className="page-title">This page isn’t in your workspace.</h1>
    <p className="page-description">The address may be outdated, or the page may have moved.</p>
    <Link to="/dashboard" className="button button-primary">Return to dashboard</Link>
  </section>
);

export default NotFound;
