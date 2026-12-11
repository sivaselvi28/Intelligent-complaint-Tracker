const express = require('express');
const { getDB } = require('../db/database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/analytics/summary
router.get('/summary', authenticateToken, requireRole('admin', 'staff'), (req, res) => {
  const db = getDB();
  const complaints = db.get('complaints').value();
  const users = db.get('users').value();

  const total = complaints.length;
  const pending = complaints.filter(c => c.status === 'Pending').length;
  const inProgress = complaints.filter(c => c.status === 'In Progress').length;
  const resolved = complaints.filter(c => c.status === 'Resolved').length;
  const urgent = complaints.filter(c => ['High', 'Critical'].includes(c.priority) && c.status !== 'Resolved').length;

  // By category
  const categoryMap = {};
  complaints.forEach(c => {
    categoryMap[c.category] = (categoryMap[c.category] || 0) + 1;
  });
  const byCategory = Object.entries(categoryMap).map(([category, count]) => ({ category, count }));

  // By priority
  const priorityMap = {};
  complaints.forEach(c => {
    priorityMap[c.priority] = (priorityMap[c.priority] || 0) + 1;
  });
  const byPriority = Object.entries(priorityMap).map(([priority, count]) => ({ priority, count }));

  // Average resolution time in hours
  const resolvedComplaints = complaints.filter(c => c.resolved_at && c.created_at);
  let avgResolutionHours = null;
  if (resolvedComplaints.length > 0) {
    const totalHours = resolvedComplaints.reduce((sum, c) => {
      const diff = new Date(c.resolved_at) - new Date(c.created_at);
      return sum + diff / (1000 * 60 * 60);
    }, 0);
    avgResolutionHours = Math.round((totalHours / resolvedComplaints.length) * 10) / 10;
  }

  // Last 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const dayMap = {};
  complaints
    .filter(c => new Date(c.created_at) >= sevenDaysAgo)
    .forEach(c => {
      const date = c.created_at.slice(0, 10);
      dayMap[date] = (dayMap[date] || 0) + 1;
    });
  const last7Days = Object.entries(dayMap)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Top assignees
  const assigneeMap = {};
  complaints.forEach(c => {
    if (c.assigned_to) {
      assigneeMap[c.assigned_to] = (assigneeMap[c.assigned_to] || 0) + 1;
    }
  });
  const userMap = {};
  users.forEach(u => { userMap[u.id] = u; });

  const topAssignees = Object.entries(assigneeMap)
    .map(([userId, count]) => ({
      name: userMap[parseInt(userId)]?.name || 'Unknown',
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  res.json({
    summary: { total, pending, inProgress, resolved, urgent },
    byCategory,
    byPriority,
    avgResolutionHours,
    last7Days,
    topAssignees,
  });
});

module.exports = router;
