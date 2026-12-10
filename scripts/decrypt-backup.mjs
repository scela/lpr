// Opens a backup of the gestionale (data/backup/lpr-backup.json, made weekly by the db-backup function).
// Usage (Terminal, in the repo folder):
//   BACKUP_PASSPHRASE='the passphrase' node scripts/decrypt-backup.mjs [file] > backup.json
// The output holds personal data (emails): never commit it or share it.
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { webcrypto as crypto } from "node:crypto";

const file = process.argv[2] ?? "data/backup/lpr-backup.json";
const pass = process.env.BACKUP_PASSPHRASE;
if (!pass) { console.error("Set BACKUP_PASSPHRASE first."); process.exit(1); }
const b = JSON.parse(await readFile(file, "utf8"));
if (b.format !== "lpr-backup-1") { console.error("Unknown backup format."); process.exit(1); }
const buf = s => Buffer.from(s, "base64");
const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: buf(b.kdf.salt), iterations: b.kdf.iterations },
  base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
let gz;
try { gz = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf(b.iv) }, key, buf(b.data)); }
catch { console.error("Wrong passphrase (or damaged file)."); process.exit(1); }
process.stdout.write(gunzipSync(Buffer.from(gz)));
console.error(`Backup of ${b.created}: ${Object.entries(b.counts).map(([k, n]) => `${k} ${n}`).join(", ")}`);
