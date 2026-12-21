const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const mount = require('./web');

test('single-domain SPA routes, assets and API isolation', async t=>{
  const app = express();
  app.get('/api/health', (req,res)=>res.json({status:'ok'}));
  mount(app);
  const server=app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(()=>server.close());
  const get=path=>fetch('http://127.0.0.1:'+server.address().port+path,{redirect:'error'});
  for(const path of ['/','/wallet','/game/wingo','/coder','/coder/','/coder/settings']){
    const response=await get(path);
    assert.equal(response.status,200,path);
    const html=await response.text();
    const admin=path.startsWith('/coder');
    assert.ok(html.includes(admin?'<title>Khelv Club Admin</title>':'<title>Khelv Club</title>'));
    const icon = admin ? '/coder/khelv.svg' : '/khelv.svg';
    assert.ok(html.includes('href="'+icon+'"'));
    assert.match((await get(icon)).headers.get('content-type'),/image\/svg/);
    const assets=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)];
    assert.ok(assets.length>=2);
    for(const [,url] of assets){
      assert.ok(url.startsWith(admin?'/coder/assets/':'/assets/'),url);
      const asset=await get(url);
      assert.equal(asset.status,200);
      assert.match(asset.headers.get('content-type'),/javascript|css/);
      assert.match(asset.headers.get('cache-control'),/immutable/);
      const decoded=Buffer.from(await asset.arrayBuffer());
      if (path==='/' || path==='/coder') {
        const raw=await fetch(asset.url,{headers:{'Accept-Encoding':'identity'}});
        assert.equal(raw.headers.get('content-encoding'),null);
        assert.deepEqual(decoded,Buffer.from(await raw.arrayBuffer()));
        for (const encoding of ['br','gzip']) {
          const packed=await fetch(asset.url,{headers:{'Accept-Encoding':encoding}});
          assert.match(packed.headers.get('vary'),/Accept-Encoding/i);
          assert.equal(packed.headers.get('content-encoding'),encoding);
          assert.ok(Number(packed.headers.get('content-length'))<decoded.length);
          assert.deepEqual(Buffer.from(await packed.arrayBuffer()),decoded);
        }
      }
    }
  }
  assert.equal((await (await get('/api/health')).json()).status,'ok');
  for(const path of ['/api/unknown','/assets/missing.js','/coder/assets/missing.js','/.env']){
    assert.equal((await get(path)).status,404,path);
  }
});
