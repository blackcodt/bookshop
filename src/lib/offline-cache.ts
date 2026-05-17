// Lightweight offline cache for credentials + dataset snapshots + mutation queue.
// Uses localStorage only — small footprint, works without extra deps.
// SSR safe: every export guards on `typeof window`.

const KEY_CREDS = "skb.creds.v1";
const KEY_CACHE = "skb.cache.v1";
const KEY_QUEUE = "skb.queue.v1";
const KEY_FIRST_RUN = "skb.first_run_done.v1";

function isBrowser() {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

// ---------- First run ----------
export function isFirstRun(): boolean {
  if (!isBrowser()) return false;
  return !localStorage.getItem(KEY_FIRST_RUN);
}
export function markFirstRunDone() {
  if (!isBrowser()) return;
  localStorage.setItem(KEY_FIRST_RUN, "1");
}

// ---------- Password hash (PBKDF2 via Web Crypto) ----------
async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 100_000, hash: "SHA-256" },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ---------- Cached credentials (for offline login) ----------
export interface CachedCred {
  userId: string;
  email: string;
  displayName: string;
  role: "admin" | "management" | "staff";
  salt: string;
  hash: string;
  savedAt: number;
}

function readAllCreds(): Record<string, CachedCred> {
  if (!isBrowser()) return {};
  try {
    return JSON.parse(localStorage.getItem(KEY_CREDS) || "{}");
  } catch {
    return {};
  }
}
function writeAllCreds(map: Record<string, CachedCred>) {
  if (!isBrowser()) return;
  localStorage.setItem(KEY_CREDS, JSON.stringify(map));
}

export async function cacheCredential(args: {
  userId: string;
  email: string;
  password: string;
  displayName: string;
  role: "admin" | "management" | "staff";
}) {
  if (!isBrowser()) return;
  const salt = crypto.randomUUID();
  const hash = await hashPassword(args.password, salt);
  const all = readAllCreds();
  all[args.email.toLowerCase()] = {
    userId: args.userId,
    email: args.email,
    displayName: args.displayName,
    role: args.role,
    salt,
    hash,
    savedAt: Date.now(),
  };
  writeAllCreds(all);
}

export async function verifyOfflineCredential(
  email: string,
  password: string,
): Promise<CachedCred | null> {
  if (!isBrowser()) return null;
  const all = readAllCreds();
  const c = all[email.toLowerCase()];
  if (!c) return null;
  const h = await hashPassword(password, c.salt);
  return h === c.hash ? c : null;
}

export function getCachedCredentialByEmail(email: string): CachedCred | null {
  return readAllCreds()[email.toLowerCase()] ?? null;
}

// ---------- Offline session ----------
const KEY_OFFLINE_SESS = "skb.offline_sess.v1";
export interface OfflineSession {
  userId: string;
  email: string;
  displayName: string;
  role: "admin" | "management" | "staff";
  startedAt: number;
}
export function setOfflineSession(s: OfflineSession | null) {
  if (!isBrowser()) return;
  if (s) localStorage.setItem(KEY_OFFLINE_SESS, JSON.stringify(s));
  else localStorage.removeItem(KEY_OFFLINE_SESS);
}
export function getOfflineSession(): OfflineSession | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(KEY_OFFLINE_SESS);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// ---------- Dataset cache (services/styles/tools etc) ----------
export function cacheSet(key: string, value: unknown) {
  if (!isBrowser()) return;
  try {
    const all = JSON.parse(localStorage.getItem(KEY_CACHE) || "{}");
    all[key] = { value, at: Date.now() };
    localStorage.setItem(KEY_CACHE, JSON.stringify(all));
  } catch {}
}
export function cacheGet<T>(key: string): T | null {
  if (!isBrowser()) return null;
  try {
    const all = JSON.parse(localStorage.getItem(KEY_CACHE) || "{}");
    return (all[key]?.value as T) ?? null;
  } catch {
    return null;
  }
}

// ---------- Mutation queue ----------
export interface QueuedMutation {
  id: string;
  kind: "insert_record" | "insert_tool" | "finish_tool" | "insert_tool_purchase";
  payload: any;
  recordTools?: string[];
  createdAt: number;
}

export function queueGetAll(): QueuedMutation[] {
  if (!isBrowser()) return [];
  try {
    return JSON.parse(localStorage.getItem(KEY_QUEUE) || "[]");
  } catch {
    return [];
  }
}
export function queuePush(m: QueuedMutation) {
  if (!isBrowser()) return;
  const all = queueGetAll();
  all.push(m);
  localStorage.setItem(KEY_QUEUE, JSON.stringify(all));
}
export function queueRemove(id: string) {
  if (!isBrowser()) return;
  const all = queueGetAll().filter((m) => m.id !== id);
  localStorage.setItem(KEY_QUEUE, JSON.stringify(all));
}
export function queueClear() {
  if (!isBrowser()) return;
  localStorage.removeItem(KEY_QUEUE);
}
