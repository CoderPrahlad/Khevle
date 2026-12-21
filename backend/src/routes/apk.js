const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {pipeline}=require('node:stream/promises');
const exec=require('node:util').promisify(require('node:child_process').execFile);
const pool=require('../../config/db');
const {wrap,transaction,reject}=require('../../services/club');
const root=path.resolve(process.env.CLUB_APK_DIR||path.join(__dirname,'../../uploads/android'));
const limit=100*1024*1024;
const key='club.android.release';
const filename=hash=>path.join(root,hash+'.apk');

async function current(db=pool,lock=false){
  const [[row]]=await db.query('SELECT setting_value FROM site_settings WHERE setting_key=?'+(lock?' FOR UPDATE':''),[key]);
  if(!row)return null;
  const release=JSON.parse(row.setting_value);
  if(!/^[a-f0-9]{64}$/.test(release.hash))reject(503,'Invalid release metadata.');
  return release;
}

async function verify(file){
  const sdk=process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT||path.join(process.env.LOCALAPPDATA||'','Android','Sdk');
  const tools=process.env.ANDROID_BUILD_TOOLS||path.join(sdk,'build-tools','36.0.0');
  const jar=path.join(tools,'lib','apksigner.jar');
  const aapt=path.join(tools,process.platform==='win32'?'aapt.exe':'aapt');
  if(!fs.existsSync(jar)||!fs.existsSync(aapt))reject(503,'Install Android Build Tools or set ANDROID_BUILD_TOOLS on the server.');
  const options={timeout:30000,windowsHide:true,maxBuffer:2*1024*1024};
  let signature,manifest;
  try{
    signature=(await exec('java',['-Xmx256m','-jar',jar,'verify','--print-certs',file],options)).stdout;
    manifest=(await exec(aapt,['dump','badging',file],options)).stdout;
  }catch(err){
    if(err.code==='ENOENT')reject(503,'Java or Android Build Tools unavailable.');
    reject(400,'Choose a valid signed Android APK.');
  }
  const signer=signature.match(/Signer #1 certificate SHA-256 digest: ([a-f0-9]{64})/i)?.[1];
  const app=manifest.match(/^package: name='([^']+)' versionCode='(\d+)' versionName='([^']*)'/m);
  if(!signer||!app||/Signer #2 certificate/.test(signature)||/split='/m.test(manifest.split('\n')[0]))reject(400,'Choose a standalone, signed APK.');
  return {signer,packageName:app[1],versionCode:app[2],version:app[3]};
}

exports.info=wrap(async(req,res)=>{
  if(req.admin.role!=='super_admin'&&!req.admin.readOnly)reject(403,'Access denied.');
  res.json({release:await current()});
});
exports.publish=wrap(async(req,res)=>{
  if(req.admin.role!=='super_admin')reject(403,'Super Admin only.');
  if(!req.is('application/vnd.android.package-archive'))reject(415,'APK required.');
  const size=Number(req.headers['content-length']);
  if(!Number.isSafeInteger(size)||size<1||size>limit)reject(413,'Choose an APK up to 100 MB.');
  await fs.promises.mkdir(root,{recursive:true});
  const temp=path.join(root,crypto.randomUUID()+'.part.apk');
  try{
    const sha=crypto.createHash('sha256');
    await pipeline(req,async function*(source){
      for await(const chunk of source){sha.update(chunk);yield chunk;}
    },fs.createWriteStream(temp,{flags:'wx',mode:0o600}));
    const release={...await verify(temp),hash:sha.digest('hex'),size,publishedAt:new Date().toISOString()};
    await transaction(async db=>{
      const previous=await current(db,true);
      if(previous&&(previous.signer!==release.signer||previous.packageName!==release.packageName))
        reject(409,'Package name and signing certificate must match the published app.');
      if(previous&&Number(previous.versionCode)>Number(release.versionCode))reject(409,'Cannot publish an older version.');
      if(previous?.hash===release.hash&&fs.existsSync(filename(release.hash)))return;
      await fs.promises.rename(temp,filename(release.hash));
      await db.query(`INSERT INTO site_settings(setting_key,setting_value,updated_by) VALUES(?,?,?)
        ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value),updated_by=VALUES(updated_by)`,
        [key,JSON.stringify(release),req.admin.id]);
      await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,new_value) VALUES('admin',?,'apk.publish',?)",
        [req.admin.id,JSON.stringify(release)]);
    });
    res.json({release});
  }finally{await fs.promises.rm(temp,{force:true});}
});
exports.download=wrap(async(req,res)=>{
  const release=await current();
  if(!release||!fs.existsSync(filename(release.hash)))reject(404,'No APK published.');
  res.set({'Cache-Control':'no-store','Content-Type':'application/vnd.android.package-archive','X-Content-Type-Options':'nosniff'});
  res.download(filename(release.hash),'KHELV-CLUB.apk');
});