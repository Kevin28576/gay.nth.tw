// gay.nth.tw — 彩虹指數測量儀（純屬娛樂）
// 純 ESM、零依賴：`node index.js` 與 `ts-node --esm index.js` 都能跑
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rainbowScore, commentFor, pitchFor } from './lib/copy.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');

// Port 優先順序：--port 參數（NODE_ARGS）> SERVER_PORT（Pterodactyl）> PORT > 3000
function argValue(flag) {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === flag) return args[i + 1];
    if (args[i].startsWith(flag + '=')) return args[i].slice(flag.length + 1);
  }
}
const PORT = Number(argValue('--port') || process.env.SERVER_PORT || process.env.PORT) || 3000;
const HOST = argValue('--host') || process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

// 分數、評語、推坑句都在 lib/copy.js
// ── 真實活動：讀 data/events.json，每次請求重讀，改檔不用重啟 ──
const EVENTS_FILE = path.join(ROOT, 'data', 'events.json');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// 以台灣時間判斷「今天」
function todayInTaipei() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date()); // YYYY-MM-DD
}

function daysBetween(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

function buildEvents(list) {
  const today = todayInTaipei();
  const events = (Array.isArray(list) ? list : [])
    .filter((e) => e && e.name && DATE_RE.test(e.start))
    .map((e) => {
      const end = DATE_RE.test(e.end || '') ? e.end : e.start;
      const phase = end < today ? 'past' : e.start <= today ? 'now' : 'upcoming';
      return {
        name: String(e.name),
        city: String(e.city || ''),
        country: String(e.country || ''),
        start: e.start,
        end,
        status: e.status === 'confirmed' ? 'confirmed' : 'tentative',
        vibe: Number.isFinite(e.vibe) ? Math.max(0, Math.min(100, e.vibe)) : 50,
        note: String(e.note || ''),
        url: /^https?:\/\//.test(e.url || '') ? e.url : '',
        phase,
        daysUntil: daysBetween(today, e.start),
      };
    });

  const upcoming = events
    .filter((e) => e.phase !== 'past')
    .sort((a, b) => a.start.localeCompare(b.start));
  const past = events
    .filter((e) => e.phase === 'past')
    .sort((a, b) => b.start.localeCompare(a.start))
    .slice(0, 3);
  return { today, upcoming, past };
}

function loadEvents() {
  return fs.promises.readFile(EVENTS_FILE, 'utf8').then(
    (raw) => {
      try {
        return buildEvents(JSON.parse(raw));
      } catch {
        throw new Error('events.json 格式錯誤');
      }
    },
    () => {
      throw new Error('找不到活動資料');
    }
  );
}

// 分數 ↔ 活動：挑 vibe 最接近分數的近期活動（低分＝在地好入門，高分＝出國朝聖）
function recommend(score, upcoming, name) {
  if (!upcoming.length) return null;
  const vibe = (e) => e.vibe ?? 50;
  const pick = [...upcoming].sort(
    (a, b) => Math.abs(vibe(a) - score) - Math.abs(vibe(b) - score) || a.start.localeCompare(b.start)
  )[0];
  return { pitch: pitchFor(score, name), event: pick };
}

// ── 個人化分享預覽 ──
// 對外網址：分享預覽圖必須是完整網址。換網域時設 SITE_URL 環境變數
const SITE_URL = (process.env.SITE_URL || 'https://gay.nth.tw').replace(/\/+$/, '');

function escapeAttr(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function setMeta(html, key, value) {
  const re = new RegExp(`(<meta\\s+(?:property|name)="${key}"\\s+content=")[^"]*(")`);
  return html.replace(re, (_, a, b) => a + escapeAttr(value) + b);
}

function personalizeMeta(html, { name, score, comment, rec }) {
  const title = `${name} 的彩虹指數是 ${score}%`;
  const recText = rec ? `推薦行程：${rec.event.name}（${rec.event.city}）。` : '';
  const desc = `${comment}${recText}你也來測測看！`;
  const pageUrl = `${SITE_URL}/?name=${encodeURIComponent(name)}`;
  const image = `${SITE_URL}/og/${score}.jpg`;

  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)} — gay.nth.tw</title>`);
  html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, (_, a, b) => a + escapeAttr(pageUrl) + b);
  for (const [key, value] of [
    ['description', desc],
    ['og:url', pageUrl],
    ['og:title', title],
    ['og:description', desc],
    ['og:image', image],
    ['og:image:alt', `${title}：${comment}`],
    ['twitter:title', title],
    ['twitter:description', desc],
    ['twitter:image', image],
  ]) {
    html = setMeta(html, key, value);
  }
  return html;
}

function sendJSON(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  if (url.pathname === '/api/test') {
    const name = (url.searchParams.get('name') || '').slice(0, 50);
    if (!name.trim()) return sendJSON(res, 400, { error: '請輸入名字' });
    const score = rainbowScore(name);
    return loadEvents()
      .then((ev) => recommend(score, ev.upcoming, name))
      .catch(() => null) // 活動資料壞了也不影響測量
      .then((recommendation) =>
        sendJSON(res, 200, { name, score, comment: commentFor(score), recommendation })
      );
  }

  if (url.pathname === '/api/events') {
    return loadEvents()
      .then((ev) => sendJSON(res, 200, ev))
      .catch((err) => sendJSON(res, 500, { error: err.message }));
  }

  if (url.pathname === '/healthz') return sendJSON(res, 200, { ok: true });

  // 首頁：有 ?name= 時，把分享預覽換成這個人的分數（爬蟲不跑 JS，只能在伺服器端處理）
  if (url.pathname === '/' || url.pathname === '/index.html') {
    const name = (url.searchParams.get('name') || '').trim().slice(0, 50);
    return fs.promises
      .readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8')
      .then(async (html) => {
        if (name) {
          const score = rainbowScore(name);
          const rec = await loadEvents().then((ev) => recommend(score, ev.upcoming, name)).catch(() => null);
          html = personalizeMeta(html, { name, score, comment: commentFor(score), rec });
        }
        res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
        res.end(html);
      })
      .catch(() => {
        res.writeHead(500);
        res.end('Internal Server Error');
      });
  }

  // 靜態檔案
  let rel;
  try {
    rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 — 這頁跟你的直男朋友一樣，找不到。');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`gay.nth.tw listening on http://${HOST}:${PORT}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => server.close(() => process.exit(0)));
}
