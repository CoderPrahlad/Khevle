const day = column => "DATE_FORMAT(CONVERT_TZ("+column+",'+00:00','+05:30'),'%Y-%m-%d')";
module.exports = async function dashboardStats(query,today) {
  const week = Array.from({length:7},(_,i)=>new Date(Date.parse(today)-(6-i)*86400000).toISOString().slice(0,10));
  const since = new Date(week[0]+'T00:00:00+05:30');
  const months = Array.from({length:6},(_,i)=>{
    const date = new Date(today.slice(0,7)+'-01');
    date.setUTCMonth(date.getUTCMonth()+i-5);
    return date.toISOString().slice(0,7);
  });
  const growth = await query(`SELECT LEFT(${day('created_at')},7) monthKey,COUNT(*) registrations
    FROM users WHERE created_at>=? GROUP BY monthKey`,[new Date(months[0]+'-01T00:00:00+05:30')]);
  const paid = "status IN ('completed','paid','successful','success')";
  const [totals] = await query(`SELECT
    (SELECT SUM(balance) FROM wallets) AS balance,
    (SELECT SUM(amount) FROM manual_payment_requests WHERE status='pending') pendingAmount,
    (SELECT SUM(amount) FROM manual_payment_requests WHERE status='approved') approvedAmount,
    (SELECT COUNT(*) FROM withdrawal_requests WHERE status IN ('pending','approved','processing')) requests,
    (SELECT SUM(amount) FROM withdrawal_requests WHERE ${paid}) withdrawn`);
  const ledger = await query(`SELECT ${day('created_at')} day,
    SUM(IF(type='bet' AND direction='debit',amount,0)) bets,
    SUM(IF(type='win' AND direction='credit',amount,0)) wins
    FROM wallet_ledger WHERE bucket='main' AND created_at>=? AND type IN ('bet','win') GROUP BY day`,[since]);
  const deposits = await query(`SELECT ${day('reviewed_at')} day,SUM(amount) deposits
    FROM manual_payment_requests WHERE status='approved' AND reviewed_at>=? GROUP BY day`,[since]);
  const withdrawals = await query(`SELECT ${day('reviewed_at')} day,SUM(amount) withdrawals
    FROM withdrawal_requests WHERE ${paid} AND reviewed_at>=? GROUP BY day`,[since]);
  const daily = week.map(date=>{
    const value = (rows,key)=>Number(rows.find(row=>row.day===date)?.[key] || 0);
    const bets=value(ledger,'bets'), wins=value(ledger,'wins');
    return {day:date,bets,wins,profit:Math.round(bets*100-wins*100)/100,
      deposits:value(deposits,'deposits'),withdrawals:value(withdrawals,'withdrawals')};
  });
  return {daily,monthly:months.map(month=>({month,registrations:Number(growth.find(r=>r.monthKey===month)?.registrations || 0)})),
    totals:Object.fromEntries(Object.entries(totals).map(([key,value])=>[key,Number(value || 0)]))};
};
