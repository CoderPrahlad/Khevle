const pool=require('../../config/db');
const { verifyAccess } = require('../utils/jwt');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No token' });

  try {
    req.user = verifyAccess(token);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  try {
    const {sub,sid}=req.user;
    if(!sid || req.user.role!=='user') return res.status(401).json({error:'Refresh session'});
    const [[ok]]=await pool.query(`SELECT v.admin_id FROM user_sessions s JOIN users u ON u.id=s.user_id
      LEFT JOIN club_viewers v ON v.user_id=u.id
      LEFT JOIN admins a ON a.id=v.admin_id
      LEFT JOIN admin_roles r ON r.id=a.role_id
      WHERE s.id=? AND u.id=? AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.status='active'
        AND (v.admin_id IS NULL OR (r.name='club_viewer' AND a.status='active'))`,[sid,sub]);
    if(!ok) return res.status(401).json({error:'Sign in again'});
    req.user.viewer = ok.admin_id != null;
    next();
  } catch(e) {next(e);}
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    next();
  });
}

module.exports = { requireAuth, requireAdmin };
