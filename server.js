import http from 'node:http';
import crypto from 'node:crypto';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const seedContentFile = path.join(root, 'data', 'site-content.json');

function loadEnvFile() {
  try {
    const raw = requireText(path.join(root, '.env'));
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || match[1] in process.env) continue;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[match[1]] = value;
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function requireText(file) {
  return fsSync.readFileSync(file, 'utf8');
}
loadEnvFile();

const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, 'data');
const contentFile = path.join(dataDir, 'site-content.json');
const uploadDir = path.join(dataDir, 'uploads');

await fs.mkdir(uploadDir, { recursive: true });
try {
  await fs.access(contentFile);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  await fs.copyFile(seedContentFile, contentFile);
}

const cookieName = 'admin_session';
const maxSessionAge = 8 * 60 * 60;
const rateWindowMs = 15 * 60 * 1000;
const leadCounts = new Map();
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.pdf': 'application/pdf'
};

function sendJson(res, status, payload, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(payload));
}

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' https://images.unsplash.com data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-src https://maps.google.com https://www.google.com; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
}

function timingSafeEqualText(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sessionSecret() {
  const secret = process.env.SESSION_SECRET || '';
  return secret.length >= 32 ? secret : '';
}

function sign(value) {
  return crypto.createHmac('sha256', sessionSecret()).update(value).digest('base64url');
}

function makeSessionCookie(csrf) {
  const payload = Buffer.from(JSON.stringify({ csrf, exp: Date.now() + maxSessionAge * 1000 })).toString('base64url');
  const signature = sign(payload);
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${cookieName}=${payload}.${signature}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxSessionAge}${secure}`;
}

function getSession(req) {
  const rawCookies = req.headers.cookie || '';
  const item = rawCookies.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`));
  const value = item?.slice(cookieName.length + 1);
  if (!value || !sessionSecret()) return null;
  const splitAt = value.lastIndexOf('.');
  if (splitAt < 1) return null;
  const payload = value.slice(0, splitAt);
  const receivedSignature = value.slice(splitAt + 1);
  if (!timingSafeEqualText(receivedSignature, sign(payload))) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!session.csrf || session.exp < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

function authorized(req, res, requireCsrf = false) {
  const session = getSession(req);
  if (!session) {
    sendJson(res, 401, { error: 'Сначала войдите в панель управления.' });
    return false;
  }
  if (requireCsrf && !timingSafeEqualText(req.headers['x-csrf-token'], session.csrf)) {
    sendJson(res, 403, { error: 'Обновите страницу панели и повторите действие.' });
    return false;
  }
  return true;
}

