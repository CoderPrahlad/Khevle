// Dev mode: OTP terminal mein print hoti hai.
// Production mein: SMS provider yahan plug karenge.
const otpStore = new Map(); // phone -> { otp, expires }

function generateOtp() {
  return String(require('crypto').randomInt(100000,1000000));
}

function saveOtp(phone, otp) {
  otpStore.set(phone, { otp, attempts:0, expires: Date.now() + 5 * 60 * 1000 }); // 5 min
}

function verifyOtp(phone, otp) {
  const entry = otpStore.get(phone);
  if (!entry) return { ok: false, reason: 'OTP not found or expired' };
  if (Date.now() > entry.expires) {
    otpStore.delete(phone);
    return { ok: false, reason: 'OTP expired' };
  }
  if (entry.otp !== otp) {
    if(++entry.attempts>=5) otpStore.delete(phone);
    return { ok:false,reason:'Invalid OTP' };
  }
  otpStore.delete(phone);
  return { ok: true };
}

async function sendOtp(phone, otp) {
  // TODO: replace with real SMS provider
  console.log(`\n[OTP DEV] Phone: ${phone}  OTP: ${otp}\n`);
}

module.exports = { generateOtp, saveOtp, verifyOtp, sendOtp };
