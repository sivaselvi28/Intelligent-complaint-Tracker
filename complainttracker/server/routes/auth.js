const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { getDB, nextId } = require('../db/database');
const { authenticateToken, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Invalid email format' });
  }

  const db = getDB();
  const existing = db.get('users').find({ email: email.toLowerCase() }).value();
  if (existing) {
    return res.status(409).json({ error: 'Email already registered' });
  }

  const id = nextId('users');
  const now = new Date().toISOString();
  const newUser = {
    id,
    uuid: uuidv4(),
    name: name.trim(),
    email: email.toLowerCase(),
    password: bcrypt.hashSync(password, 10),
    role: 'user',
    created_at: now,
    updated_at: now,
  };

  db.get('users').push(newUser).write();

  const token = jwt.sign({ userId: id }, JWT_SECRET, { expiresIn: '7d' });

  res.status(201).json({
    message: 'Registration successful',
    token,
    user: { id, uuid: newUser.uuid, name: newUser.name, email: newUser.email, role: 'user' },
  });
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const db = getDB();
  const user = db.get('users').find({ email: email.toLowerCase() }).value();

  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

  res.json({
    message: 'Login successful',
    token,
    user: { id: user.id, uuid: user.uuid, name: user.name, email: user.email, role: user.role },
  });
});

// GET /api/auth/me
router.get('/me', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// PUT /api/auth/change-password
router.put('/change-password', authenticateToken, (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current and new passwords are required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }

  const db = getDB();
  const user = db.get('users').find({ id: req.user.id }).value();

  if (!bcrypt.compareSync(currentPassword, user.password)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }

  db.get('users').find({ id: req.user.id }).assign({
    password: bcrypt.hashSync(newPassword, 10),
    updated_at: new Date().toISOString(),
  }).write();

  res.json({ message: 'Password changed successfully' });
});

module.exports = router;
