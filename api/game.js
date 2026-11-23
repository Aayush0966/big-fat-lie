const makeHandler = require('../lib/handler');
// Generic fallback (local dev server uses ?action=). On Vercel each
// /api/<action> URL is served by its own pinned function file instead.
module.exports = makeHandler(null);
