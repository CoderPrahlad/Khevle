module.exports=async function migrateWithdrawals(db) {
  const [columns]=await db.query('SHOW COLUMNS FROM withdrawal_requests');
  const missing=['trc20_address CHAR(34) CHARACTER SET ascii COLLATE ascii_bin NULL','usdt_amount DECIMAL(12,6) NULL']
    .filter(field=>!columns.some(c=>c.Field===field.split(' ')[0]));
  if(missing.length) await db.query('ALTER TABLE withdrawal_requests '+missing.map(f=>'ADD COLUMN '+f).join(', '));
};
