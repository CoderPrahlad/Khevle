const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

function panel(folder) {
  const dir = path.resolve(__dirname, '..', folder, 'dist');
  const index = path.join(dir, 'index.html');
  if (!fs.existsSync(index)) throw new Error('Missing '+folder+' build. Run npm run build from the project root.');
  const router = express.Router();
  const assets = path.join(dir, 'assets');
  const files = new Set(fs.existsSync(assets) ? fs.readdirSync(assets) : []);
  router.get(/^\/assets\/([\w.-]+\.(?:js|css))$/, (req,res,next) => {
    const file = req.params[0];
    if (!files.has(file)) return next();
    res.vary('Accept-Encoding');
    if (req.headers.range || !req.headers['accept-encoding']) return next();
    const encoding = req.acceptsEncodings('br','gzip','identity');
    const compressed = file + (encoding === 'br' ? '.br' : '.gz');
    if (!['br','gzip'].includes(encoding) || !files.has(compressed)) return next();
    res.type(path.extname(file)).set('Content-Encoding',encoding);
    if (/-[\w-]{8,}\./.test(file)) res.set('Cache-Control','public, max-age=31536000, immutable');
    res.sendFile(path.join(assets,compressed));
  });
  router.use(express.static(dir, {index:false, redirect:false, setHeaders(res,file) {
    if (path.dirname(file) === path.join(dir, 'assets') && /-[\w-]{8,}\.[a-z0-9]+$/i.test(file)) {
      res.setHeader('Cache-Control','public, max-age=31536000, immutable');
    }
    if (file.endsWith('.html')) res.setHeader('Cache-Control','no-cache');
  }}));
  router.get('*', (req,res) => {
    if (req.path.includes('/.') || req.path.startsWith('/assets/') || path.extname(req.path) || !req.accepts('html')) {
      return res.sendStatus(404);
    }
    res.set('Cache-Control','no-cache').sendFile(index);
  });
  return router;
}

module.exports = function mountWeb(app) {
  app.use('/api', (req,res) => res.status(404).json({error:'Not found'}));
  app.use('/coder', panel('admin'));
  app.use('/', panel('frontend'));
};
