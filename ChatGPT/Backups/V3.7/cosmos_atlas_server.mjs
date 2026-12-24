import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.COSMOS_PORT || 4173);
const allowed = new Map([
  ['cloud.solarsystemscope.com', ['/textures/download/']],
  ['ssi.solarsystemscope.com', ['/textures/download/']],
  ['www.solarsystemscope.com', ['/textures/download/']],
  ['play.solarsystemscope.com', ['/textures/download/']],
  ['maps.jpl.nasa.gov', ['/tmaps/pix/']],
  ['images-assets.nasa.gov', ['/image/']],
]);

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url, `http://127.0.0.1:${port}`);
    if (requestUrl.pathname === '/' || requestUrl.pathname === '/Cosmos%20Atlas.html' || requestUrl.pathname === '/Cosmos Atlas.html') {
      const html = await readFile(path.join(root, 'Cosmos Atlas.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }
    if (requestUrl.pathname !== '/texture') {
      res.writeHead(404); res.end('Not found'); return;
    }
    const upstreamUrl = new URL(requestUrl.searchParams.get('url') || '');
    const prefixes = allowed.get(upstreamUrl.hostname);
    if (upstreamUrl.protocol !== 'https:' || !prefixes?.some(prefix => upstreamUrl.pathname.startsWith(prefix))) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Texture source is not on the approved allowlist'); return;
    }
    const upstream = await fetch(upstreamUrl, { redirect: 'error', signal: AbortSignal.timeout(25000) });
    if (!upstream.ok) {
      res.writeHead(upstream.status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(`Texture host returned HTTP ${upstream.status}`); return;
    }
    const type = upstream.headers.get('content-type') || 'application/octet-stream';
    if (!type.startsWith('image/')) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Expected an image but source returned ${type}`); return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    for await (const chunk of upstream.body) res.write(chunk);
    res.end();
  } catch (error) {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`Texture relay error: ${error.message}`);
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Cosmos Atlas: http://127.0.0.1:${port}/`);
  console.log('Texture maps are fetched live from their approved online hosts; they are not saved locally.');
});
