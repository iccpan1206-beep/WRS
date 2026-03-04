// netlify/functions/submit-report.js
// Serverless proxy: receives form data from index.html and writes a
// new record to the Notion "Weekly Reports" database.
//
// Uses Node.js 18 native fetch — no npm packages required.
// API key is read from environment variables (never from the client).

exports.handler = async function (event) {
  // Handle CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  // Parse body
  let data;
  try {
    data = JSON.parse(event.body);
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request body' }) };
  }

  const NOTION_API_KEY = process.env.NOTION_API_KEY;
  const NOTION_DATABASE_ID = process.env.NOTION_DATABASE_ID;

  if (!NOTION_API_KEY || !NOTION_DATABASE_ID) {
    console.error('Missing Notion environment variables');
    return { statusCode: 500, body: JSON.stringify({ error: 'Server configuration error' }) };
  }

  // Calculate Monday of current week (server-side, reliable regardless of user timezone)
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sunday
  const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + daysToMonday);
  const weekOfISO = monday.toISOString().split('T')[0]; // e.g. "2026-03-02"

  // Human-readable week label for the submission title
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  const fmtDate = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const weekLabel = `${fmtDate(monday)}–${fmtDate(friday)}`;

  // Priority and morale normalization
  const priorityMap = { none: 'None', low: 'Low', medium: 'Medium', high: 'High' };
  const moraleMap = { great: 'Great', good: 'Good', okay: 'Okay', stressed: 'Stressed', struggling: 'Struggling' };

  const isAnonymous = Boolean(data.anonymous);
  const displayName = isAnonymous ? 'Anonymous' : (data.name || 'Unknown');

  // Helper: safe rich_text value (Notion limit: 2000 chars per block)
  const richText = val => [{ text: { content: String(val || '').slice(0, 2000) } }];

  // Build Notion page payload
  const notionPayload = {
    parent: { database_id: NOTION_DATABASE_ID },
    properties: {
      Submission: {
        title: richText(`${displayName} — ${weekLabel}`),
      },
      // Omit PII for anonymous submissions
      ...(!isAnonymous && {
        'Employee Name': { rich_text: richText(data.name) },
        Email: { email: data.email || null },
        Manager: { rich_text: richText(data.manager) },
      }),
      Department: {
        select: { name: data.department || 'Other' },
      },
      'Week Of': {
        date: { start: weekOfISO },
      },
      'Submitted At': {
        date: { start: now.toISOString() },
      },
      Accomplishments: { rich_text: richText(data.accomplishments) },
      'Next Week Plans': { rich_text: richText(data.nextWeek) },
      Blockers: { rich_text: richText(data.blockers) },
      'Support Needed': { rich_text: richText(data.support) },
      'Blocker Priority': {
        select: { name: priorityMap[data.blockerPriority] || 'None' },
      },
      Morale: {
        select: { name: moraleMap[data.morale] || 'Okay' },
      },
      Workload: { rich_text: richText(data.workload) },
      Feedback: { rich_text: richText(data.feedback) },
      Anonymous: { checkbox: isAnonymous },
    },
  };

  // Call Notion API
  let response;
  try {
    response = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${NOTION_API_KEY}`,
        'Content-Type': 'application/json',
        'Notion-Version': '2022-06-28',
      },
      body: JSON.stringify(notionPayload),
    });
  } catch (err) {
    console.error('Network error reaching Notion:', err);
    return { statusCode: 503, body: JSON.stringify({ error: 'Network error. Please try again.' }) };
  }

  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    console.error('Notion API error:', response.status, detail);
    const msg = detail.message || detail.code || JSON.stringify(detail);
    return { statusCode: 502, body: JSON.stringify({ error: `Notion error (${response.status}): ${msg}` }) };
  }

  const saved = await response.json();
  return {
    statusCode: 200,
    body: JSON.stringify({ success: true, id: saved.id }),
  };
};
