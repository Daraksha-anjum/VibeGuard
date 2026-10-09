const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const url = require('node:url');
const crypto = require('node:crypto');
const { initDatabase } = require('./database');

const PORT = process.env.PORT || 5001;
const DB_PATH = path.join(__dirname, 'demo_notes.db');
const db = initDatabase(DB_PATH);

// Weak hardcoded secret for demo target JWT signing
const JWT_SECRET = 'vibeguard_vulnerable_notes_secret_key_2026';

function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verifyToken(token) {
  try {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
    if (signature !== expectedSig) return null;
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch (e) {
    return null;
  }
}

function sendJson(res, statusCode, data, headers = {}) {
  // Intentionally permissive CORS for demonstration
  const defaultHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    ...headers
  };
  res.writeHead(statusCode, defaultHeaders);
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Handle CORS Preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  // Health Endpoint
  if (pathname === '/health' && method === 'GET') {
    return sendJson(res, 200, {
      status: 'online',
      service: 'VibeGuard Demo Target (Vibe Notes)',
      vulnerable: true,
      timestamp: new Date().toISOString()
    });
  }

  // Ownership verification well-known endpoint
  if (pathname === '/.well-known/vibeguard.txt' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('vibeguard-authorized');
  }

  // Parse Body for POST requests
  let body = '';
  req.on('data', chunk => {
    body += chunk;
  });

  req.on('end', () => {
    let jsonBody = {};
    if (body) {
      try {
        jsonBody = JSON.parse(body);
      } catch (e) {}
    }

    // Auth Helper
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null;
    const userSession = verifyToken(token);

    // 1. LOGIN: POST /api/auth/login
    if (pathname === '/api/auth/login' && method === 'POST') {
      const { username, password } = jsonBody;
      const user = db.prepare('SELECT id, username, full_name, email FROM users WHERE username = ? AND password = ?').get(username, password);

      if (!user) {
        return sendJson(res, 401, { error: 'Invalid credentials' });
      }

      const jwtToken = signToken({
        userId: user.id,
        username: user.username,
        email: user.email
      });

      return sendJson(res, 200, {
        message: 'Login successful',
        token: jwtToken,
        user: { id: user.id, username: user.username, full_name: user.full_name }
      });
    }

    // 2. CURRENT USER: GET /api/auth/me
    if (pathname === '/api/auth/me' && method === 'GET') {
      if (!userSession) {
        return sendJson(res, 401, { error: 'Authentication required' });
      }
      return sendJson(res, 200, { user: userSession });
    }

    // 3. LIST NOTES: GET /api/notes
    if (pathname === '/api/notes' && method === 'GET') {
      if (!userSession) {
        return sendJson(res, 401, { error: 'Authentication required' });
      }
      const notes = db.prepare('SELECT id, owner_id, title, is_private, created_at FROM notes WHERE owner_id = ?').all(userSession.userId);
      return sendJson(res, 200, { notes });
    }

    // 4. GET SINGLE NOTE: GET /api/notes/:id
    // INTENTIONAL VULNERABILITY (HERO IDOR):
    // The server fetches the note by ID but fails to check if note.owner_id === userSession.userId!
    const noteMatch = pathname.match(/^\/api\/notes\/(\d+)$/);
    if (noteMatch && method === 'GET') {
      if (!userSession) {
        return sendJson(res, 401, { error: 'Authentication required' });
      }

      const noteId = parseInt(noteMatch[1], 10);
      const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(noteId);

      if (!note) {
        return sendJson(res, 404, { error: 'Note not found' });
      }

      // VULNERABLE CODE: Missing owner check!
      // Returns any note directly to any authenticated user
      return sendJson(res, 200, {
        note: {
          id: note.id,
          owner_id: note.owner_id,
          title: note.title,
          content: note.content,
          is_private: note.is_private,
          created_at: note.created_at
        }
      });
    }

    // Serve Static UI Files
    let filePath = path.join(__dirname, 'public', pathname === '/' ? 'index.html' : pathname);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath);
      const contentType = ext === '.html' ? 'text/html' : ext === '.js' ? 'application/javascript' : 'text/plain';
      res.writeHead(200, { 'Content-Type': contentType });
      return fs.createReadStream(filePath).pipe(res);
    }

    return sendJson(res, 404, { error: 'Not Found' });
  });
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`[DemoTarget] Vulnerable Vibe Notes server running on http://localhost:${PORT}`);
  });
}

module.exports = { server, db };
