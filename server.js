// Local dev server. Production runs on Vercel (api/game.js + public/);
// this file just adapts the same handler to a plain Node http server so
// `npm start` still works on your own machine/network.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = process.env.PORT || 3000, PUB = path.join(__dirname, 'public');
const handler = require('./api/game');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const ip = () => { for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family == 'IPv4' && !a.internal) return a.address; return 'localhost' };

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    res.status = code => { res.statusCode = code; return res; };
    res.json = obj => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
    req.url = `/api/game?action=${u.pathname.slice(5)}&${u.searchParams}`;
    return handler(req, res);
  }
  const f = u.pathname == '/' ? 'index.html' : u.pathname.slice(1);
  const fp = path.join(PUB, path.normalize(f));
  if (!fp.startsWith(PUB) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
}).listen(PORT, () => console.log(`Big Fat Lie is running locally. Open http://${ip()}:${PORT} and host a game.`));
