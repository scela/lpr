// Minimal Supabase client (Auth + REST) on plain fetch: no external library.
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js";

const KEY = "lpr-session";
let session = JSON.parse(localStorage.getItem(KEY) || "null");
const save = s => { session = s; s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); };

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
export function signOut() { save(null); }
export function currentUser() { return session?.user ?? null; }

async function token() {
  if (!session) return null;
  if (session.expires_at - 60 < Date.now() / 1000) {
    try { await authCall("refresh_token", { refresh_token: session.refresh_token }); }
    catch { save(null); return null; }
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
  if (!res.ok) throw new Error(data?.message || `Errore ${res.status}`);
  return data;
}
export const rpc = (fn, args) => api(`rpc/${fn}`, { method: "POST", body: args });
