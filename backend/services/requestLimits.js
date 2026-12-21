const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const {createHmac,randomBytes} = require('node:crypto');

const salt = randomBytes(32);
const defaults = {windowMs:60000, standardHeaders:true, legacyHeaders:false};

// Keep identifiers out of the limiter store. Passwords never enter the key.
function login(field, max) {
  const message = {error:'Too many login attempts. Try again in a minute.'};
  const network = rateLimit({
    ...defaults, max:max*4, message,
    // Only failed attempts reaching authentication count against the network.
    skipSuccessfulRequests:true,
    requestWasSuccessful:(_req,res)=>res.statusCode < 400 || res.statusCode === 429 || res.statusCode >= 500
  });
  const account = rateLimit({
    ...defaults, max, message,
    keyGenerator(req) {
      const value = req.body?.[field];
      const id = typeof value === 'string' && value.length <= 190 ? value.trim().toLowerCase() : '';
      return req.ip + ':' + createHmac('sha256',salt).update(id).digest('hex');
    }
  });
  return [network,account];
}

// A browser can refresh a challenge without spending the entire network budget.
// The independent IP cap still applies even if the client changes its key.
const puzzle = [
  rateLimit({...defaults,max:40,skipSuccessfulRequests:true,
    requestWasSuccessful:(_req,res)=>res.statusCode===429}),
  rateLimit({...defaults,max:16,keyGenerator(req){
    const key=req.get('X-Puzzle-Client') || '';
    return req.ip+':'+(/^[a-f0-9]{32}$/.test(key)?key:'legacy');
  }})
];

function apiKey(req) {
  const admin = /^\/admin(?:\/|$)/i.test(req.path);
  const cookie = admin && req.get('X-Admin-Panel') === '1' &&
    req.headers.cookie?.match(/(?:^|; *)clubStaff=([^;]+)/)?.[1];
  const token = (req.headers.authorization || cookie || '').replace(/^Bearer /, '');
  const secret = process.env.JWT_ACCESS_SECRET;
  if (secret && token && token.length <= 4096) {
    try {
      const payload = jwt.verify(token,admin ? secret+':admin' : secret,{algorithms:['HS256']});
      if (payload.sid && payload.sub && (admin || payload.role === 'user')) {
        return (admin ? 'admin:' : 'user:') + payload.sub;
      }
    } catch { /* Invalid tokens share the anonymous budget. */ }
  }
  return 'anonymous:'+req.ip;
}

const api = rateLimit({
  ...defaults,max:120,keyGenerator:apiKey,
  // These routes have their own account and network limits.
  skip:req=>(req.method==='POST' && /^\/(auth|admin)\/login\/?$/i.test(req.path)) ||
    (['GET','HEAD'].includes(req.method) && /^\/auth\/puzzle\/?$/i.test(req.path))
});
module.exports={api,login,puzzle};
