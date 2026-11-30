import React, { useState } from 'react';
import feeService from '../../services/feeService';
import Icon from '../Common/Icon';

const formatCurrency = (amount) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR'
}).format(Number(amount));

const StudentFeeDialog = ({ fee, semester, onClose, onSubmitted }) => {
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const payment = fee?.payment;
  const isPaid = payment?.status === 'paid';
  const isPending = payment?.status === 'pending';
  const isRejected = payment?.status === 'rejected';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const submittedPayment = await feeService.submitPayment(semester, paymentReference.trim());
      onSubmitted(submittedPayment);
      setPaymentReference('');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !submitting) onClose();
    }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="student-fee-title">
        <div className="modal-header">
          <div>
            <h2 id="student-fee-title">Semester {semester} fees</h2>
            <p>Payment references are checked by an administrator.</p>
          </div>
          <button type="button" className="icon-button modal-close" aria-label="Close dialog" disabled={submitting} onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        <div className="modal-content fee-dialog-content">
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        {fee == null ? (
          <div className="empty-state fee-empty-state">
            <div>
              <h3>Fee information unavailable</h3>
              <p>Refresh your dashboard or contact an administrator if this continues.</p>
            </div>
          </div>
        ) : fee.amount == null ? (
            <div className="empty-state fee-empty-state">
              <div>
                <h3>Fee not set yet</h3>
                <p>An administrator needs to configure the fee for this semester.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="fee-amount-panel">
                <span className="form-label">Semester fee</span>
                <strong>{formatCurrency(payment?.amount ?? fee.amount)}</strong>
              </div>
              {fee.dueAt && (
                <p className="form-help">
                  Due {new Date(fee.dueAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
              )}

              {isPaid && (
                <div className="alert alert-success" role="status">
                  Payment verified. Reference: {payment.paymentReference}
                  {payment.reviewedAt && ` · Verified ${new Date(payment.reviewedAt).toLocaleDateString()}`}
                </div>
              )}
              {isPending && (
                <div className="alert alert-info" role="status">
                  Reference {payment.paymentReference} is awaiting admin verification.
                </div>
              )}
              {isRejected && (
                <div className="alert alert-error" role="status">
                  The previous reference was not verified. Submit a new reference after completing the payment.
                </div>
              )}

              {!isPaid && !isPending && (
                <form className="fee-payment-form" onSubmit={handleSubmit}>
                  <p className="form-help">
                    Pay using your institution&apos;s approved method outside this app, then enter the transaction
                    reference below. This form records your submission; it does not collect money.
                  </p>
                  <label className="form-field">
                    <span className="form-label">Payment reference</span>
                    <input
                      className="form-control"
                      value={paymentReference}
                      onChange={(event) => setPaymentReference(event.target.value)}
                      maxLength="100"
                      autoComplete="off"
                      placeholder="Transaction / receipt reference"
                      required
                    />
                  </label>
                  <button type="submit" className="button button-primary" disabled={submitting || !paymentReference.trim()}>
                    {submitting ? 'Submitting…' : 'Submit payment reference'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default StudentFeeDialog;
