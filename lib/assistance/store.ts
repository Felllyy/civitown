import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";

export type Role = "warga" | "petugas";
export type Status = "diajukan" | "ditinjau" | "perlu_info" | "selesai";
export type Account = { id: string; name: string; username: string; role: Role };
export type CaseSummary = {
  id: string; subject: string; service: string; status: Status; ownerName: string; createdAt: number; updatedAt: number;
};
export type CaseEvent = {
  id: number; name: string; role: Role; status: Status | null; body: string; createdAt: number;
};
type CaseRow = CaseSummary & { ownerId: string; body: string };
export class InputError extends Error {}

let connection: DatabaseSync | undefined;
const passwordKey = promisify(scrypt);
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const sessionLifetime = 60 * 60 * 24 * 7;
export const sessionMaxAge = sessionLifetime;

function database() {
  if (connection) return connection;
  // The operator mounts this database at runtime, outside the build output.
  const location = resolve(/* turbopackIgnore: true */ process.env.CIVITOWN_DB_PATH || ".civitown/assistance.sqlite");
  mkdirSync(dirname(location), { recursive: true, mode: 0o700 });
  closeSync(openSync(/* turbopackIgnore: true */ location, "a", 0o600));
  const db = new DatabaseSync(location);
  try {
    db.exec(`
      PRAGMA busy_timeout=5000;
      PRAGMA journal_mode=WAL;
      PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
        passhash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('warga','petugas'))
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, accountId TEXT NOT NULL REFERENCES accounts(id), expiresAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sessions_account ON sessions(accountId);
      CREATE TABLE IF NOT EXISTS login_attempts (
        key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS requests (
        id TEXT PRIMARY KEY, ownerId TEXT NOT NULL REFERENCES accounts(id), submitKey TEXT NOT NULL,
        subject TEXT NOT NULL, service TEXT NOT NULL, body TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('diajukan','ditinjau','perlu_info','selesai')),
        createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL, UNIQUE(ownerId,submitKey)
      );
      CREATE INDEX IF NOT EXISTS requests_owner ON requests(ownerId,updatedAt DESC);
      CREATE INDEX IF NOT EXISTS requests_updated ON requests(updatedAt DESC);
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY, caseId TEXT NOT NULL REFERENCES requests(id), actorId TEXT NOT NULL REFERENCES accounts(id),
        eventKey TEXT NOT NULL, status TEXT CHECK(status IN ('diajukan','ditinjau','perlu_info','selesai')),
        body TEXT NOT NULL, createdAt INTEGER NOT NULL, UNIQUE(caseId,actorId,eventKey)
      );
      CREATE INDEX IF NOT EXISTS events_case ON events(caseId,id);
    `);
  } catch (error) {
    db.close();
    throw error;
  }
  connection = db;
  return db;
}

function atomic<T>(run: (db: DatabaseSync) => T) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = run(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function cleanText(value: unknown, min: number, max: number, message: string) {
  if (typeof value !== "string") throw new InputError(message);
  const text = value.trim();
  if (text.length < min || text.length > max) throw new InputError(message);
  return text;
}

function cleanUsername(value: unknown) {
  const username = cleanText(value, 3, 40, "Gunakan nama pengguna sepanjang 3–40 karakter.").toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(username)) {
    throw new InputError("Gunakan huruf, angka, titik, garis bawah, atau tanda hubung. Awali dengan huruf atau angka.");
  }
  return username;
}

async function hashPassword(password: unknown) {
  if (typeof password !== "string" || password.length < 10 || password.length > 128) {
    throw new InputError("Gunakan kata sandi sepanjang 10–128 karakter.");
  }
  const salt = randomBytes(16).toString("hex");
  const key = await passwordKey(password, salt, 64) as Buffer;
  return salt + "." + key.toString("hex");
}

export async function registerAccount(name: unknown, username: unknown, password: unknown) {
  const account: Account = {
    id: randomUUID(), name: cleanText(name, 2, 70, "Masukkan nama panggilan sepanjang 2–70 karakter."),
    username: cleanUsername(username), role: "warga"
  };
  const hash = await hashPassword(password);
  const result = database().prepare("INSERT OR IGNORE INTO accounts(id,username,name,passhash,role) VALUES(?,?,?,?,?)")
    .run(account.id, account.username, account.name, hash, account.role);
  if (!result.changes) throw new InputError("Nama pengguna ini sudah dipakai. Pilih nama lain.");
  return account;
}

