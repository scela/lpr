// Minimal Supabase client (Auth + REST) on plain fetch: no external library.
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js?v=215";

const KEY = "lpr-session";
let session = JSON.parse(localStorage.getItem(KEY) || "null");
const save = s => { session = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* storage blocked: memory only */ } };

async function authCall(grant, body) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${grant}`, {
    method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.msg || "Accesso non riuscito");
  save({ ...data, expires_at: Date.now() / 1000 + data.expires_in });
  return session;
}

export const signIn = (email, password) => authCall("password", { email, password });
export function signOut() { save(null); ["lpr-avatar", "lpr-home", "lpr-me"].forEach(k => localStorage.removeItem(k)); }
export function currentUser() { return session?.user ?? null; }

// Keeps the user signed in "forever": the access token lasts 1 hour and is renewed
// with the refresh token, which Supabase keeps valid as long as it is used.
// Another tab may have renewed it already, so always re-read the stored session first;
// on network errors keep the session (offline is not a logout).
const stored = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
// Some in-app browsers (Google app, Instagram...) do not keep localStorage: then the session
// lives only in memory for this page, instead of being lost at the first upload.
// One refresh at a time: parallel calls share it (a refresh token can be used only once).
let refreshing = null;
async function token() {
  session = stored() ?? session;
  if (!session) return null;
  if (session.expires_at - 60 < Date.now() / 1000) return refreshing ??= refresh().finally(() => { refreshing = null; });
  return session.access_token;
}
// Uploads need a signed-in user: say so plainly instead of sending "Bearer null".
async function userToken() {
  const t = await token();
  if (!t) throw new Error("Sessione scaduta: esci, accedi di nuovo e riprova. Se hai aperto il sito da Instagram o dall'app Google, aprilo in Safari o Chrome.");
  return t;
}
async function refresh() {
  {
    const used = session.refresh_token;
    let res;
    try {
      res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: used }),
      });
    } catch { return null; } // offline: try again next time
    if (res.ok) { const data = await res.json(); save({ ...data, expires_at: Date.now() / 1000 + data.expires_in }); }
    else {
      const now = stored(); // renewed meanwhile by another tab?
      if (now && now.refresh_token !== used) { session = now; return session.access_token; }
      if (res.status >= 400 && res.status < 500) save(null); // really expired or revoked
      return null;
    }
  }
  return session.access_token;
}

// REST call. path like "events?store_id=eq.covo&select=*"
export async function api(path, { method = "GET", body, prefer } = {}) {
  const t = await token();
  const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${t || SUPABASE_KEY}`, "Content-Type": "application/json" };
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    if (res.status === 401 && (!t || /jwt|row-level/i.test(data?.message ?? ""))) throw new Error(SIGNED_OUT);
    if (/row-level security/i.test(data?.message ?? "")) throw new Error("Questo account non ha il permesso di farlo.");
    throw new Error(data?.message || `Errore ${res.status}`);
  }
  return data;
}
export const SIGNED_OUT = "Non risulti più collegato (forse sei uscito o hai cambiato account in un'altra scheda). Ricarica la pagina e rientra.";
// All rows of a list: the server returns at most 1000 rows per request.
export async function apiAll(path) {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const page = await api(`${path}${path.includes("?") ? "&" : "?"}limit=1000&offset=${off}`);
    out.push(...page); if (page.length < 1000) return out;
  }
}
export const rpc = (fn, args) => api(`rpc/${fn}`, { method: "POST", body: args });

