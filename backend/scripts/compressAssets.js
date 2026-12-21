const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

for (const panel of ['frontend','admin']) {
  const dir = path.resolve(__dirname, '../..', panel, 'dist/assets');
  for (const file of fs.readdirSync(dir)) {
    if (!/\.(js|css)$/.test(file)) continue;
    const target = path.join(dir,file);
    const data = fs.readFileSync(target);
    if (data.length < 1024) continue;
    fs.writeFileSync(target+'.gz', zlib.gzipSync(data,{level:9}));
    fs.writeFileSync(target+'.br', zlib.brotliCompressSync(data,{
      params:{[zlib.constants.BROTLI_PARAM_QUALITY]: 8}
    }));
  }
}