export async function provisionStaff(usernameInput: unknown, password: unknown, nameInput: unknown) {
  const username = cleanUsername(usernameInput);
  const name = cleanText(nameInput, 2, 70, "Gunakan nama petugas sepanjang 2–70 karakter.");
  const hash = await hashPassword(password);
  atomic((db) => {
    const existing = db.prepare("SELECT id,role FROM accounts WHERE username=?").get(username);
    if (existing && existing.role !== "petugas") throw new InputError("Nama pengguna ini telah terdaftar sebagai warga.");
    if (existing) {
      db.prepare("UPDATE accounts SET name=?, passhash=? WHERE id=?").run(name, hash, existing.id);
      db.prepare("DELETE FROM sessions WHERE accountId=?").run(existing.id);
    } else {
      db.prepare("INSERT INTO accounts(id,username,name,passhash,role) VALUES(?,?,?,?,'petugas')").run(randomUUID(), username, name, hash);
    }
    db.prepare("DELETE FROM login_attempts WHERE key=?").run(digest(username));
  });
}

export async function authenticate(usernameInput: unknown, password: unknown) {
  const username = cleanUsername(usernameInput);
  const failure = "Nama pengguna atau kata sandi belum sesuai.";
  if (typeof password !== "string" || password.length > 128 || !password.length) throw new InputError(failure);
  const key = digest(username);
  const now = Date.now();
  const count = atomic((db) => {
    db.prepare("DELETE FROM login_attempts WHERE until<=?").run(now);
    db.prepare(`INSERT INTO login_attempts(key,count,until) VALUES(?,1,?)
      ON CONFLICT(key) DO UPDATE SET count = count + 1`).run(key, now + 15 * 60_000);
    return Number(db.prepare("SELECT count FROM login_attempts WHERE key=?").get(key)?.count);
  });
  if (count > 12) throw new InputError("Terlalu banyak percobaan masuk. Coba kembali dalam 15 menit.");
  const row = database().prepare("SELECT id,username,name,role,passhash FROM accounts WHERE username=?").get(username);
  const [salt, hash] = row ? String(row.passhash).split(".") : ["edb54e0eede4017eb4a7ccf862b33cca", "00".repeat(64)];
  const candidate = await passwordKey(password, salt, 64) as Buffer;
  if (!timingSafeEqual(candidate, Buffer.from(hash, "hex")) || !row) throw new InputError(failure);
  database().prepare("DELETE FROM login_attempts WHERE key=?").run(key);
  return { id: String(row.id), username: String(row.username), name: String(row.name), role: row.role as Role };
}

export function issueSession(accountId: string) {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  atomic((db) => {
    db.prepare("DELETE FROM sessions WHERE expiresAt<=?").run(now);
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(digest(token), accountId, now + sessionLifetime * 1000);
  });
  return token;
}

export function readSession(token?: string): Account | undefined {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return;
  return database().prepare(`SELECT a.id,a.username,a.name,a.role FROM sessions s JOIN accounts a ON a.id=s.accountId
    WHERE s.token=? AND s.expiresAt>?`).get(digest(token), Date.now()) as Account | undefined;
}

export function revokeSession(token?: string) {
  if (token) database().prepare("DELETE FROM sessions WHERE token=?").run(digest(token));
}

function actionKey(value: unknown) {
  if (typeof value !== "string" || !/^[a-f0-9-]{36}$/.test(value)) throw new InputError("Muat ulang halaman untuk mengirim kembali.");
  return value;
}

