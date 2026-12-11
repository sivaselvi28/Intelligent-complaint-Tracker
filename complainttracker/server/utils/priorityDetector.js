/**
 * Auto-prioritization based on keywords in title/description.
 * Returns 'Critical', 'High', or null (use manual selection).
 */

const CRITICAL_KEYWORDS = [
  'critical', 'emergency', 'system down', 'complete failure', 'data loss',
  'security breach', 'hacked', 'breach', 'outage', 'total failure',
  'cannot access', 'locked out', 'production down',
];

const HIGH_KEYWORDS = [
  'urgent', 'not working', 'failure', 'broken', 'error', 'crash',
  'failed', 'issue', 'problem', 'bug', 'down', 'unavailable',
  'cannot', "can't", 'unable', 'stopped working', 'not responding',
  'asap', 'immediately', 'serious',
];

function detectPriority(title, description) {
  const text = `${title} ${description}`.toLowerCase();

  for (const keyword of CRITICAL_KEYWORDS) {
    if (text.includes(keyword)) {
      return { priority: 'Critical', auto: true, matchedKeyword: keyword };
    }
  }

  for (const keyword of HIGH_KEYWORDS) {
    if (text.includes(keyword)) {
      return { priority: 'High', auto: true, matchedKeyword: keyword };
    }
  }

  return { priority: null, auto: false, matchedKeyword: null };
}

module.exports = { detectPriority };
