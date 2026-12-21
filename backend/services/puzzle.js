const {randomInt,randomUUID} = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');

const folder = path.join(__dirname,'../puzzle-images');
const photos = fs.readdirSync(folder).filter(name=>name.endsWith('.jpg'));
const challenges = new Map();
const width = 500, height = 310, size = 76;
const shape = 'M3 18H22C14 -2 47 -2 39 18H57V35C78 26 78 59 57 51V72H39C47 52 14 52 22 72H3V52C22 59 22 26 3 35Z';
const svg = (w,h,body) => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+body+'</svg>');

function issue(action,x) {
  const now = Date.now();
  for (const [id,item] of challenges) {
    if (item.expires > now && challenges.size < 3000) break;
    challenges.delete(id);
  }
  const id = randomUUID();
  challenges.set(id,{action,x,expires:now+120000});
  return id;
}

function check(action) {
  return (req,res,next) => {
    const proof = req.body?.puzzle;
    const item = challenges.get(proof?.id);
    if (item) challenges.delete(proof.id);
    if (!item || item.action !== action || item.expires <= Date.now() ||
        !Number.isInteger(proof.x) || Math.abs(item.x-proof.x)>20) {
      return res.status(400).json({code:'PUZZLE',error:'Puzzle missed or expired. Please try again.'});
    }
    delete req.body.puzzle;
    next();
  };
}

async function generate(action,previous) {
  const choices = photos.filter((_,i)=>i !== Number(previous));
  const photo = choices[randomInt(choices.length)];
  const x = randomInt(112,width-size-7), y = randomInt(14,height-size-10);
  const zoom = randomInt(540,675);
  const image = await sharp(path.join(folder,photo)).resize(zoom, Math.ceil(zoom*.62))
    .extract({left:randomInt(zoom-width),top:randomInt(Math.ceil(zoom*.62)-height),width,height})
    .removeAlpha().raw().toBuffer({resolveWithObject:true});
  const base = () => sharp(image.data,{raw:image.info});
  const mask = svg(size,size,'<path fill="white" d="'+shape+'"/>');
  const edge = svg(size,size,'<path fill="none" stroke="white" stroke-width="2" d="'+shape+'"/>');
  const hole = svg(size,size,'<path fill="#031125" fill-opacity=".78" stroke="#ffffff88" d="'+shape+'"/>');
  const [board,piece] = await Promise.all([
    base().composite([{input:hole,left:x,top:y}]).jpeg({quality:85}).toBuffer(),
    base().extract({left:x,top:y,width:size,height:size}).ensureAlpha()
      .composite([{input:mask,blend:'dest-in'},{input:edge}]).png().toBuffer()
  ]);
  return {id:issue(action,x),photo:photos.indexOf(photo),width,height,size,y,
    board:'data:image/jpeg;base64,'+board.toString('base64'),
    piece:'data:image/png;base64,'+piece.toString('base64')};
}

module.exports = {generate,check,issue};
