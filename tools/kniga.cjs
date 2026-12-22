// Atslēdz vai aizslēdz šifrēto saturu lokāli. Paroli ņem no BOOK_PASS, tā nekad nav failā.
//   BOOK_PASS=… node tools/kniga.cjs atslegt  kniga.enc saturs.html
//   BOOK_PASS=… node tools/kniga.cjs aizslegt saturs.html kniga.enc
// saturs.html satur īstus vārdus un bildes: to nedrīkst pievienot repozitorijam.
const fs = require('node:fs'), c = require('node:crypto');
const [, , what, from, to] = process.argv, pass = process.env.BOOK_PASS;
if (!pass || !from || !to || !['atslegt', 'aizslegt'].includes(what)) { console.error('BOOK_PASS=… node tools/kniga.cjs atslegt|aizslegt no uz'); process.exit(1); }
const key = salt => c.pbkdf2Sync(pass, salt, 600000, 32, 'sha256'), raw = fs.readFileSync(from);
if (what === 'aizslegt') {
  const salt = c.randomBytes(16), iv = c.randomBytes(12), x = c.createCipheriv('aes-256-gcm', key(salt), iv);
  fs.writeFileSync(to, Buffer.concat([Buffer.from('DZG1'), salt, iv, x.update(raw), x.final(), x.getAuthTag()]));
} else {
  if (raw.subarray(0, 4).toString() !== 'DZG1') throw Error('Nav DZG1 fails');
  const x = c.createDecipheriv('aes-256-gcm', key(raw.subarray(4, 20)), raw.subarray(20, 32));
  x.setAuthTag(raw.subarray(-16)); fs.writeFileSync(to, Buffer.concat([x.update(raw.subarray(32, -16)), x.final()]));
}
