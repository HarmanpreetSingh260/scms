const { getSupabase } = require('../config/database');

const NOTIFICATION_SELECT = 'id,notification_type,title,message,href,scheduled_for,read_at,created_at';

const mapNotification = (notification) => ({
  _id: notification.id,
  type: notification.notification_type,
  title: notification.title,
  message: notification.message,
  href: notification.href,
  scheduledFor: notification.scheduled_for,
  readAt: notification.read_at,
  createdAt: notification.created_at
});

exports.getNotifications = async (req, res) => {
  try {
    const supabase = getSupabase();
    const now = new Date().toISOString();
    const [notificationsResult, unreadResult] = await Promise.all([
      supabase.from('notifications').select(NOTIFICATION_SELECT)
        .eq('user_id', req.user._id)
        .eq('is_cancelled', false)
        .lte('scheduled_for', now)
        .order('scheduled_for', { ascending: false })
        .limit(100),
      supabase.from('notifications').select('id', { count: 'exact', head: true })
        .eq('user_id', req.user._id)
        .eq('is_cancelled', false)
        .is('read_at', null)
        .lte('scheduled_for', now)
    ]);

    if (notificationsResult.error) throw notificationsResult.error;
    if (unreadResult.error) throw unreadResult.error;

    res.status(200).json({
      success: true,
      notifications: notificationsResult.data.map(mapNotification),
      unreadCount: unreadResult.count || 0
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const { data: notification, error } = await getSupabase()
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('user_id', req.user._id)
      .is('read_at', null)
      .select(NOTIFICATION_SELECT)
      .maybeSingle();

    if (error) throw error;
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Unread notification not found'
      });
    }

    res.status(200).json({ success: true, notification: mapNotification(notification) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.markAllNotificationsRead = async (req, res) => {
  try {
    const { error } = await getSupabase()
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', req.user._id)
      .eq('is_cancelled', false)
      .is('read_at', null)
      .lte('scheduled_for', new Date().toISOString());

    if (error) throw error;
    res.status(200).json({ success: true, message: 'Notifications marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
