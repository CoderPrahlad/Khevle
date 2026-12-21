module.exports=async db=>{
  const [rows]=await db.query("SHOW COLUMNS FROM banners");
  for(const field of ['starts_at','ends_at']){
    if(!rows.some(row=>row.Field===field))await db.query('ALTER TABLE banners ADD COLUMN ?? DATETIME NULL',[field]);
  }
};
