const express = require('express');
const { getDB, nextId } = require('../db/database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/users
router.get('/', authenticateToken, requireRole('admin', 'staff'), (req, res) => {
  const db = getDB();
  const users = db.get('users').value().map(u => ({
    id: u.id, uuid: u.uuid, name: u.name, email: u.email, role: u.role, created_at: u.created_at,
  }));
  res.json({ users });
});

// GET /api/users/staff
router.get('/staff', authenticateToken, requireRole('admin'), (req, res) => {
  const db = getDB();
  const staff = db.get('users')
    .filter(u => ['admin', 'staff'].includes(u.role))
    .value()
    .map(u => ({ id: u.id, uuid: u.uuid, name: u.name, email: u.email, role: u.role }));
  res.json({ staff });
});

// GET /api/users/notifications
router.get('/notifications', authenticateToken, (req, res) => {
  const db = getDB();
  const notifications = db.get('notifications')
    .filter({ user_id: req.user.id })
    .value()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 50);
  res.json({ notifications });
});

// PATCH /api/users/notifications/read-all
router.patch('/notifications/read-all', authenticateToken, (req, res) => {
  const db = getDB();
  db.get('notifications')
    .filter({ user_id: req.user.id })
    .each(n => { n.is_read = true; })
    .write();
  res.json({ message: 'All notifications marked as read' });
});

// PATCH /api/users/notifications/:id/read
router.patch('/notifications/:id/read', authenticateToken, (req, res) => {
  const db = getDB();
  const notification = db.get('notifications').find({
    id: parseInt(req.params.id),
    user_id: req.user.id,
  }).value();

  if (!notification) {
    return res.status(404).json({ error: 'Notification not found' });
  }

  db.get('notifications').find({ id: parseInt(req.params.id) }).assign({ is_read: true }).write();
  res.json({ message: 'Notification marked as read' });
});

module.exports = router;