// Player self-registration. Supabase may require email confirmation first.
// data: what the person told us at sign-up ({ kind: player|store|staff, name }), kept in user_metadata
// and used at the first access so nothing is asked twice.
export async function signUp(email, password, meta = {}) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/signup?redirect_to=${encodeURIComponent(location.href.split("#")[0])}`, {
    method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, data: meta }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.msg || data.error_description || "Registrazione non riuscita");
  if (data.access_token) save({ ...data, expires_at: Date.now() / 1000 + data.expires_in });
  return { needsConfirmation: !data.access_token };
}

// Reads a picture into a bitmap. HEIC/HEIF (iPhone photos) open natively only in Safari: elsewhere
// they are converted with assets/vendor/heic2any.min.js (MIT), loaded only when needed (~1.3 MB).
const isHeic = f => /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || "");
export const isImageFile = f => f.type.startsWith("image/") || isHeic(f);
let heicLib = null;
export async function readImage(file) {
  if (!isImageFile(file)) throw new Error("Scegli un'immagine");
  try { return await createImageBitmap(file); }
  catch { if (!isHeic(file)) throw new Error("Non riesco a leggere questa immagine: prova con una foto JPG o PNG."); }
  heicLib ??= new Promise((ok, ko) => {
    const s = document.createElement("script"); s.src = new URL("./vendor/heic2any.min.js", import.meta.url).href;
    s.onload = () => ok(window.heic2any); s.onerror = () => { heicLib = null; ko(new Error("Conversione HEIC non disponibile: riprova.")); };
    document.head.append(s);
  });
  try {
    const out = await (await heicLib)({ blob: file, toType: "image/jpeg", quality: 0.92 });
    return await createImageBitmap(Array.isArray(out) ? out[0] : out);
  } catch (err) { throw new Error(err.message?.startsWith("Conversione") ? err.message : "Non riesco a leggere questa foto HEIC: prova a esportarla in JPG."); }
}

// Profile pictures: the person crops them in a dialog, then they are resized in the browser to WebP, uploads to the public
// "avatars" bucket and returns the public URL. folder: "players/<uuid>" or "stores/<id>".
export async function uploadImage(folder, file, width = 400, height = 400) {
  const img = await readImage(file);
  // The person chooses the crop (square pictures get a round guide: photos and logos are shown in circles).
  const { chooseCrop } = await import("./cropper.js?v=215");
  const c = await chooseCrop(img, width, height, { round: width === height });
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d"); ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, width, height);
  const blob = await new Promise(r => canvas.toBlob(r, "image/webp", 0.85));
  const path = `${folder}/${Date.now()}.webp`;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/avatars/${path}`, {
    method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${await userToken()}`, "Content-Type": "image/webp" }, body: blob,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Caricamento non riuscito");
  return `${SUPABASE_URL}/storage/v1/object/public/avatars/${path}`;
}

// Photo or PDF for a post (bucket "posts"). Photos are shrunk to at most 1600 px and saved as webp.
export async function uploadPostFile(folder, file) {
  let blob = file, ext = "pdf", type = "pdf", ct = "application/pdf";
  if (isImageFile(file)) {
    const img = await readImage(file);
    // Transparent margins (PNG without background) are cropped away, keeping a thin border.
    let [sx, sy, sw, sh] = [0, 0, img.width, img.height];
    try {
      const q = Math.min(1, 400 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * q)); c.height = Math.max(1, Math.round(img.height * q));
      const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height);
      const a = g.getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (a[(y * c.width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0 && (x0 > 1 || y0 > 1 || x1 < c.width - 2 || y1 < c.height - 2)) {
        const pad = 0.02 * Math.max(x1 - x0, y1 - y0);
        sx = Math.max(0, (x0 - pad) / q); sy = Math.max(0, (y0 - pad) / q);
        sw = Math.min(img.width, (x1 + 1 + pad) / q) - sx; sh = Math.min(img.height, (y1 + 1 + pad) / q) - sy;
      }
    } catch { /* keep the whole image */ }
    const k = Math.min(1, 1600 / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw * k); canvas.height = Math.round(sh * k);
    canvas.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    blob = await new Promise(r => canvas.toBlob(r, "image/webp", 0.85)); ext = "webp"; type = "image"; ct = "image/webp";
  } else if (file.type !== "application/pdf") throw new Error("Solo foto o PDF");
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/posts/${path}`, {
    method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${await userToken()}`, "Content-Type": ct }, body: blob,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || `Caricamento di ${file.name} non riuscito`);
  return { url: `${SUPABASE_URL}/storage/v1/object/public/posts/${path}`, type, name: file.name };
}
// Password reset: Supabase emails a link back to this page with #access_token=...&type=recovery.
export async function requestPasswordReset(email, back = location.href.split("#")[0]) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/recover?redirect_to=${encodeURIComponent(back)}`, {
    method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email }),
  });
  if (!res.ok && res.status !== 429) throw new Error("Invio non riuscito, riprova tra poco");
  if (res.status === 429) throw new Error("Troppe richieste: aspetta qualche minuto e riprova");
}
// Signs in with the tokens of the recovery link (so the new password can be saved).
export async function sessionFromLink(params) {
  const access_token = params.get("access_token");
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${access_token}` } });
  if (!res.ok) throw new Error("Link scaduto o non valido");
  const user = await res.json();
  const expires_in = +params.get("expires_in") || 3600;
  save({ access_token, refresh_token: params.get("refresh_token"), expires_in, expires_at: Date.now() / 1000 + expires_in, user });
}
export async function updatePassword(password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: "PUT", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(/different/i.test(data.msg || "") ? "Scegli una password diversa da quella vecchia" : (data.msg || "Salvataggio non riuscito"));
}
// Saves preferences in the account's user_metadata (e.g. { no_mail: true }).
export async function setUserMeta(data) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: "PUT", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ data }),
  });
  const user = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(user.msg || "Salvataggio non riuscito");
  if (session) save({ ...session, user });
}

// Calls an Edge Function as the signed-in user.
export async function callFunction(name, body) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, { method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${await userToken()}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(data.error || `Errore ${res.status}`);
  return data;
}
