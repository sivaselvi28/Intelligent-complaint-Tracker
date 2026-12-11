const { getDB, nextId } = require('../db/database');

function createNotification(io, userId, complaintId, message, type = 'info') {
  const db = getDB();
  const now = new Date().toISOString();
  const id = nextId('notifications');

  db.get('notifications').push({
    id,
    user_id: userId,
    complaint_id: complaintId,
    message,
    type,
    is_read: false,
    created_at: now,
  }).write();

  if (io) {
    io.to(`user_${userId}`).emit('notification', {
      id,
      complaint_id: complaintId,
      message,
      type,
      is_read: false,
      created_at: now,
    });
  }

  return id;
}

function notifyManagement(io, complaintId, message) {
  const db = getDB();
  const managers = db.get('users').filter(u => ['admin', 'staff'].includes(u.role)).value();

  for (const manager of managers) {
    createNotification(io, manager.id, complaintId, message, 'new_complaint');
  }
}

module.exports = { createNotification, notifyManagement };
