const pool=require('../../config/db');
// One authoritative source per event type. Never expose audit payloads.
module.exports=async since=>{
  const sources=[
    ["Admin", "l.action,COALESCE(a.name,'Unknown admin') actor,IF(l.action LIKE '%failed%','Failed','Recorded') status FROM audit_logs l LEFT JOIN admins a ON a.id=l.actor_id WHERE l.actor_type='admin'"],
    ["Login","'Member sign-in' action,COALESCE(u.nickname,'Unknown member') actor,IF(l.success,'Success','Failed') status FROM login_history l LEFT JOIN users u ON u.id=l.user_id WHERE 1"],
    ["Registration","'Member joined' action,l.nickname actor,'Registered' status FROM users l WHERE 1"],
    ["Deposit","'Payment request' action,u.nickname actor,l.status FROM manual_payment_requests l LEFT JOIN users u ON u.id=l.user_id WHERE 1"],
    ["Withdrawal","'Withdrawal request' action,u.nickname actor,l.status FROM withdrawal_requests l LEFT JOIN users u ON u.id=l.user_id WHERE 1"]
  ];
  const rows=await Promise.all(sources.map(async ([type,sql])=>{
    const [items]=await pool.query('SELECT l.id,l.created_at,'+sql+' AND l.created_at>=? ORDER BY l.created_at DESC,l.id DESC LIMIT 15',[since]);
    return items.map(row=>({...row,type}));
  }));
  return rows.flat().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)||b.id-a.id).slice(0,15);
};