export function createRequest(account: Account, service: string, subjectInput: unknown, bodyInput: unknown, keyInput: unknown) {
  if (account.role !== "warga") throw new InputError("Pengajuan permohonan memerlukan akun warga.");
  const subject = cleanText(subjectInput, 5, 120, "Tuliskan topik sepanjang 5–120 karakter.");
  const body = cleanText(bodyInput, 15, 3000, "Ceritakan kebutuhan Anda dalam 15–3.000 karakter.");
  const submitKey = actionKey(keyInput);
  return atomic((db) => {
    const existing = db.prepare("SELECT id FROM requests WHERE ownerId=? AND submitKey=?").get(account.id, submitKey);
    if (existing) return String(existing.id);
    const id = randomBytes(8).toString("hex").toUpperCase();
    const now = Date.now();
    db.prepare(`INSERT INTO requests(id,ownerId,submitKey,subject,service,body,status,createdAt,updatedAt)
      VALUES(?,?,?,?,?,?,'diajukan',?,?)`).run(id, account.id, submitKey, subject, service, body, now, now);
    db.prepare("INSERT INTO events(caseId,actorId,eventKey,status,body,createdAt) VALUES(?,?,?,'diajukan','',?)")
      .run(id, account.id, submitKey, now);
    return id;
  });
}

const caseColumns = "r.id,r.subject,r.service,r.status,a.name AS ownerName,r.createdAt,r.updatedAt";
export function listRequests(account: Account) {
  const rows = account.role === "petugas"
    ? database().prepare(`SELECT ${caseColumns} FROM requests r JOIN accounts a ON a.id=r.ownerId ORDER BY r.updatedAt DESC,r.rowid DESC`).all()
    : database().prepare(`SELECT ${caseColumns} FROM requests r JOIN accounts a ON a.id=r.ownerId WHERE r.ownerId=? ORDER BY r.updatedAt DESC,r.rowid DESC`).all(account.id);
  return rows as CaseSummary[];
}

export function readRequest(account: Account, id: string) {
  const request = database().prepare(`SELECT ${caseColumns},r.ownerId,r.body FROM requests r JOIN accounts a ON a.id=r.ownerId
    WHERE r.id=? AND (r.ownerId=? OR ?='petugas')`).get(id, account.id, account.role) as CaseRow | undefined;
  if (!request) return;
  const events = database().prepare(`SELECT e.id,e.body,e.status,e.createdAt,a.name,a.role FROM events e
    JOIN accounts a ON a.id=e.actorId WHERE e.caseId=? ORDER BY e.id`).all(id) as CaseEvent[];
  return { request, events };
}

export function updateRequest(account: Account, id: string, desired: string, bodyInput: unknown, currentStatus: string, keyInput: unknown) {
  const body = cleanText(bodyInput, desired === "ditinjau" || desired === "selesai" ? 0 : 2, 3000,
    "Tulis pesan untuk warga atau petugas (2–3.000 karakter).");
  const eventKey = actionKey(keyInput);
  atomic((db) => {
    const row = db.prepare("SELECT ownerId,status FROM requests WHERE id=? AND (ownerId=? OR ?='petugas')").get(id, account.id, account.role);
    if (!row) throw new InputError("Permohonan tidak tersedia untuk akun ini.");
    const previous = db.prepare("SELECT id FROM events WHERE caseId=? AND actorId=? AND eventKey=?").get(id, account.id, eventKey);
    if (previous) return;
    if (row.status === "selesai") throw new InputError("Permohonan sudah selesai. Silakan ajukan permohonan baru.");
    if (row.status !== currentStatus) throw new InputError("Status telah berubah. Muat ulang halaman untuk melihat pembaruan.");
    let next: Status | null = null;
    if (desired === "balas") {
      if (account.role === "warga" && row.status === "perlu_info") next = "ditinjau";
    } else if (desired === "selesai") {
      next = "selesai";
    } else if (account.role === "petugas" && (desired === "ditinjau" || desired === "perlu_info")) {
      if (desired === row.status) throw new InputError("Pilih status baru atau kirim balasan.");
      next = desired;
    } else {
      throw new InputError("Tindakan ini tidak tersedia bagi akun Anda.");
    }
    const now = Date.now();
    db.prepare("UPDATE requests SET status=?,updatedAt=? WHERE id=?").run(next || row.status, now, id);
    db.prepare("INSERT INTO events(caseId,actorId,eventKey,status,body,createdAt) VALUES(?,?,?,?,?,?)").run(id, account.id, eventKey, next, body, now);
  });
}
