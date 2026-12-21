const pool = require('../../config/db');
const {wrap,reject,transaction} = require('../../services/club');
const {productionReady} = require('../../services/paymentPolicy');
const {createHash} = require('node:crypto');
const sharp = require('sharp');
const QR = require('qrcode');
const key = 'payments.trc20.address';

function validAddress(address) {
  if (typeof address !== 'string' || !/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)) return false;
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let n = 0n;
  for (const c of address) n = n*58n + BigInt(alphabet.indexOf(c));
  const bytes = Buffer.from(n.toString(16).padStart(50,'0'),'hex');
  const hash = data => createHash('sha256').update(data).digest();
  return bytes[0] === 65 && hash(hash(bytes.subarray(0,21))).subarray(0,4).equals(bytes.subarray(21));
}

exports.validAddress = validAddress;

async function read(db=pool) {
  const [[row]] = await db.query('SELECT setting_value FROM site_settings WHERE setting_key=?',[key]);
  return row?.setting_value || '';
}

async function receivingAddress(req) {
  if (req.user.viewer || !await productionReady(pool)) reject(403,'Payments unavailable.');
  const [[settings]] = await pool.query('SELECT is_enabled FROM manual_payment_settings WHERE id=1');
  const address = await read();
  if (!settings?.is_enabled || !validAddress(address)) reject(503,'TRC20 deposits are currently unavailable.');
  return address;
}

exports.member = wrap(async(req,res)=>{
  const address = await receivingAddress(req);
  res.json({address,qr:await QR.toDataURL(address,{width:320,margin:4})});
});

exports.submit = wrap(async(req,res)=>{
  const {quantity,address,reference,image} = req.body || {};
  if (typeof quantity !== 'string' || !/^\d{1,6}(\.\d{1,2})?$/.test(quantity) ||
      Number(quantity)<10 || Number(quantity)>100000) reject(400,'Enter 10 to 100,000 USDT.');
  const ref = typeof reference === 'string' ? reference.trim() : '';
  if (!ref || ref.length > 64) reject(400,'Enter a payment reference of up to 64 characters.');
  if (typeof image !== 'string' || image.length>900000 ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image)) reject(400,'Attach a valid payment screenshot.');
  if (address !== await receivingAddress(req)) reject(409,'Receiving address changed. Contact support before submitting.');
  let screenshot;
  try {
    const photo = sharp(Buffer.from(image.split(',')[1],'base64'),{limitInputPixels:4000000});
    if ((await photo.metadata()).format !== 'jpeg') throw Error();
    screenshot = await photo.resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).jpeg({quality:85}).toBuffer();
  } catch { reject(400,'Invalid screenshot.'); }
  const amount = (Math.round(Math.round(Number(quantity)*100)*9210/100)/100).toFixed(2);
  const user = req.user.sub;
  try {
    const id = await transaction(async db=>{
      const [[active]] = await db.query("SELECT id FROM users WHERE id=? AND status='active'",[user]);
      if (!active) reject(403,'Account inactive.');
      const [row] = await db.query("INSERT INTO manual_payment_requests(user_id,amount,utr,status) VALUES(?,?,?,'pending')",
        [user,amount,ref]);
      await db.query('INSERT INTO trc20_receipts(request_id,quantity,address,screenshot) VALUES(?,?,?,?)',
        [row.insertId,quantity,address,screenshot]);
      await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_type,entity_id) VALUES('user',?,'deposit.submitted','manual_payment_request',?)",[user,row.insertId]);
      return row.insertId;
    });
    res.status(201).json({id,amount,status:'pending'});
  } catch(e) {
    if (e.code==='ER_DUP_ENTRY') reject(409,'Transaction ID already submitted.');
    throw e;
  }
});

exports.proof = wrap(async(req,res)=>{
  if(req.admin.readOnly) reject(403,'Access denied.');
  const [[row]] = await pool.query('SELECT screenshot FROM trc20_receipts WHERE request_id=?',[req.params.id]);
  if(!row) reject(404,'Receipt not found.');
  res.set('Cache-Control','no-store').json({image:'data:image/jpeg;base64,'+row.screenshot.toString('base64')});
});
exports.admin=wrap(async(req,res)=>{
  if(req.admin.role!=='super_admin'&&!req.admin.readOnly)reject(403,'Access denied.');
  res.json({address:await read()});
});
exports.save=wrap(async(req,res)=>{
  if(req.admin.role!=='super_admin')reject(403,'Super Admin only.');
  const address=req.body?.address;
  if(typeof address!=='string'||(address&&!validAddress(address)))
    reject(400,'Enter a valid TRON address starting with T or clear the field.');
  await transaction(async db=>{
    await db.query(`INSERT INTO site_settings(setting_key,setting_value,updated_by) VALUES(?,?,?)
      ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value),updated_by=VALUES(updated_by)`,
      [key,address,req.admin.id]);
    await db.query("INSERT INTO audit_logs(actor_type,actor_id,action) VALUES('admin',?,'usdt.address.update')",[req.admin.id]);
  });
  res.json({address});
});