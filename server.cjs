const http = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { createHash, timingSafeEqual } = require('node:crypto');
const { gzipSync } = require('node:zlib');

const unlockAt = Date.parse('2026-12-25T00:00:00-04:00');
const publicFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/script.js', ['script.js', 'text/javascript; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
  ['/vista-previa.jpg', ['vista-previa.jpg', 'image/jpeg']]
]);

function createServer({
  development = false,
  now = Date.now,
  keyHash = process.env.SECRET_KEY_SHA256,
  letterFile = process.env.SECRET_LETTER_FILE || path.join(__dirname, 'private', 'secret-letter.json'),
  publicOrigin = process.env.PUBLIC_ORIGIN
} = {}) {
  const expected = /^[a-f\d]{64}$/i.test(keyHash || '') ? Buffer.from(keyHash, 'hex') : null;
  if (publicOrigin) {
    publicOrigin = publicOrigin.replace(/\/$/, '');
    const url = new URL(publicOrigin);
    if (url.protocol !== 'https:' || url.origin !== publicOrigin) throw new Error('PUBLIC_ORIGIN debe ser un origen HTTPS.');
  }
  const assets = new Map();

  async function prepareAsset(name, type) {
    let data = await readFile(path.join(__dirname, name));
    let csp;
    if (name === 'index.html') {
      let html = data.toString('utf8').replace(/\r\n?/g, '\n');
      if (development) {
        html = html.replace('</head>', '  <script defer src="dev-controls.js"></script>\n</head>');
      }
      if (publicOrigin) {
        html = html.replace('./vista-previa.jpg', `${publicOrigin}/vista-previa.jpg`)
          .replace('<meta property="og:type"', `<meta property="og:url" content="${publicOrigin}/">\n  <meta property="og:type"`);
      }
      const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
        .map(([, source]) => `'sha256-${createHash('sha256').update(source).digest('base64')}'`);
      csp = `default-src 'none'; script-src 'self' ${inline.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`;
      data = Buffer.from(html);
    }
    if (name === 'script.js' && development) {
      data = Buffer.from(data.toString('utf8').replace('const DEV_MODE = false;', 'const DEV_MODE = true;'));
    }
    return { data, csp, gzip: type.startsWith('text/') ? gzipSync(data) : null };
  }

  return http.createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Cache-Control', 'no-store');
    const json = (status, value) => {
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(value));
    };
    try {
      const route = new URL(request.url, 'http://localhost').pathname;
      if (route === '/healthz' && request.method === 'GET') return json(200, { ok: true });
      const local = request.socket.remoteAddress === '127.0.0.1'
        && /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(request.headers.host || '');
      const requiresHttps = publicOrigin && !development;
      if (requiresHttps && request.headers['x-forwarded-proto'] !== 'https') {
        response.writeHead(308, { Location: new URL(publicOrigin + route).href });
        return response.end();
      }
      if (requiresHttps) response.setHeader('Strict-Transport-Security', 'max-age=31536000');
      const asset = publicFiles.get(route)
        || (route === '/dev-controls.js' && development && local ? ['dev-controls.js', 'text/javascript; charset=utf-8'] : null);
      if (request.method !== 'GET' && !(asset && request.method === 'HEAD')) {
        response.setHeader('Allow', asset ? 'GET, HEAD' : 'GET');
        return json(405, { error: 'method' });
      }
      if (route === '/api/secret/status') {
        const remainingMs = Math.max(0, unlockAt - now());
        return json(200, { unlocked: remainingMs === 0, remainingMs });
      }

      if (route === '/api/secret/letter' || (route === '/api/dev/secret/letter' && development && local)) {
        if (route === '/api/secret/letter' && now() < unlockAt) {
          return json(403, { error: 'locked' });
        }
        if (route === '/api/secret/letter') {
          const credential = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.authorization || '');
          if (!expected || !credential || !timingSafeEqual(expected, createHash('sha256').update(credential[1]).digest())) {
            return json(401, { error: 'private-access' });
          }
        }
        const payload = await readFile(letterFile, 'utf8');
        return json(200, JSON.parse(payload));
      }

      if (!asset) return json(404, { error: 'not-found' });
      const [name, type] = asset;
      if (!development && !assets.has(name)) assets.set(name, prepareAsset(name, type));
      const { data, csp, gzip } = await (development ? prepareAsset(name, type) : assets.get(name));
      if (csp) response.setHeader('Content-Security-Policy', csp);
      let body = data;
      if (gzip) {
        response.setHeader('Vary', 'Accept-Encoding');
        if (/(?:^|,)\s*gzip\s*(?:,|$)/i.test(request.headers['accept-encoding'] || '')) {
          response.setHeader('Content-Encoding', 'gzip');
          body = gzip;
        }
      }
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      json(500, { error: 'unavailable' });
    }
  });
}

if (require.main === module) {
  const development = process.argv.includes('--dev');
  if (development && process.env.NODE_ENV === 'production') {
    throw new Error('El modo de desarrollo está deshabilitado con NODE_ENV=production.');
  }
  const host = development ? '127.0.0.1' : (process.env.HOST || '127.0.0.1');
  if (!development && !['127.0.0.1', '::1'].includes(host) && !process.env.PUBLIC_ORIGIN) {
    throw new Error('Configura PUBLIC_ORIGIN antes de escuchar fuera de loopback.');
  }
  const port = Number(process.env.PORT || 8080);
  createServer({ development }).listen(port, host, () => {
    console.log(`El Regalo de Medianoche: http://${host}:${port} (${development ? 'desarrollo local' : 'producción'})`);
  });
}

module.exports = { createServer };
