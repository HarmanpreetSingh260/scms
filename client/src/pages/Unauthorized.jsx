import React from 'react';
import { Link } from 'react-router-dom';

const Unauthorized = () => (
  <section className="status-card">
    <span className="status-code">403</span>
    <p className="eyebrow">Access restricted</p>
    <h1 className="page-title">You don’t have permission to view this page.</h1>
    <p className="page-description">If you believe this is a mistake, contact your SCMS administrator.</p>
    <Link to="/dashboard" className="button button-primary">Return to dashboard</Link>
  </section>
);

export default Unauthorized;
