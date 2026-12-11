const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDB, nextId } = require('../db/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { detectPriority } = require('../utils/priorityDetector');
const { createNotification, notifyManagement } = require('../utils/notifications');

const router = express.Router();

// Generate complaint ID like CMP-2024-00001
function generateComplaintId() {
  const db = getDB();
  const year = new Date().getFullYear();
  const count = db.get('complaints').value().length + 1;
  return `CMP-${year}-${String(count).padStart(5, '0')}`;
}

// Get full complaint with related data
function getComplaintById(complaintId) {
  const db = getDB();
  const complaint = db.get('complaints').find({ complaint_id: complaintId }).value();
  if (!complaint) return null;

  const users = db.get('users').value();
  const userMap = {};
  users.forEach(u => { userMap[u.id] = u; });

  const owner = userMap[complaint.user_id] || {};
  const assignee = complaint.assigned_to ? userMap[complaint.assigned_to] : null;

  const attachments = db.get('attachments').filter({ complaint_id: complaintId }).value();
  const logs = db.get('complaint_logs')
    .filter({ complaint_id: complaintId })
    .value()
    .map(log => {
      const actor = userMap[log.user_id] || {};
      return { ...log, actor_name: actor.name || 'Unknown', actor_role: actor.role || 'user' };
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  return {
    ...complaint,
    user_name: owner.name || 'Unknown',
    user_email: owner.email || '',
    assigned_name: assignee ? assignee.name : null,
    assigned_email: assignee ? assignee.email : null,
    attachments,
    logs,
  };
}

// POST /api/complaints — Submit a new complaint
router.post('/', authenticateToken, upload.array('attachments', 5), (req, res) => {
  const { title, description, category, priority, raised_by_admin } = req.body;

  if (!title || !description || !category) {
    return res.status(400).json({ error: 'Title, description, and category are required' });
  }

  const validCategories = ['Technical', 'Service', 'Billing', 'Other'];
  const validPriorities = ['Low', 'Medium', 'High', 'Critical'];

  if (!validCategories.includes(category)) {
    return res.status(400).json({ error: 'Invalid category' });
  }

  // Auto-prioritization
  const detected = detectPriority(title, description);
  let finalPriority = detected.auto ? detected.priority : priority;
  if (!finalPriority || !validPriorities.includes(finalPriority)) finalPriority = 'Medium';

  // Only admin/staff can set raised_by_admin flag
  const isRaisedByAdmin = raised_by_admin === 'true' && ['admin', 'staff'].includes(req.user.role);

  const db = getDB();
  const complaintId = generateComplaintId();
  const now = new Date().toISOString();
  const id = nextId('complaints');

  const newComplaint = {
    id,
    complaint_id: complaintId,
    title: title.trim(),
    description: description.trim(),
    category,
    priority: finalPriority,
    status: 'Pending',
    user_id: req.user.id,
    assigned_to: null,
    auto_prioritized: detected.auto ? 1 : 0,
    raised_by_admin: isRaisedByAdmin ? 1 : 0,
    created_at: now,
    updated_at: now,
    resolved_at: null,
  };

  db.get('complaints').push(newComplaint).write();

  // Save attachments
  if (req.files && req.files.length > 0) {
    req.files.forEach(file => {
      db.get('attachments').push({
        id: nextId('attachments'),
        complaint_id: complaintId,
        filename: file.filename,
        original_name: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        uploaded_at: now,
      }).write();
    });
  }

  // Log creation
  db.get('complaint_logs').push({
    id: nextId('complaint_logs'),
    complaint_id: complaintId,
    user_id: req.user.id,
    action: 'created',
    comment: `Complaint ${isRaisedByAdmin ? 'raised by ' + req.user.role : 'submitted'} with priority: ${finalPriority}${detected.auto ? ` (auto-detected from keyword: "${detected.matchedKeyword}")` : ''}`,
    old_value: null,
    new_value: null,
    created_at: now,
  }).write();

  const io = req.app.get('io');
  const fullComplaint = getComplaintById(complaintId);

  notifyManagement(io, complaintId, `New complaint: ${title} [${finalPriority}]`);
  io.to('management').emit('new_complaint', fullComplaint);
  createNotification(io, req.user.id, complaintId, `Your complaint "${title}" was submitted. ID: ${complaintId}`, 'success');

  res.status(201).json({
    message: 'Complaint submitted successfully',
    complaint: fullComplaint,
    auto_prioritized: detected.auto,
    matched_keyword: detected.matchedKeyword,
  });
});

// GET /api/complaints — List complaints
router.get('/', authenticateToken, (req, res) => {
  const db = getDB();
  const { category, priority, status, search, page = 1, limit = 20, sort = 'created_at', order = 'DESC' } = req.query;

  let complaints = db.get('complaints').value();

  // Users only see their own
  if (req.user.role === 'user') {
    complaints = complaints.filter(c => c.user_id === req.user.id);
  }

  if (category) complaints = complaints.filter(c => c.category === category);
  if (priority) complaints = complaints.filter(c => c.priority === priority);
  if (status) complaints = complaints.filter(c => c.status === status);
  if (search) {
    const s = search.toLowerCase();
    complaints = complaints.filter(c =>
      c.title.toLowerCase().includes(s) ||
      c.description.toLowerCase().includes(s) ||
      c.complaint_id.toLowerCase().includes(s)
    );
  }

  // Sort
  complaints.sort((a, b) => {
    const aVal = a[sort] || '';
    const bVal = b[sort] || '';
    if (order.toUpperCase() === 'DESC') return bVal > aVal ? 1 : -1;
    return aVal > bVal ? 1 : -1;
  });

  const total = complaints.length;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  const paginated = complaints.slice(offset, offset + limitNum);

  // Enrich with user names
  const users = db.get('users').value();
  const userMap = {};
  users.forEach(u => { userMap[u.id] = u; });

  const enriched = paginated.map(c => {
    const owner = userMap[c.user_id] || {};
    const assignee = c.assigned_to ? userMap[c.assigned_to] : null;
    return {
      ...c,
      user_name: owner.name || 'Unknown',
      user_email: owner.email || '',
      assigned_name: assignee ? assignee.name : null,
    };
  });

  res.json({
    complaints: enriched,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      pages: Math.ceil(total / limitNum),
    },
  });
});

// GET /api/complaints/:id — Get single complaint
router.get('/:id', authenticateToken, (req, res) => {
  const complaint = getComplaintById(req.params.id);

  if (!complaint) {
    return res.status(404).json({ error: 'Complaint not found' });
  }

  if (req.user.role === 'user' && complaint.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Access denied' });
  }

  res.json({ complaint });
});

// PATCH /api/complaints/:id/status
router.patch('/:id/status', authenticateToken, requireRole('admin', 'staff'), (req, res) => {
  const { status, comment } = req.body;
  const validStatuses = ['Pending', 'Verified', 'In Progress', 'Resolved'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  const db = getDB();
  const complaint = db.get('complaints').find({ complaint_id: req.params.id }).value();

  if (!complaint) {
    return res.status(404).json({ error: 'Complaint not found' });
  }

  const oldStatus = complaint.status;
  const now = new Date().toISOString();

  db.get('complaints').find({ complaint_id: req.params.id }).assign({
    status,
    updated_at: now,
    resolved_at: status === 'Resolved' ? now : null,
  }).write();

  db.get('complaint_logs').push({
    id: nextId('complaint_logs'),
    complaint_id: req.params.id,
    user_id: req.user.id,
    action: 'status_changed',
    comment: comment || null,
    old_value: oldStatus,
    new_value: status,
    created_at: now,
  }).write();

  const io = req.app.get('io');
  const updated = getComplaintById(req.params.id);

  createNotification(
    io, complaint.user_id, req.params.id,
    `Your complaint "${complaint.title}" status: ${oldStatus} → ${status}`,
    status === 'Resolved' ? 'success' : 'info'
  );

  io.to('management').emit('complaint_updated', updated);
  io.to(`user_${complaint.user_id}`).emit('complaint_updated', updated);

  res.json({ message: 'Status updated successfully', complaint: updated });
});

// PATCH /api/complaints/:id/assign
router.patch('/:id/assign', authenticateToken, requireRole('admin'), (req, res) => {
  const { assigned_to } = req.body;

  const db = getDB();
  const complaint = db.get('complaints').find({ complaint_id: req.params.id }).value();

  if (!complaint) {
    return res.status(404).json({ error: 'Complaint not found' });
  }

  if (assigned_to) {
    const assignee = db.get('users').find({ id: parseInt(assigned_to) }).value();
    if (!assignee || !['admin', 'staff'].includes(assignee.role)) {
      return res.status(400).json({ error: 'Invalid assignee. Must be staff or admin.' });
    }
  }

  const now = new Date().toISOString();
  const assigneeId = assigned_to ? parseInt(assigned_to) : null;

  db.get('complaints').find({ complaint_id: req.params.id }).assign({
    assigned_to: assigneeId,
    updated_at: now,
  }).write();

  const assignee = assigneeId ? db.get('users').find({ id: assigneeId }).value() : null;

  db.get('complaint_logs').push({
    id: nextId('complaint_logs'),
    complaint_id: req.params.id,
    user_id: req.user.id,
    action: 'assigned',
    comment: null,
    old_value: null,
    new_value: assignee ? assignee.name : 'Unassigned',
    created_at: now,
  }).write();

  const io = req.app.get('io');
  const updated = getComplaintById(req.params.id);
  io.to('management').emit('complaint_updated', updated);

  if (assigneeId) {
    createNotification(io, assigneeId, req.params.id, `Complaint "${complaint.title}" assigned to you.`, 'info');
  }

  res.json({ message: 'Complaint assigned successfully', complaint: updated });
});

// POST /api/complaints/:id/comments
router.post('/:id/comments', authenticateToken, (req, res) => {
  const { comment } = req.body;

  if (!comment || !comment.trim()) {
    return res.status(400).json({ error: 'Comment cannot be empty' });
  }

  const db = getDB();
  const complaint = db.get('complaints').find({ complaint_id: req.params.id }).value();

  if (!complaint) {
    return res.status(404).json({ error: 'Complaint not found' });
  }

  if (req.user.role === 'user' && complaint.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const now = new Date().toISOString();

  db.get('complaint_logs').push({
    id: nextId('complaint_logs'),
    complaint_id: req.params.id,
    user_id: req.user.id,
    action: 'comment',
    comment: comment.trim(),
    old_value: null,
    new_value: null,
    created_at: now,
  }).write();

  const io = req.app.get('io');
  const updated = getComplaintById(req.params.id);

  io.to('management').emit('complaint_updated', updated);
  io.to(`user_${complaint.user_id}`).emit('complaint_updated', updated);

  if (req.user.role !== 'user') {
    createNotification(io, complaint.user_id, req.params.id, `New comment on your complaint "${complaint.title}"`, 'info');
  }

  res.status(201).json({ message: 'Comment added', complaint: updated });
});

// PATCH /api/complaints/:id/priority
router.patch('/:id/priority', authenticateToken, requireRole('admin', 'staff'), (req, res) => {
  const { priority } = req.body;
  const validPriorities = ['Low', 'Medium', 'High', 'Critical'];

  if (!validPriorities.includes(priority)) {
    return res.status(400).json({ error: 'Invalid priority' });
  }

  const db = getDB();
  const complaint = db.get('complaints').find({ complaint_id: req.params.id }).value();

  if (!complaint) {
    return res.status(404).json({ error: 'Complaint not found' });
  }

  const now = new Date().toISOString();

  db.get('complaint_logs').push({
    id: nextId('complaint_logs'),
    complaint_id: req.params.id,
    user_id: req.user.id,
    action: 'priority_changed',
    comment: null,
    old_value: complaint.priority,
    new_value: priority,
    created_at: now,
  }).write();

  db.get('complaints').find({ complaint_id: req.params.id }).assign({
    priority,
    updated_at: now,
  }).write();

  const io = req.app.get('io');
  const updated = getComplaintById(req.params.id);
  io.to('management').emit('complaint_updated', updated);

  res.json({ message: 'Priority updated', complaint: updated });
});

module.exports = router;