async function readBody(req, maxBytes = 32_000) {
  const declared = Number(req.headers['content-length'] || 0);
  if (declared > maxBytes) throw Object.assign(new Error('Слишком большой запрос.'), { status: 413 });
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw Object.assign(new Error('Слишком большой запрос.'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJson(req, maxBytes) {
  const body = await readBody(req, maxBytes);
  try {
    return JSON.parse(body.toString('utf8'));
  } catch {
    throw Object.assign(new Error('Не удалось прочитать данные формы.'), { status: 400 });
  }
}

async function readLeadInput(req) {
  if ((req.headers['content-type'] || '').includes('application/x-www-form-urlencoded')) {
    const body = await readBody(req, 16_000);
    return Object.fromEntries(new URLSearchParams(body.toString('utf8')));
  }
  return readJson(req, 16_000);
}

function leadSuccess(req, res) {
  if ((req.headers.accept || '').includes('text/html')) {
    res.writeHead(303, { Location: '/thanks.html', 'Cache-Control': 'no-store' });
    return res.end();
  }
  return sendJson(res, 200, { ok: true, message: 'Заявка отправлена. Мы свяжемся с вами.' });
}

async function readContent() {
  return JSON.parse(await fs.readFile(contentFile, 'utf8'));
}

async function saveContent(content) {
  if (!content || typeof content !== 'object' || !content.company || !Array.isArray(content.services) || !Array.isArray(content.projects) || !Array.isArray(content.news)) {
    throw Object.assign(new Error('Проверьте основные сведения, услуги, работы и новости.'), { status: 400 });
  }
  const serialized = JSON.stringify(content, null, 2);
  if (Buffer.byteLength(serialized) > 500_000) throw Object.assign(new Error('Данные слишком объёмные.'), { status: 413 });
  const temp = `${contentFile}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(temp, serialized, 'utf8');
  await fs.rename(temp, contentFile);
}

function takeRateLimit(req) {
  const now = Date.now();
  const key = req.socket.remoteAddress || 'unknown';
  const current = leadCounts.get(key);
  if (!current || current.until < now) {
    leadCounts.set(key, { count: 1, until: now + rateWindowMs });
    if (leadCounts.size > 2000) {
      for (const [ip, entry] of leadCounts) if (entry.until < now) leadCounts.delete(ip);
    }
    return true;
  }
  current.count += 1;
  return current.count <= 5;
}

function telegramConfigured() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
}

function emailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.MAIL_TO);
}

async function sendTelegram(message) {
  const url = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: message }),
    signal: AbortSignal.timeout(10_000)
  });
  const payload = await response.json();
  if (!response.ok || !payload.ok) throw new Error('Telegram delivery failed');
}

async function handleLead(req, res) {
  if (!takeRateLimit(req)) return sendJson(res, 429, { error: 'Слишком много попыток. Попробуйте позже.' });
  const input = await readLeadInput(req);
  if (typeof input.company_website === 'string' && input.company_website.trim()) return leadSuccess(req, res);
  const name = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ') : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
  const digits = phone.replace(/\D/g, '');
  if (name.length < 2 || name.length > 100 || digits.length < 7 || digits.length > 18 || !/^[+\d\s().-]+$/.test(phone)) {
    return sendJson(res, 400, { error: 'Проверьте имя и номер телефона.' });
  }
  if (!emailConfigured() || !telegramConfigured()) {
    return sendJson(res, 503, { error: 'Отправка заявок ещё не подключена. Заполните настройки почты и Telegram в .env.' });
  }

  const content = await readContent();
  const subject = `Новая заявка с сайта — ${content.company?.name || 'Строительная компания'}`.replace(/[\r\n]/g, ' ');
  const message = `Новая заявка с сайта\n\nИмя: ${name}\nТелефон: ${phone}\n\nОтветьте клиенту по телефону.`;
  const { default: nodemailer } = await import('nodemailer');
  const mailer = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: String(process.env.SMTP_SECURE).toLowerCase() !== 'false',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000
  });
  const deliveries = await Promise.allSettled([
    mailer.sendMail({ from: process.env.SMTP_USER, to: process.env.MAIL_TO, subject, text: message }),
    sendTelegram(message)
  ]);
  if (deliveries.some((result) => result.status === 'rejected')) {
    console.error('Lead delivery failed for one or more configured channels.');
    return sendJson(res, 502, { error: 'Не удалось доставить заявку. Проверьте настройки и попробуйте ещё раз.' });
  }
  return leadSuccess(req, res);
}

function imageType(buffer) {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { ext: '.png', mime: 'image/png' };
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return { ext: '.jpg', mime: 'image/jpeg' };
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return { ext: '.webp', mime: 'image/webp' };
  return null;
}

async function serveStatic(req, res, pathname) {
  const requested = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
  const file = path.resolve(publicDir, `.${requested}`);
  if (file !== publicDir && !file.startsWith(`${publicDir}${path.sep}`)) return sendJson(res, 404, { error: 'Страница не найдена.' });
  try {
    const stat = await fs.stat(file);
    if (!stat.isFile()) return sendJson(res, 404, { error: 'Файл не найден.' });
    const type = mimeTypes[path.extname(file).toLowerCase()] || 'application/octet-stream';
    res.statusCode = 200;
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Cache-Control', file.includes(`${path.sep}uploads${path.sep}`) ? 'public, max-age=2592000, immutable' : 'no-cache');
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(file).pipe(res);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return sendJson(res, 404, { error: 'Страница не найдена.' });
    throw error;
  }
}

async function serveUpload(req, res, pathname) {
  let filename;
  try { filename = decodeURIComponent(pathname.slice('/uploads/'.length)); } catch { return sendJson(res, 404, { error: 'Файл не найден.' }); }
  if (!/^[0-9a-f-]{36}\.(?:png|jpg|webp)$/i.test(filename)) return sendJson(res, 404, { error: 'Файл не найден.' });
  const file = path.join(uploadDir, filename);
  try {
    const stat = await fs.stat(file);
    if (!stat.isFile()) return sendJson(res, 404, { error: 'Файл не найден.' });
    const type = mimeTypes[path.extname(file).toLowerCase()] || 'application/octet-stream';
    res.statusCode = 200;
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(file).pipe(res);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return sendJson(res, 404, { error: 'Файл не найден.' });
    throw error;
  }
}

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  const url = new URL(req.url, 'http://localhost');
  const { pathname } = url;
  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, emailConfigured: emailConfigured(), telegramConfigured: telegramConfigured(), adminConfigured: Boolean(process.env.ADMIN_PASSWORD && sessionSecret()) });
    }
    if (pathname === '/api/content' && req.method === 'GET') return sendJson(res, 200, await readContent());

    if (pathname === '/api/leads' && req.method === 'POST') return await handleLead(req, res);

    if (pathname === '/api/admin/login' && req.method === 'POST') {
      if (!process.env.ADMIN_PASSWORD || !sessionSecret()) return sendJson(res, 503, { error: 'Сначала задайте ADMIN_PASSWORD и SESSION_SECRET в .env.' });
      const input = await readJson(req, 4000);
      if (!timingSafeEqualText(input.password, process.env.ADMIN_PASSWORD)) return sendJson(res, 401, { error: 'Неверный пароль.' });
      const csrf = crypto.randomBytes(32).toString('base64url');
      return sendJson(res, 200, { ok: true, csrf }, { 'Set-Cookie': makeSessionCookie(csrf) });
    }
    if (pathname === '/api/admin/session' && req.method === 'GET') {
      const session = getSession(req);
      return session ? sendJson(res, 200, { ok: true, csrf: session.csrf }) : sendJson(res, 401, { error: 'Сессия завершена.' });
    }
    if (pathname === '/api/admin/logout' && req.method === 'POST') {
      if (!authorized(req, res, true)) return;
      const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': `${cookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}` });
    }
    if (pathname === '/api/admin/content' && req.method === 'GET') {
      if (!authorized(req, res)) return;
      return sendJson(res, 200, await readContent());
    }
    if (pathname === '/api/admin/content' && req.method === 'PUT') {
      if (!authorized(req, res, true)) return;
      await saveContent(await readJson(req, 600_000));
      return sendJson(res, 200, { ok: true, message: 'Изменения сохранены.' });
    }
    if (pathname === '/api/admin/upload' && req.method === 'POST') {
      if (!authorized(req, res, true)) return;
      const buffer = await readBody(req, 5_000_000);
      const detected = imageType(buffer);
      if (!detected) return sendJson(res, 415, { error: 'Подойдут файлы JPG, PNG или WebP до 5 МБ.' });
      const filename = `${crypto.randomUUID()}${detected.ext}`;
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(uploadDir, filename), buffer, { flag: 'wx' });
      return sendJson(res, 201, { ok: true, url: `/uploads/${filename}`, type: detected.mime });
    }

    if (pathname.startsWith('/uploads/') && (req.method === 'GET' || req.method === 'HEAD')) return await serveUpload(req, res, pathname);
    if (req.method === 'GET' || req.method === 'HEAD') return await serveStatic(req, res, pathname);
    return sendJson(res, 405, { error: 'Метод не поддерживается.' }, { Allow: 'GET, HEAD' });
  } catch (error) {
    if (!res.headersSent) sendJson(res, error.status || 500, { error: error.status ? error.message : 'Внутренняя ошибка сервера.' });
    if (!error.status) console.error(error.message);
  }
});

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => {
  console.log(`Сайт запущен: http://${host}:${port}`);
  console.log(`Почта: ${emailConfigured() ? 'подключена' : 'не настроена'}; Telegram: ${telegramConfigured() ? 'подключён' : 'не настроен'}.`);
});
