import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import notificationService from '../../services/notificationService';
import Icon from '../Common/Icon';

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const result = await notificationService.getNotifications();
        if (active) {
          setNotifications(result.notifications);
          setUnreadCount(result.unreadCount);
          setError('');
        }
      } catch (requestError) {
        if (active) setError(requestError);
      } finally {
        if (active) setLoading(false);
      }
    };

    refresh();
    const timer = window.setInterval(refresh, 60000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const markRead = async (notification) => {
    if (notification.readAt || busy) return;
    setBusy(notification._id);
    setError('');
    try {
      const updated = await notificationService.markRead(notification._id);
      setNotifications((current) => current.map((item) => item._id === updated._id ? updated : item));
      setUnreadCount((current) => Math.max(current - 1, 0));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy('');
    }
  };

  const markAllRead = async () => {
    setBusy('all');
    setError('');
    try {
      await notificationService.markAllRead();
      setNotifications((current) => current.map((item) => ({
        ...item,
        readAt: item.readAt || new Date().toISOString()
      })));
      setUnreadCount(0);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header-copy">
          <p className="eyebrow">Updates for you</p>
          <h1 className="page-title">Notifications</h1>
          <p className="page-description">Course schedules, upcoming events, assignment deadlines, and fee reminders.</p>
        </div>
        {unreadCount > 0 && (
          <button type="button" className="button button-secondary" disabled={busy !== ''} onClick={markAllRead}>
            {busy === 'all' ? 'Updating…' : 'Mark all as read'}
          </button>
        )}
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {loading ? (
        <div className="card"><div className="loading-state"><div><div className="spinner" />Loading notifications</div></div></div>
      ) : notifications.length === 0 ? (
        <div className="card empty-state">
          <div>
            <span className="empty-state-icon"><Icon name="bell" /></span>
            <h2>No notifications yet</h2>
            <p>New course events, deadlines, and fee reminders will appear here.</p>
          </div>
        </div>
      ) : (
        <section className="card notification-list" aria-label="Your notifications">
          {notifications.map((notification) => (
            <article
              className={`notification-item${notification.readAt ? '' : ' notification-unread'}`}
              key={notification._id}
            >
              <span className="notification-icon"><Icon name="bell" size={17} /></span>
              <div className="notification-copy">
                <div className="notification-title-row">
                  <h2>{notification.title}</h2>
                  {!notification.readAt && <span className="badge badge-accent">New</span>}
                </div>
                <p>{notification.message}</p>
                <time dateTime={notification.scheduledFor}>
                  {new Date(notification.scheduledFor).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </div>
              <div className="notification-actions">
                <Link to={notification.href || '/calendar'} className="button button-secondary" onClick={() => markRead(notification)}>
                  {notification.href === '/dashboard' ? 'View fees' : 'View calendar'}
                </Link>
                {!notification.readAt && (
                  <button
                    type="button"
                    className="button button-secondary notification-mark-read"
                    disabled={busy !== ''}
                    onClick={() => markRead(notification)}
                  >
                    Mark read
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
};

export default Notifications;
