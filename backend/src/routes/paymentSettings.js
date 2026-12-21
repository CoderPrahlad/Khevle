const express = require('express');
const Joi = require('joi');
const QRCode = require('qrcode');
const pool = require('../../config/db');

module.exports = function paymentSettingsRouter(
  requireAdminAuth,
  can
) {
  const router = express.Router();

  const safe = fn => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

  // Admin authentication


  // Super admin only
  router.use((req, res, next) => {
    if (req.admin?.readOnly && req.method==='GET') return next();
    if (!req.admin || req.admin.role !== 'super_admin') {
      return res.status(403).json({
        error: 'Super admin access required'
      });
    }

    next();
  });

  const schema = Joi.object({
    upi_id: Joi.string().trim().max(150).allow('').required(),
    upi_name: Joi.string().trim().max(150).allow('').required(),
    bank_name: Joi.string().trim().max(150).allow('').required(),
    account_holder: Joi.string().trim().max(150).allow('').required(),
    account_number: Joi.string().trim().max(50).allow('').required(),
    ifsc_code: Joi.string().trim().max(20).allow('').required(),
    is_enabled: Joi.boolean().required()
  });

  async function getSettings() {
    const [[row]] = await pool.query(
      `SELECT
         id,
         upi_id,
         upi_name,
         bank_name,
         account_holder,
         account_number,
         ifsc_code,
         is_enabled,
         updated_at
       FROM manual_payment_settings
       WHERE id=1
       LIMIT 1`
    );

    return row || null;
  }

  async function formatSettings(row) {
    if (!row) return null;

    const upiUrl = row.upi_id
      ? 'upi://pay?' +
        new URLSearchParams({
          pa: row.upi_id,
          pn: row.upi_name || 'KHELV CLUB',
          cu: 'INR'
        }).toString()
      : null;

    const qrCode = upiUrl
      ? await QRCode.toDataURL(upiUrl, {
          width: 300,
          margin: 2
        })
      : null;

    return {
      ...row,
      is_enabled: Boolean(row.is_enabled),
      upi_url: upiUrl,
      qr_code: qrCode
    };
  }

  // Get payment settings
  router.get('/', safe(async (req, res) => {
    const row = await getSettings();
    if (req.admin.readOnly) {
      return res.json({settings:row && {bank_name:row.bank_name,is_enabled:Boolean(row.is_enabled),
        updated_at:row.updated_at,account_number:row.account_number?'•••• '+row.account_number.slice(-4):'',upi_id:row.upi_id?'Configured':''}});
    }

    res.json({
      settings: await formatSettings(row)
    });
  }));

  // Update payment settings
  router.put('/', safe(async (req, res) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      convert: true
    });

    if (error) {
      return res.status(400).json({
        error: error.details.map(d => d.message).join(', ')
      });
    }

    const oldSettings = await getSettings();

    await require('../../services/club').transaction(async db=>{
    await db.query(
      `INSERT INTO manual_payment_settings
       (
         id,
         upi_id,
         upi_name,
         bank_name,
         account_holder,
         account_number,
         ifsc_code,
         is_enabled,
         updated_by
       )
       VALUES(1,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE
         upi_id=VALUES(upi_id),
         upi_name=VALUES(upi_name),
         bank_name=VALUES(bank_name),
         account_holder=VALUES(account_holder),
         account_number=VALUES(account_number),
         ifsc_code=VALUES(ifsc_code),
         is_enabled=VALUES(is_enabled),
         updated_by=VALUES(updated_by)`,
      [
        value.upi_id,
        value.upi_name,
        value.bank_name,
        value.account_holder,
        value.account_number,
        value.ifsc_code,
        value.is_enabled ? 1 : 0,
        req.admin.id
      ]
    );

    await db.query(
      `INSERT INTO audit_logs
       (actor_type,actor_id,action,old_value,new_value)
       VALUES('admin',?,'payment_settings.update',?,?)`,
      [
        req.admin.id,
        JSON.stringify({enabled:Boolean(oldSettings?.is_enabled)}),
        JSON.stringify({enabled:value.is_enabled})
      ]
    );

    });
    const updated = await getSettings();

    res.json({
      success: true,
      settings: await formatSettings(updated)
    });
  }));

  return router;
};
