// Weekly backup of the gestionale: every table of the public schema plus the list of accounts,
// gzipped and ENCRYPTED (AES-256-GCM, key from the passphrase in the BACKUP_PASSPHRASE secret,
// PBKDF2-SHA256). The answer is safe to publish: without the passphrase it is unreadable.
// Called by scripts/fetch-data.mjs (GitHub Action), which saves it as data/backup/lpr-backup.json.
// Restore: node scripts/decrypt-backup.mjs (see that file).
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PASS = Deno.env.get("BACKUP_PASSPHRASE") ?? "";
const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };
const TABLES = ["stores", "seasons", "events", "results", "players", "player_claims", "archetypes", "admins", "store_members",
  "posts", "reports", "rsvps", "access_requests", "site_content"];
const ITER = 600_000;

async function get(url: string, headers: Record<string, string> = {}) {
  const res = await fetch(url, { headers: { ...H, ...headers } });
  if (!res.ok) throw new Error(`${url.split("?")[0]}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}
async function table(name: string) {
  const out: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await get(`${URL_}/rest/v1/${name}?select=*`, { Range: `${from}-${from + 999}`, "Range-Unit": "items" });
    out.push(...page); if (page.length < 1000) return out;
  }
}
async function accounts() {
  const out: unknown[] = [];
  for (let page = 1; ; page++) {
    const { users } = await get(`${URL_}/auth/v1/admin/users?page=${page}&per_page=500`);
    out.push(...users.map((u: any) => ({ id: u.id, email: u.email, created_at: u.created_at, email_confirmed_at: u.email_confirmed_at,
      last_sign_in_at: u.last_sign_in_at, user_metadata: u.user_metadata })));
    if (users.length < 500) return out;
  }
}
const b64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

Deno.serve(async () => {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  try {
    if (PASS.length < 16) return reply({ ok: false, error: "BACKUP_PASSPHRASE secret missing or shorter than 16 characters" }, 503);
    const tables: Record<string, unknown[]> = {};
    for (const t of TABLES) tables[t] = await table(t);
    const created = new Date().toISOString();
    const plain = new TextEncoder().encode(JSON.stringify({ created, tables, accounts: await accounts() }));
    const gz = new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(PASS), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, gz));
    const counts = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]));
    return reply({ ok: true, format: "lpr-backup-1", created, counts, kdf: { name: "PBKDF2-SHA256", iterations: ITER, salt: b64(salt) },
      cipher: "AES-256-GCM", iv: b64(iv), data: b64(data) });
  } catch (e) {
    return reply({ ok: false, error: String((e as Error).message ?? e) }, 500);
  }
});
