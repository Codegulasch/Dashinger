// Optionales Passwort. Ohne Passwort ist Dashinger im Heimnetz offen, wie PrintDock ohne Konto.
import crypto from 'node:crypto';
const TAGE = 90;
export const verschluesseln = (pw) => { const salz = crypto.randomBytes(16); return salz.toString('hex') + ':' + crypto.scryptSync(pw, salz, 32).toString('hex'); };
export const stimmt = (pw, ablage) => { const [s, h] = ablage.split(':'); return crypto.timingSafeEqual(crypto.scryptSync(String(pw), Buffer.from(s, 'hex'), 32), Buffer.from(h, 'hex')); };
const siegel = (bis, geheimnis) => crypto.createHmac('sha256', geheimnis).update(String(bis)).digest('hex');
export const ausweis = (geheimnis) => { const bis = Date.now() + TAGE * 864e5; return `${bis}.${siegel(bis, geheimnis)}`; };
export function gueltig(cookie, geheimnis) {
  const [bis, sig] = (/(?:^|;\s*)dashinger=([^;]+)/.exec(cookie || '')?.[1] || '').split('.');
  if (!bis || !sig || Number(bis) < Date.now()) return false;
  const soll = Buffer.from(siegel(bis, geheimnis)), ist = Buffer.from(sig);
  return soll.length === ist.length && crypto.timingSafeEqual(soll, ist);
}
export const keks = (wert, sicher) => `dashinger=${wert}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${wert ? TAGE * 86400 : 0}${sicher ? '; Secure' : ''}`;
