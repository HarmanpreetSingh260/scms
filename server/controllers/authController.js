const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getSupabase } = require('../config/database');
const { publicUser } = require('../utils/records');
const { DEMO_ACCOUNTS, DEMO_STUDENTS, areDemoAccountsEnabled } = require('../utils/demoAccounts');
const EMAIL_PATTERN = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;

const profileUser = (user) => ({
  ...publicUser(user),
  dateOfBirth: user.date_of_birth || '',
  ...(user.role === 'student' ? {
    collegeName: user.college_name || '',
    urn: user.urn || ''
  } : {})
});

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE
  });
};

const ensureDemoAccount = async ({ email, password, fullName, role }) => {
  const supabase = getSupabase();
  let { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', email)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!user) {
    const passwordHash = await bcrypt.hash(password, 10);
    const result = await supabase
      .from('users')
      .insert({
        email,
        password_hash: passwordHash,
        full_name: fullName,
        role
      })
      .select('*')
      .single();

    user = result.data;
    error = result.error;

    if (error && error.code === '23505') {
      const existing = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .maybeSingle();
      user = existing.data;
      error = existing.error;
    }

    if (error) {
      throw error;
    }
  }

  if (!user) {
    throw new Error('Unable to create the demo account');
  }

  if (user.role !== role) {
    return null;
  }

  if (!(await bcrypt.compare(password, user.password_hash))) {
    const passwordHash = await bcrypt.hash(password, 10);
    const result = await supabase
      .from('users')
      .update({ password_hash: passwordHash, full_name: fullName })
      .eq('id', user.id)
      .select('*')
      .single();

    if (result.error) {
      throw result.error;
    }
    user = result.data;
  }

  return user;
};

exports.register = async (req, res) => {
  try {
    const { email, password, fullName, role = 'student' } = req.body;

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof fullName !== 'string' ||
      !email ||
      !password ||
      !fullName
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email, password and name'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long'
      });
    }

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email'
      });
    }

    if (!['student', 'teacher', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { data: user, error } = await getSupabase()
      .from('users')
      .insert({
        email: email.toLowerCase(),
        password_hash: passwordHash,
        full_name: fullName,
        role
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({
          success: false,
          message: 'Email already registered'
        });
      }
      if (error.code === '23514') {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }
      throw error;
    }

    const token = generateToken(user.id);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: publicUser(user)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password, role: requestedRole } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    if (requestedRole !== undefined && !['student', 'teacher', 'admin'].includes(requestedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid account role'
      });
    }

    const normalizedEmail = email.toLowerCase();
    const demoAccount = DEMO_ACCOUNTS.find((account) => account.email === normalizedEmail);

    if (demoAccount && !areDemoAccountsEnabled()) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    if (demoAccount && requestedRole && requestedRole !== demoAccount.role) {
      return res.status(403).json({
        success: false,
        message: `Choose the ${demoAccount.role} portal for this demo account`
      });
    }

    let user;
    if (demoAccount && demoAccount.password === password) {
      const accountsToEnsure = demoAccount.role === 'student'
        ? DEMO_STUDENTS
        : [demoAccount];
      const demoUsers = await Promise.all(accountsToEnsure.map(ensureDemoAccount));
      if (demoUsers.includes(null)) {
        return res.status(409).json({
          success: false,
          message: 'A demo account email is already assigned to a different role'
        });
      }
      user = demoUsers.find((demoUser) => demoUser.email === normalizedEmail);
    }

    if (!user) {
      const { data: existingUser, error } = await getSupabase()
        .from('users')
        .select('*')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (error) {
        throw error;
      }

      user = existingUser;
    }

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    if (requestedRole && user.role !== requestedRole) {
      return res.status(403).json({
        success: false,
        message: `This account is registered as ${user.role}`
      });
    }

    const token = generateToken(user.id);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: publicUser(user)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: user, error } = await supabase
      .from('users')
      .select('id,email,full_name,role,phone,avatar,bio,created_at,date_of_birth,college_name,urn')
      .eq('id', req.user._id)
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    let semester = null;
    if (user.role === 'student') {
      const { data: profile, error: profileError } = await supabase
        .from('student_profiles')
        .select('semester')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      semester = profile?.semester ?? null;
    }

    res.status(200).json({
      success: true,
      user: { ...profileUser(user), ...(user.role === 'student' ? { semester } : {}) }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { fullName, phone, bio, dateOfBirth, collegeName, urn } = req.body || {};
    const updates = {};

    if (fullName !== undefined) {
      if (typeof fullName !== 'string' || !fullName.trim() || fullName.trim().length > 120) {
        return res.status(400).json({ success: false, message: 'Enter a name of at most 120 characters' });
      }
      updates.full_name = fullName.trim();
    }

    for (const [field, column, label, maxLength] of [
      [phone, 'phone', 'Phone', 32],
      [bio, 'bio', 'Biography', 500]
    ]) {
      if (field === undefined) continue;
      if (field !== null && typeof field !== 'string') {
        return res.status(400).json({ success: false, message: `${label} must be text` });
      }
      const value = typeof field === 'string' ? field.trim() : '';
      if (value.length > maxLength) {
        return res.status(400).json({ success: false, message: `${label} must be at most ${maxLength} characters` });
      }
      updates[column] = value || null;
    }

    if (dateOfBirth !== undefined) {
      if (dateOfBirth !== null && typeof dateOfBirth !== 'string') {
        return res.status(400).json({ success: false, message: 'Date of birth must be a valid date' });
      }
      const value = typeof dateOfBirth === 'string' ? dateOfBirth.trim() : '';
      if (value) {
        const parsedDate = new Date(`${value}T00:00:00.000Z`);
        const today = new Date().toISOString().slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)
          || Number.isNaN(parsedDate.getTime())
          || parsedDate.toISOString().slice(0, 10) !== value
          || value > today) {
          return res.status(400).json({ success: false, message: 'Date of birth must be a valid date in the past' });
        }
      }
      updates.date_of_birth = value || null;
    }

    if ((collegeName !== undefined || urn !== undefined) && req.user.role !== 'student') {
      return res.status(400).json({ success: false, message: 'College and URN details are only available for students' });
    }

    for (const [field, column, label, maxLength] of [
      [collegeName, 'college_name', 'College or university name', 200],
      [urn, 'urn', 'URN', 80]
    ]) {
      if (field === undefined) continue;
      if (field !== null && typeof field !== 'string') {
        return res.status(400).json({ success: false, message: `${label} must be text` });
      }
      const value = typeof field === 'string' ? field.trim() : '';
      if (value.length > maxLength) {
        return res.status(400).json({ success: false, message: `${label} must be at most ${maxLength} characters` });
      }
      updates[column] = value || null;
    }

    let query = getSupabase()
      .from('users')
      .select('id,email,full_name,role,phone,avatar,bio,created_at,date_of_birth,college_name,urn')
      .eq('id', req.user._id)
      .eq('role', req.user.role);

    if (Object.keys(updates).length) {
      query = getSupabase()
        .from('users')
        .update(updates)
        .eq('id', req.user._id)
        .eq('role', req.user.role)
        .select('id,email,full_name,role,phone,avatar,bio,created_at,date_of_birth,college_name,urn');
    }

    const { data: user, error } = await query.maybeSingle();

    if (error) {
      throw error;
    }
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: profileUser(user)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.logout = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logout successful'
  });
};
