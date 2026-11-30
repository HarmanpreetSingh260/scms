import React, { useEffect, useState } from 'react';
import feeService from '../../services/feeService';
import Icon from '../Common/Icon';

const formatCurrency = (amount) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR'
}).format(Number(amount));

const toDateTimeInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const AdminFeeManagement = () => {
  const [semesterFees, setSemesterFees] = useState([]);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [amounts, setAmounts] = useState({});
  const [dueDates, setDueDates] = useState({});
  const [loading, setLoading] = useState(true);
  const [busySemester, setBusySemester] = useState('');
  const [busyPayment, setBusyPayment] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadOverview = async () => {
    setError('');
    try {
      const overview = await feeService.getAdminOverview();
      setSemesterFees(overview.semesterFees);
      setPendingPayments(overview.pendingPayments);
      setAmounts(Object.fromEntries(
        overview.semesterFees.map((fee) => [fee.semester, fee.amount == null ? '' : String(fee.amount)])
      ));
      setDueDates(Object.fromEntries(
        overview.semesterFees.map((fee) => [fee.semester, toDateTimeInput(fee.dueAt)])
      ));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const saveFee = async (event, semester) => {
    event.preventDefault();
    setBusySemester(semester);
    setError('');
    setNotice('');
    try {
      const updatedFee = await feeService.updateSemesterFee(semester, amounts[semester], new Date(dueDates[semester]).toISOString());
      setSemesterFees((current) => current.map((fee) => fee.semester === semester ? updatedFee : fee));
      setNotice(`Semester ${semester} fee saved.`);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusySemester('');
    }
  };

  const reviewPayment = async (payment, status) => {
    const action = status === 'paid' ? 'confirm this payment' : 'reject this payment reference';
    if (!window.confirm(`Are you sure you want to ${action} for ${payment.student?.fullName || payment.student?.email}?`)) {
      return;
    }

    setBusyPayment(payment._id);
    setError('');
    setNotice('');
    try {
      await feeService.reviewPayment(payment._id, status);
      setPendingPayments((current) => current.filter((item) => item._id !== payment._id));
      setNotice(status === 'paid' ? 'Payment marked as paid.' : 'Payment reference rejected.');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusyPayment('');
    }
  };

  return (
    <section className="card fee-management-card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Semester fees</h2>
          <p className="card-subtitle">Set amounts and verify references submitted by students.</p>
        </div>
        <span className="badge badge-accent">{pendingPayments.length} awaiting review</span>
      </div>
      <div className="card-body fee-management-body">
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}

        {loading ? (
          <div className="loading-state"><div><div className="spinner" />Loading fee settings</div></div>
        ) : (
          <>
            <div className="fee-semester-grid">
              {semesterFees.map((fee) => (
                <form className="fee-semester-form" key={fee.semester} onSubmit={(event) => saveFee(event, fee.semester)}>
                  <label className="form-field">
                    <span className="form-label">Semester {fee.semester} fee (INR)</span>
                    <input
                      className="form-control"
                      type="number"
                      min="0.01"
                      max="99999999.99"
                      step="0.01"
                      value={amounts[fee.semester] ?? ''}
                      onChange={(event) => setAmounts((current) => ({
                        ...current,
                        [fee.semester]: event.target.value
                      }))}
                      placeholder="Not set"
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Due date and time</span>
                    <input
                      className="form-control"
                      type="datetime-local"
                      value={dueDates[fee.semester] ?? ''}
                      onChange={(event) => setDueDates((current) => ({
                        ...current,
                        [fee.semester]: event.target.value
                      }))}
                      required
                    />
                  </label>
                  <button type="submit" className="button button-secondary" disabled={busySemester === fee.semester}>
                    {busySemester === fee.semester ? 'Saving…' : 'Save fee'}
                  </button>
                </form>
              ))}
            </div>

            <div className="fee-review-section">
              <div className="fee-review-heading">
                <div>
                  <h3 className="card-title">Payment references to verify</h3>
                  <p className="card-subtitle">Confirm payments only after checking your institution&apos;s records.</p>
                </div>
                <button type="button" className="button button-secondary" onClick={loadOverview}>
                  <Icon name="clock" size={15} /> Refresh
                </button>
              </div>

              {pendingPayments.length === 0 ? (
                <div className="empty-state fee-empty-state">
                  <div><h3>No pending payments</h3><p>New student submissions will appear here.</p></div>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Student</th><th>Semester</th><th>Amount</th><th>Reference</th><th>Submitted</th><th>Review</th></tr>
                    </thead>
                    <tbody>
                      {pendingPayments.map((payment) => (
                        <tr key={payment._id}>
                          <td>
                            <strong>{payment.student?.fullName || 'Student'}</strong>
                            <br /><span className="course-code">{payment.student?.email || '—'}</span>
                          </td>
                          <td>{payment.semester}</td>
                          <td>{formatCurrency(payment.amount)}</td>
                          <td>{payment.paymentReference}</td>
                          <td>{new Date(payment.submittedAt).toLocaleDateString()}</td>
                          <td>
                            <div className="fee-review-actions">
                              <button
                                type="button"
                                className="button button-primary"
                                disabled={busyPayment === payment._id}
                                onClick={() => reviewPayment(payment, 'paid')}
                              >
                                <Icon name="check" size={14} /> Verify
                              </button>
                              <button
                                type="button"
                                className="button button-danger"
                                disabled={busyPayment === payment._id}
                                onClick={() => reviewPayment(payment, 'rejected')}
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default AdminFeeManagement;
