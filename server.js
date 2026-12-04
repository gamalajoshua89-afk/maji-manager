/**
 * Mfumo wa Usimamizi wa Malipo ya Maji — Server Edition
 * ZERO dependencies (Node.js built-in modules only)
 *
 * Kuendesha:
 *   node server.js
 *
 * Fungua: http://localhost:3000
 *
 * Admin: 1234 | Mtazamaji: view
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'data.json');
const PUBLIC = path.join(ROOT, 'public');

// ---------- Storage ----------
function defaultData() {
  return {
    residents: [],
    payments: [],
    chatMessages: [],
    adminEmail: 'admin@majimanager.local',
    adminPasswordHash: hashPassword('1234'),
    year: new Date().getFullYear()
  };
}

function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const d = defaultData();
      saveData(d);
      return d;
    }
    const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (!Array.isArray(d.residents)) d.residents = [];
    if (!Array.isArray(d.payments)) d.payments = [];
    if (!Array.isArray(d.chatMessages)) d.chatMessages = [];
    if (!d.adminEmail) d.adminEmail = 'admin@majimanager.local';
    if (!d.adminPasswordHash) d.adminPasswordHash = hashPassword(d.password || '1234');
    d.residents.forEach(r => { if (r.email === undefined) r.email = ''; if (r.passwordHash === undefined) r.passwordHash = ''; });
    if (!d.year) d.year = new Date().getFullYear();
    d.residents.forEach(r => { if (r.phone === undefined) r.phone = ''; });
    d.payments.forEach(p => {
      if (p.method === undefined) p.method = 'Cash';
      if (p.note === undefined) p.note = '';
    });
    return d;
  } catch (e) {
    console.error('Load error:', e.message);
    return defaultData();
  }
}

function saveData(data) {
  const toSave = {
    residents: data.residents,
    payments: data.payments,
    chatMessages: data.chatMessages || [],
    adminEmail: data.adminEmail,
    adminPasswordHash: data.adminPasswordHash,
    year: data.year
  };
  fs.writeFileSync(DATA_FILE, JSON.stringify(toSave, null, 2), 'utf8');
}

function normalizeEmail(value) { return String(value || '').trim().toLowerCase(); }
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(String(password), salt, 64).toString('hex');
}
function verifyPassword(password, stored) {
  if (!stored || !String(stored).includes(':')) return false;
  const [salt, key] = String(stored).split(':');
  const actual = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(key, 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}
function publicResidents(residents) {
  return residents.map(({ passwordHash, ...r }) => r);
}

// ---------- Sessions ----------
const sessions = new Map();

function makeToken() {
  return crypto.randomBytes(24).toString('hex');
}

function getSession(req) {
  const h = req.headers.authorization || '';
  const token = h.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  return sessions.get(token) || null;
}

// ---------- Helpers ----------
function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 2e6) {
        reject(new Error('Body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  };
  return map[ext] || 'application/octet-stream';
}

function serveStatic(req, res, pathname) {
  let filePath = path.join(PUBLIC, pathname === '/' ? 'index.html' : pathname);
  if (!filePath.startsWith(PUBLIC)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    return res.end('Not found');
  }
  const data = fs.readFileSync(filePath);
  res.writeHead(200, { 'Content-Type': contentType(filePath) });
  res.end(data);
}

// ---------- API Router ----------
async function handleAPI(req, res, pathname, method) {
  // CORS preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
    });
    return res.end();
  }

  try {
    // LOGIN
    if (pathname === '/api/login' && method === 'POST') {
      const body = await readBody(req);
      const data = loadData();
      const email = normalizeEmail(body.email);
      const password = String(body.password || '');
      let role = null, residentName = null;
      if (email && email === normalizeEmail(data.adminEmail) && verifyPassword(password, data.adminPasswordHash)) role = 'admin';
      else {
        const resident = data.residents.find(r => normalizeEmail(r.email) === email && verifyPassword(password, r.passwordHash));
        if (resident) { role = 'viewer'; residentName = resident.name; }
      }
      if (!role) return sendJSON(res, 401, { error: 'Email au password si sahihi.' });
      const token = makeToken();
      sessions.set(token, { role, created: Date.now(), residentName, email });
      return sendJSON(res, 200, { token, role, residentName, year: data.year });
    }

    // All other API need auth
    const session = getSession(req);
    if (!session) return sendJSON(res, 401, { error: 'Unauthorized. Ingia tena.' });

    if (pathname === '/api/logout' && method === 'POST') {
      const h = req.headers.authorization || '';
      const token = h.replace(/^Bearer\s+/i, '').trim();
      sessions.delete(token);
      return sendJSON(res, 200, { ok: true });
    }

    // CHAT: viewers use the shared viewer password, then select a resident name.
    if (pathname === '/api/chat/identity' && method === 'POST') {
      if (session.role !== 'viewer') return sendJSON(res, 403, { error: 'Chat ya wakazi inapatikana kwa Mtazamaji.' });
      const body = await readBody(req);
      const name = String(body.name || '').trim();
      const data = loadData();
      const resident = data.residents.find(r => r.name === name && r.name === session.residentName);
      if (!resident) return sendJSON(res, 400, { error: 'Chagua jina lililopo kwenye orodha ya wakazi.' });
      session.residentName = resident.name;
      return sendJSON(res, 200, { ok: true, name: resident.name });
    }

    if (pathname === '/api/chat' && (method === 'GET' || method === 'POST')) {
      if (session.role !== 'viewer' || !session.residentName) return sendJSON(res, 403, { error: 'Chagua jina lako kabla ya kutumia Chat.' });
      const data = loadData();
      data.chatMessages = data.chatMessages || [];
      if (method === 'GET') {
        const after = Number(new URL(req.url, `http://${req.headers.host}`).searchParams.get('after') || 0);
        return sendJSON(res, 200, { messages: data.chatMessages.filter(m => m.id > after).slice(-200), lastId: data.chatMessages.length ? data.chatMessages[data.chatMessages.length - 1].id : 0 });
      }
      const body = await readBody(req);
      const message = String(body.message || '').trim();
      if (!message || message.length > 1000) return sendJSON(res, 400, { error: 'Ujumbe uwe na herufi 1 hadi 1000.' });
      const names = data.residents.map(r => r.name).filter(n => n !== session.residentName);
      const mentions = names.filter(n => message.toLocaleLowerCase().includes('@' + n.toLocaleLowerCase()));
      const item = { id: Date.now() * 1000 + Math.floor(Math.random() * 1000), name: session.residentName, message, mentions, createdAt: new Date().toISOString() };
      data.chatMessages.push(item);
      if (data.chatMessages.length > 5000) data.chatMessages = data.chatMessages.slice(-5000);
      saveData(data);
      return sendJSON(res, 201, { message: item });
    }

    if (pathname === '/api/chat/notifications' && method === 'GET') {
      if (session.role !== 'viewer' || !session.residentName) return sendJSON(res, 403, { error: 'Chagua jina lako kwanza.' });
      const data = loadData();
      const since = Number(new URL(req.url, `http://${req.headers.host}`).searchParams.get('since') || 0);
      const items = (data.chatMessages || []).filter(m => m.id > since && Array.isArray(m.mentions) && m.mentions.includes(session.residentName));
      return sendJSON(res, 200, { notifications: items });
    }

    if (pathname === '/api/me' && method === 'GET') {
      const data = loadData();
      return sendJSON(res, 200, { role: session.role, year: data.year });
    }

    if (pathname === '/api/data' && method === 'GET') {
      const data = loadData();
      return sendJSON(res, 200, {
        residents: publicResidents(data.residents),
        payments: data.payments,
        year: data.year,
        role: session.role,
        adminEmail: session.role === 'admin' ? data.adminEmail : undefined
      });
    }

    if (pathname === '/api/year' && method === 'PUT') {
      if (session.role !== 'admin') return sendJSON(res, 403, { error: 'Admin pekee.' });
      const body = await readBody(req);
      const year = Number(body.year);
      if (!Number.isInteger(year) || year < 2000 || year > 2100) {
        return sendJSON(res, 400, { error: 'Mwaka si sahihi.' });
      }
      const data = loadData();
      data.year = year;
      saveData(data);
      return sendJSON(res, 200, { year });
    }

    // Residents
    if (pathname === '/api/residents' && method === 'POST') {
      if (session.role !== 'admin') return sendJSON(res, 403, { error: 'Admin pekee.' });
      const body = await readBody(req);
      const n = String(body.name || '').trim();
      const p = String(body.phone || '').trim();
      const f = Number(body.fee);
      const email = normalizeEmail(body.email);
      const password = String(body.password || '');
      if (!n || !Number.isFinite(f) || f < 0 || !email || !/^\S+@\S+\.\S+$/.test(email) || password.length < 6) return sendJSON(res, 400, { error: 'Jaza jina, kiasi, email sahihi na password yenye angalau herufi 6.' });
      const data = loadData();
      if (data.residents.some(r => r.name.toLowerCase() === n.toLowerCase())) {
        return sendJSON(res, 400, { error: 'Mkazi mwenye jina hilo tayari yupo.' });
      }
      if (email === normalizeEmail(data.adminEmail) || data.residents.some(r => normalizeEmail(r.email) === email)) return sendJSON(res, 400, { error: 'Email hiyo tayari inatumika.' });
      data.residents.push({ name: n, phone: p, fee: f, email, passwordHash: hashPassword(password) });
      saveData(data);
      return sendJSON(res, 200, { ok: true, residents: publicResidents(data.residents) });
    }

    if (pathname.startsWith('/api/residents/') && method === 'PUT') {
      if (session.role !== 'admin') return sendJSON(res, 403, { error: 'Admin pekee.' });
      const oldName = decodeURIComponent(pathname.slice('/api/residents/'.length));
      const body = await readBody(req);
      const n = String(body.name || '').trim();
      const p = String(body.phone || '').trim();
      const f = Number(body.fee);
      const email = normalizeEmail(body.email);
      const password = String(body.password || '');
      if (!n || !Number.isFinite(f) || f < 0 || !email || !/^\S+@\S+\.\S+$/.test(email) || (password && password.length < 6)) return sendJSON(res, 400, { error: 'Jaza jina, kiasi, email sahihi; password mpya iwe na angalau herufi 6.' });
      const data = loadData();
      const idx = data.residents.findIndex(r => r.name === oldName);
      if (idx < 0) return sendJSON(res, 404, { error: 'Mkazi hajapatikana.' });
      if (data.residents.some(r => r.name.toLowerCase() === n.toLowerCase() && r.name !== oldName)) {
        return sendJSON(res, 400, { error: 'Mkazi mwenye jina hilo tayari yupo.' });
      }
      if (email === normalizeEmail(data.adminEmail) || data.residents.some((r,i) => i !== idx && normalizeEmail(r.email) === email)) return sendJSON(res, 400, { error: 'Email hiyo tayari inatumika.' });
      data.residents[idx] = { name: n, phone: p, fee: f, email, passwordHash: password ? hashPassword(password) : (data.residents[idx].passwordHash || '') };
      data.payments.forEach(pay => { if (pay.name === oldName) pay.name = n; });
      saveData(data);
      return sendJSON(res, 200, { ok: true, residents: publicResidents(data.residents), payments: data.payments });
    }

    if (pathname.startsWith('/api/residents/') && method === 'DELETE') {
      if (session.role !== 'admin') return sendJSON(res, 403, { error: 'Admin pekee.' });
      const name = decodeURIComponent(pathname.slice('/api/residents/'.length));
      const data = loadData();
      data.residents = data.residents.filter(r => r.name !== name);
      data.payments = data.payments.filter(p => p.name !== name);
      saveData(data);
      return sendJSON(res, 200, { ok: true, residents: publicResidents(data.residents), payments: data.payments });
    }

    // Payments
    if (pathname === '/api/payments' && method === 'POST') {
      if (session.role !== 'admin') return sendJSON(res, 403, { error: 'Admin pekee.' });
      const body = await readBody(req);
      const y = Number(body.year), m = Number(body.month), a = Number(body.amount);
      const name = body.name;
      if (!name || !Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12 || !Number.isFinite(a) || a < 0) {
        return sendJSON(res, 400, { error: 'Tafadhali jaza taarifa sahihi.' });
      }
      const data = loadData();
      if (data.payments.some(p => p.name === name && Number(p.year) === y && Number(p.month) === m)) {
        return sendJSON(res, 400, { error: 'Malipo ya mkazi huyu kwa mwezi na mwaka huo tayari yapo.' });
      }
      data.payments.push({
        name, year: y, month: m, amount: a,
        method: body.method || 'Cash',
        note: String(body.note || '').trim()
      });
      saveData(data);
      return sendJSON(res, 200, { ok: true, payments: data.payments });
    }

    if (pathname === '/api/payments' && method === 'PUT') {
      if (session.role !== 'admin') return sendJSON(res, 403, { error: 'Admin pekee.' });
      const body = await readBody(req);
      const y = Number(body.year), m = Number(body.month), a = Number(body.amount);
      const oy = Number(body.oldYear), om = Number(body.oldMonth);
      if (!body.name || !Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12 || !Number.isFinite(a) || a < 0) {
        return sendJSON(res, 400, { error: 'Tafadhali jaza taarifa sahihi.' });
      }
      const data = loadData();
      const idx = data.payments.findIndex(p => p.name === body.oldName && Number(p.year) === oy && Number(p.month) === om);
      if (idx < 0) return sendJSON(res, 404, { error: 'Malipo hayajapatikana.' });
      const dup = data.payments.find((p, i) => i !== idx && p.name === body.name && Number(p.year) === y && Number(p.month) === m);
      if (dup) return sendJSON(res, 400, { error: 'Malipo tayari yapo.' });
      data.payments[idx] = {
        name: body.name, year: y, month: m, amount: a,
        method: body.method || 'Cash',
        note: String(body.note || '').trim()
      };
      saveData(data);
      return sendJSON(res, 200, { ok: true, payments: data.payments });
    }

    if (pathname === '/api/payments' && method === 'DELETE') {
      if (session.role !== 'admin') return sendJSON(res, 403, { error: 'Admin pekee.' });
      const body = await readBody(req);
      const y = Number(body.year), m = Number(body.month);
      const data = loadData();
      data.payments = data.payments.filter(p => !(p.name === body.name && Number(p.year) === y && Number(p.month) === m));
      saveData(data);
      return sendJSON(res, 200, { ok: true, payments: data.payments });
    }

    // Settings
    if (pathname === '/api/settings/passwords' && method === 'PUT') {
      if (session.role !== 'admin') return sendJSON(res, 403, { error: 'Admin pekee.' });
      const body = await readBody(req);
      const data = loadData();
      if (!verifyPassword(body.oldPassword, data.adminPasswordHash)) return sendJSON(res, 400, { error: 'Password ya Admin ya sasa si sahihi.' });
      const email = normalizeEmail(body.adminEmail || data.adminEmail);
      if (!/^\S+@\S+\.\S+$/.test(email)) return sendJSON(res, 400, { error: 'Email ya Admin si sahihi.' });
      if (data.residents.some(r => normalizeEmail(r.email) === email)) return sendJSON(res, 400, { error: 'Email hiyo inatumiwa na mkazi.' });
      if (!body.newPassword || String(body.newPassword).length < 6) return sendJSON(res, 400, { error: 'Password mpya iwe na angalau herufi 6.' });
      data.adminEmail = email;
      data.adminPasswordHash = hashPassword(body.newPassword);
      saveData(data);
      return sendJSON(res, 200, { ok: true, adminEmail: data.adminEmail });
    }

    // Export
    if (pathname === '/api/export' && method === 'GET') {
      const data = loadData();
      const payload = JSON.stringify({
        residents: publicResidents(data.residents),
        payments: data.payments,
        year: data.year
      }, null, 2);
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="nakala_malipo_maji_${data.year}.json"`,
        'Access-Control-Allow-Origin': '*'
      });
      return res.end(payload);
    }

    // Import
    if (pathname === '/api/import' && method === 'POST') {
      if (session.role !== 'admin') return sendJSON(res, 403, { error: 'Admin pekee.' });
      const incoming = await readBody(req);
      if (!Array.isArray(incoming.residents) || !Array.isArray(incoming.payments)) {
        return sendJSON(res, 400, { error: 'Faili si nakala sahihi.' });
      }
      const data = loadData();
      data.residents = incoming.residents.map(r => {
        const name = String(r.name || '').trim();
        const previous = data.residents.find(old => old.name === name);
        return { name, phone: String(r.phone || ''), fee: Number(r.fee) || 0,
          email: previous?.email || '', passwordHash: previous?.passwordHash || '' };
      }).filter(r => r.name);
      data.payments = incoming.payments.map(p => ({
        name: String(p.name || ''),
        year: Number(p.year),
        month: Number(p.month),
        amount: Number(p.amount) || 0,
        method: p.method || 'Cash',
        note: p.note || ''
      })).filter(p => p.name && p.year && p.month);
      if (incoming.year) data.year = Number(incoming.year);
      saveData(data);
      return sendJSON(res, 200, {
        ok: true,
        residents: publicResidents(data.residents),
        payments: data.payments,
        year: data.year
      });
    }

    return sendJSON(res, 404, { error: 'API not found' });
  } catch (e) {
    console.error(e);
    return sendJSON(res, 500, { error: e.message || 'Server error' });
  }
}

// ---------- Server ----------
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${req.headers.host}`);
  const pathname = u.pathname;
  const method = req.method.toUpperCase();

  if (pathname.startsWith('/api/')) {
    return handleAPI(req, res, pathname, method);
  }
  return serveStatic(req, res, pathname);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('========================================');
  console.log('  MAJI MANAGER — Server Edition');
  console.log('  Port: ' + PORT);
  console.log('========================================');
  console.log('  Admin email: admin@majimanager.local');
  console.log('  Initial password: 1234 (badilisha baada ya kuingia)');
  console.log('  Data:   ' + DATA_FILE);
  console.log('========================================');
  console.log('');
});
