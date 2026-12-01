const jwt = require('jsonwebtoken');
const { getSupabase } = require('../config/database');
const { publicUser } = require('../utils/records');
const { isDemoAccountEmail, areDemoAccountsEnabled } = require('../utils/demoAccounts');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Token is not valid' });
  }

  const { data: user, error } = await getSupabase()
    .from('users')
    .select('id,email,full_name,role,phone,avatar,bio,created_at')
    .eq('id', decoded.id)
    .maybeSingle();

  if (error) {
    return res.status(500).json({ success: false, message: error.message });
  }

  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  if (!areDemoAccountsEnabled() && isDemoAccountEmail(user.email)) {
    return res.status(401).json({ success: false, message: 'Token is not valid' });
  }

  req.user = publicUser(user);
  next();
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'User role is not authorized to access this route'
      });
    }
    next();
  };
};

module.exports = { protect, authorize };
