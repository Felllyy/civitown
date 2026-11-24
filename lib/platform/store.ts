import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import {
  findService,
  services,
  type BuildingId,
  type InstitutionId,
  type ServiceId,
} from "../../data/catalog.ts";
import {
  institutionList,
  institutions,
  resolveWorkflowStages,
  type ApplicationStatus,
  type BusinessScale,
  type DocumentStatus,
  type RiskLevel,
} from "./institutions.ts";

export class PlatformInputError extends Error {}
export class PlatformAccessError extends Error {}

export interface InstitutionAdmin {
  id: string;
  institutionId: InstitutionId;
  username: string;
  name: string;
  title: string;
}

export interface BusinessRecord {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  kbliCode: string;
  kbliTitle: string;
  riskLevel: RiskLevel;
  scale: BusinessScale;
  address: string;
  district: string;
  description: string;
  nibNumber: string;
  createdAt: number;
  updatedAt: number;
}

export interface ApplicationSummary {
  id: string;
  ownerId: string;
  ownerName: string;
  businessId: string;
  businessName: string;
  serviceId: ServiceId;
  title: string;
  kbliCode: string;
  riskLevel: RiskLevel;
  currentInstitutionId: InstitutionId;
  currentStageOrder: number;
  totalStages: number;
  status: ApplicationStatus;
  notes: string;
  externalRefUrl: string;
  externalRefCode: string;
  submittedAt: number;
  updatedAt: number;
  pendingDocsCount: number;
  totalDocsCount: number;
}

export interface ApplicationDocumentRecord {
  id: string;
  applicationId: string;
  businessId: string;
  ownerId: string;
  requirementCode: string;
  requirementLabel: string;
  fileName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  reviewNote: string;
  reviewedByAdminId: string | null;
  uploadedAt: number;
  reviewedAt: number | null;
}

export interface ApplicationHistoryRecord {
  id: number;
  applicationId: string;
  stageOrder: number;
  stageName: string;
  institutionId: InstitutionId | null;
  actorType: "warga" | "admin" | "sistem";
  actorId: string;
  actorName: string;
  action: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  note: string;
  createdAt: number;
}

export interface NotificationRecord {
  id: number;
  recipientType: "warga" | "instansi";
  recipientId: string;
  applicationId: string | null;
  kind: "status" | "revisi" | "verifikasi" | "terbit" | "diteruskan" | "baru";
  title: string;
  message: string;
  isRead: number;
  createdAt: number;
}

export interface IssuedDocumentRecord {
  id: string;
  applicationId: string;
  ownerId: string;
  institutionId: InstitutionId;
  documentNumber: string;
  documentType: string;
  title: string;
  issuanceMode: "internal_official" | "official_referral_letter";
  externalPortalUrl: string;
  externalPortalLabel: string;
  validUntil: number;
  verificationCode: string;
  issuedByName: string;
  issuedAt: number;
  summaryJson: string;
}

export interface AuditLogRecord {
  id: number;
  actorType: string;
  actorId: string;
  actorName: string;
  institutionId: InstitutionId | null;
  action: string;
  targetType: string;
  targetId: string;
  metadataJson: string;
  createdAt: number;
}

export interface BuildingMapStat {
  buildingId: BuildingId;
  institutionId: InstitutionId;
  institutionName: string;
  shortName: string;
  pendingApplications: number;
  newApplications: number;
  documentsToReview: number;
  totalApplications: number;
  badgeText: string;
  locked?: boolean;
  scope?: "all" | "institution" | "citizen" | "public";
}

const passwordKey = promisify(scrypt);
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const adminSessionMaxAge = 60 * 60 * 12; // 12 hours

const ALLOWED_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const ALLOWED_EXT = new Set([".pdf", ".jpg", ".jpeg", ".png", ".webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

let connection: DatabaseSync | undefined;
let connectionPath: string | undefined;

function dbLocation() {
  return resolve(/* turbopackIgnore: true */ process.env.CIVITOWN_DB_PATH || ".civitown/assistance.sqlite");
}

function uploadsDir() {
  const dir = join(dirname(dbLocation()), "uploads");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

function cleanText(value: unknown, min: number, max: number, message: string) {
  if (typeof value !== "string") throw new PlatformInputError(message);
  const text = value.trim();
  if (text.length < min || text.length > max) throw new PlatformInputError(message);
  return text;
}

/** Convert Node 24 `node:sqlite` null-prototype row objects into plain RSC-serializable objects. */
function plain<T>(row: unknown): T | undefined {
  return row ? ({ ...(row as Record<string, unknown>) } as T) : undefined;
}
function plainAll<T>(rows: unknown[]): T[] {
  return rows.map((row) => ({ ...(row as Record<string, unknown>) }) as T);
}

async function hashPassword(password: string) {
  if (password.length < 10 || password.length > 128) {
    throw new PlatformInputError("Gunakan kata sandi sepanjang 10–128 karakter.");
  }
  const salt = randomBytes(16).toString("hex");
  const key = (await passwordKey(password, salt, 64)) as Buffer;
  return `${salt}.${key.toString("hex")}`;
}

async function verifyPassword(password: string, passhash: string) {
  const [salt, hex] = passhash.split(".");
  if (!salt || !hex) return false;
  const derived = (await passwordKey(password, salt, 64)) as Buffer;
  const expected = Buffer.from(hex, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function database(): DatabaseSync {
  const location = dbLocation();
  if (connection && connectionPath === location) return connection;
  if (connection) {
    try {
      connection.close();
    } catch {
      // ignore close errors during switch
    }
    connection = undefined;
  }
  mkdirSync(dirname(location), { recursive: true, mode: 0o700 });
  closeSync(openSync(/* turbopackIgnore: true */ location, "a", 0o600));
  const db = new DatabaseSync(location);
  try {
    db.exec(`
      PRAGMA busy_timeout=5000;
      PRAGMA journal_mode=WAL;
      PRAGMA foreign_keys=ON;

      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        passhash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('warga','petugas'))
      );

      CREATE TABLE IF NOT EXISTS user_profiles (
        accountId TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        updatedAt INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS institutions (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        shortName TEXT NOT NULL,
        buildingId TEXT NOT NULL,
        description TEXT NOT NULL,
        address TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL,
        serviceHours TEXT NOT NULL,
        officialPortalUrl TEXT NOT NULL,
        officialPortalLabel TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS institution_admins (
        id TEXT PRIMARY KEY,
        institutionId TEXT NOT NULL REFERENCES institutions(id),
        username TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        title TEXT NOT NULL,
        passhash TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        createdAt INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_sessions (
        token TEXT PRIMARY KEY,
        adminId TEXT NOT NULL REFERENCES institution_admins(id) ON DELETE CASCADE,
        institutionId TEXT NOT NULL REFERENCES institutions(id),
        expiresAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS admin_sessions_admin ON admin_sessions(adminId);

      CREATE TABLE IF NOT EXISTS admin_login_attempts (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        until INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS super_admins (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        title TEXT NOT NULL,
        passhash TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        createdAt INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS super_admin_sessions (
        token TEXT PRIMARY KEY,
        superAdminId TEXT NOT NULL REFERENCES super_admins(id) ON DELETE CASCADE,
        expiresAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS super_admin_sessions_admin ON super_admin_sessions(superAdminId);

      CREATE TABLE IF NOT EXISTS businesses (
        id TEXT PRIMARY KEY,
        ownerId TEXT NOT NULL REFERENCES accounts(id),
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        kbliCode TEXT NOT NULL,
        kbliTitle TEXT NOT NULL,
        riskLevel TEXT NOT NULL CHECK(riskLevel IN ('rendah','menengah_rendah','menengah_tinggi','tinggi')),
        scale TEXT NOT NULL CHECK(scale IN ('mikro','kecil','menengah')),
        address TEXT NOT NULL,
        district TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL,
        nibNumber TEXT NOT NULL DEFAULT '',
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS businesses_owner ON businesses(ownerId, updatedAt DESC);

      CREATE TABLE IF NOT EXISTS licensing_requirements (
        id TEXT PRIMARY KEY,
        serviceId TEXT NOT NULL,
        code TEXT NOT NULL,
        label TEXT NOT NULL,
        description TEXT NOT NULL,
        required INTEGER NOT NULL DEFAULT 1,
        acceptedFormats TEXT NOT NULL,
        sortOrder INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS workflow_stages (
        id TEXT PRIMARY KEY,
        serviceId TEXT NOT NULL,
        riskLevel TEXT NOT NULL,
        stageOrder INTEGER NOT NULL,
        stageCode TEXT NOT NULL,
        stageName TEXT NOT NULL,
        institutionId TEXT NOT NULL REFERENCES institutions(id),
        isExternalOfficial INTEGER NOT NULL DEFAULT 0,
        externalPortalUrl TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS applications (
        id TEXT PRIMARY KEY,
        ownerId TEXT NOT NULL REFERENCES accounts(id),
        businessId TEXT NOT NULL REFERENCES businesses(id),
        serviceId TEXT NOT NULL,
        title TEXT NOT NULL,
        kbliCode TEXT NOT NULL,
        riskLevel TEXT NOT NULL CHECK(riskLevel IN ('rendah','menengah_rendah','menengah_tinggi','tinggi')),
        currentInstitutionId TEXT NOT NULL REFERENCES institutions(id),
        currentStageOrder INTEGER NOT NULL DEFAULT 1,
        totalStages INTEGER NOT NULL DEFAULT 2,
        status TEXT NOT NULL CHECK(status IN ('diajukan','ditinjau','perlu_revisi','diajukan_ulang','diteruskan','disetujui','ditolak','terbit')),
        notes TEXT NOT NULL DEFAULT '',
        externalRefUrl TEXT NOT NULL DEFAULT '',
        externalRefCode TEXT NOT NULL DEFAULT '',
        submittedAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS applications_owner ON applications(ownerId, updatedAt DESC);
      CREATE INDEX IF NOT EXISTS applications_inst ON applications(currentInstitutionId, status, updatedAt DESC);

      CREATE TABLE IF NOT EXISTS application_documents (
        id TEXT PRIMARY KEY,
        applicationId TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
        businessId TEXT NOT NULL REFERENCES businesses(id),
        ownerId TEXT NOT NULL REFERENCES accounts(id),
        requirementCode TEXT NOT NULL,
        requirementLabel TEXT NOT NULL,
        fileName TEXT NOT NULL,
        storedName TEXT NOT NULL,
        mimeType TEXT NOT NULL,
        sizeBytes INTEGER NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('menunggu','terverifikasi','perlu_revisi','ditolak')),
        reviewNote TEXT NOT NULL DEFAULT '',
        reviewedByAdminId TEXT REFERENCES institution_admins(id),
        uploadedAt INTEGER NOT NULL,
        reviewedAt INTEGER
      );
      CREATE INDEX IF NOT EXISTS app_docs_app ON application_documents(applicationId, uploadedAt DESC);
      CREATE INDEX IF NOT EXISTS app_docs_owner ON application_documents(ownerId, uploadedAt DESC);

      CREATE TABLE IF NOT EXISTS application_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        applicationId TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
        stageOrder INTEGER NOT NULL DEFAULT 1,
        stageName TEXT NOT NULL,
        institutionId TEXT REFERENCES institutions(id),
        actorType TEXT NOT NULL CHECK(actorType IN ('warga','admin','sistem')),
        actorId TEXT NOT NULL,
        actorName TEXT NOT NULL,
        action TEXT NOT NULL,
        fromStatus TEXT,
        toStatus TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        createdAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS app_history_app ON application_history(applicationId, id ASC);

      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recipientType TEXT NOT NULL CHECK(recipientType IN ('warga','instansi')),
        recipientId TEXT NOT NULL,
        applicationId TEXT REFERENCES applications(id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK(kind IN ('status','revisi','verifikasi','terbit','diteruskan','baru')),
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        isRead INTEGER NOT NULL DEFAULT 0,
        createdAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS notif_recipient ON notifications(recipientType, recipientId, createdAt DESC);

      CREATE TABLE IF NOT EXISTS issued_documents (
        id TEXT PRIMARY KEY,
        applicationId TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
        ownerId TEXT NOT NULL REFERENCES accounts(id),
        institutionId TEXT NOT NULL REFERENCES institutions(id),
        documentNumber TEXT UNIQUE NOT NULL,
        documentType TEXT NOT NULL,
        title TEXT NOT NULL,
        issuanceMode TEXT NOT NULL CHECK(issuanceMode IN ('internal_official','official_referral_letter')),
        externalPortalUrl TEXT NOT NULL DEFAULT '',
        externalPortalLabel TEXT NOT NULL DEFAULT '',
        validUntil INTEGER NOT NULL,
        verificationCode TEXT UNIQUE NOT NULL,
        issuedByName TEXT NOT NULL,
        issuedAt INTEGER NOT NULL,
        summaryJson TEXT NOT NULL DEFAULT '{}'
      );
      CREATE INDEX IF NOT EXISTS issued_owner ON issued_documents(ownerId, issuedAt DESC);

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actorType TEXT NOT NULL,
        actorId TEXT NOT NULL,
        actorName TEXT NOT NULL,
        institutionId TEXT REFERENCES institutions(id),
        action TEXT NOT NULL,
        targetType TEXT NOT NULL,
        targetId TEXT NOT NULL,
        metadataJson TEXT NOT NULL DEFAULT '{}',
        createdAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS audit_inst ON audit_logs(institutionId, createdAt DESC);
    `);

    seedReferenceCatalog(db);
  } catch (error) {
    db.close();
    throw error;
  }

  connection = db;
  connectionPath = location;
  return db;
}

function seedReferenceCatalog(db: DatabaseSync) {
  const upsertInst = db.prepare(`
    INSERT INTO institutions (id, code, name, shortName, buildingId, description, address, phone, email, serviceHours, officialPortalUrl, officialPortalLabel)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      shortName = excluded.shortName,
      buildingId = excluded.buildingId,
      description = excluded.description,
      address = excluded.address,
      phone = excluded.phone,
      email = excluded.email,
      serviceHours = excluded.serviceHours,
      officialPortalUrl = excluded.officialPortalUrl,
      officialPortalLabel = excluded.officialPortalLabel
  `);
  for (const inst of institutionList) {
    upsertInst.run(
      inst.id,
      inst.code,
      inst.name,
      inst.shortName,
      inst.buildingId,
      inst.description,
      inst.address,
      inst.phone,
      inst.email,
      inst.serviceHours,
      inst.officialPortalUrl,
      inst.officialPortalLabel,
    );
  }

  const upsertReq = db.prepare(`
    INSERT INTO licensing_requirements (id, serviceId, code, label, description, required, acceptedFormats, sortOrder)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      label = excluded.label,
      description = excluded.description,
      required = excluded.required,
      acceptedFormats = excluded.acceptedFormats,
      sortOrder = excluded.sortOrder
  `);
  const upsertStage = db.prepare(`
    INSERT INTO workflow_stages (id, serviceId, riskLevel, stageOrder, stageCode, stageName, institutionId, isExternalOfficial, externalPortalUrl, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      stageName = excluded.stageName,
      institutionId = excluded.institutionId,
      isExternalOfficial = excluded.isExternalOfficial,
      externalPortalUrl = excluded.externalPortalUrl,
      description = excluded.description
  `);

  const risks: RiskLevel[] = ["rendah", "menengah_rendah", "menengah_tinggi", "tinggi"];
  for (const svc of services) {
    svc.requiredDocuments.forEach((doc, index) => {
      upsertReq.run(
        `${svc.id}:${doc.code}`,
        svc.id,
        doc.code,
        doc.label,
        doc.description,
        doc.required ? 1 : 0,
        doc.acceptedFormats,
        index + 1,
      );
    });
    for (const risk of risks) {
      const stages = resolveWorkflowStages(svc.id, risk);
      for (const stage of stages) {
        upsertStage.run(
          `${svc.id}:${risk}:${stage.stageOrder}`,
          svc.id,
          risk,
          stage.stageOrder,
          stage.stageCode,
          stage.stageName,
          stage.institutionId,
          stage.isExternalOfficial ? 1 : 0,
          stage.externalPortalUrl ?? "",
          stage.description,
        );
      }
    }
  }
}

function atomic<T>(run: (db: DatabaseSync) => T): T {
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

function recordAudit(
  db: DatabaseSync,
  entry: {
    actorType: string;
    actorId: string;
    actorName: string;
    institutionId: InstitutionId | null;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Record<string, unknown>;
  },
) {
  db.prepare(`
    INSERT INTO audit_logs (actorType, actorId, actorName, institutionId, action, targetType, targetId, metadataJson, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    entry.actorType,
    entry.actorId,
    entry.actorName,
    entry.institutionId,
    entry.action,
    entry.targetType,
    entry.targetId,
    JSON.stringify(entry.metadata ?? {}),
    Date.now(),
  );
}

function pushNotification(
  db: DatabaseSync,
  entry: {
    recipientType: "warga" | "instansi";
    recipientId: string;
    applicationId: string | null;
    kind: NotificationRecord["kind"];
    title: string;
    message: string;
  },
) {
  db.prepare(`
    INSERT INTO notifications (recipientType, recipientId, applicationId, kind, title, message, isRead, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    entry.recipientType,
    entry.recipientId,
    entry.applicationId,
    entry.kind,
    entry.title,
    entry.message,
    Date.now(),
  );
}

/* ============================================================================
 * INSTITUTION ADMIN AUTHENTICATION & STRICT RBAC
 * ========================================================================== */

export async function provisionInstitutionAdmin(
  institutionId: InstitutionId,
  usernameInput: string,
  password: string,
  nameInput: string,
  titleInput: string,
) {
  const username = cleanText(usernameInput, 3, 40, "Username admin 3–40 karakter.").toLowerCase();
  const name = cleanText(nameInput, 2, 70, "Nama admin 2–70 karakter.");
  const title = cleanText(titleInput, 2, 80, "Jabatan admin 2–80 karakter.");
  const passhash = await hashPassword(password);
  const now = Date.now();
  const db = database();
  db.prepare(`
    INSERT INTO institution_admins (id, institutionId, username, name, title, passhash, active, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(username) DO UPDATE SET
      institutionId = excluded.institutionId,
      name = excluded.name,
      title = excluded.title,
      passhash = excluded.passhash,
      active = 1
  `).run(randomUUID(), institutionId, username, name, title, passhash, now);
}

export async function authenticateInstitutionAdmin(
  institutionId: InstitutionId,
  usernameInput: unknown,
  passwordInput: unknown,
): Promise<InstitutionAdmin> {
  const username = cleanText(usernameInput, 3, 40, "Masukkan nama pengguna admin instansi.").toLowerCase();
  if (typeof passwordInput !== "string" || !passwordInput) {
    throw new PlatformInputError("Masukkan kata sandi admin instansi.");
  }

  const db = database();
  const attemptKey = `${institutionId}:${username}`;
  const now = Date.now();
  const attempt = db
    .prepare("SELECT count, until FROM admin_login_attempts WHERE key = ?")
    .get(attemptKey) as { count: number; until: number } | undefined;
  if (attempt && attempt.until > now && attempt.count >= 8) {
    throw new PlatformInputError("Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba lagi.");
  }

  const row = db
    .prepare(`
      SELECT id, institutionId, username, name, title, passhash, active
      FROM institution_admins
      WHERE username = ?
    `)
    .get(username) as (InstitutionAdmin & { passhash: string; active: number }) | undefined;

  const valid = Boolean(
    row &&
      row.active === 1 &&
      row.institutionId === institutionId &&
      (await verifyPassword(passwordInput, row.passhash)),
  );

  if (!valid || !row) {
    const nextCount = attempt && attempt.until > now ? attempt.count + 1 : 1;
    db.prepare(`
      INSERT INTO admin_login_attempts (key, count, until) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET count = excluded.count, until = excluded.until
    `).run(attemptKey, nextCount, now + 10 * 60 * 1000);

    if (row && row.institutionId !== institutionId) {
      throw new PlatformInputError(
        `Akun ini bukan administrator untuk ${institutions[institutionId].shortName}. Gunakan halaman login instansi yang sesuai.`,
      );
    }
    throw new PlatformInputError("Nama pengguna atau kata sandi admin tidak sesuai.");
  }

  db.prepare("DELETE FROM admin_login_attempts WHERE key = ?").run(attemptKey);
  recordAudit(db, {
    actorType: "admin",
    actorId: row.id,
    actorName: row.name,
    institutionId,
    action: "admin_login",
    targetType: "institution",
    targetId: institutionId,
  });

  return {
    id: row.id,
    institutionId: row.institutionId,
    username: row.username,
    name: row.name,
    title: row.title,
  };
}

export function issueAdminSession(admin: InstitutionAdmin): string {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  atomic((db) => {
    db.prepare("DELETE FROM admin_sessions WHERE expiresAt <= ?").run(now);
    db.prepare("INSERT INTO admin_sessions (token, adminId, institutionId, expiresAt) VALUES (?, ?, ?, ?)").run(
      digest(token),
      admin.id,
      admin.institutionId,
      now + adminSessionMaxAge * 1000,
    );
  });
  return token;
}

export function readAdminSession(
  token?: string,
  requiredInstitutionId?: InstitutionId,
): InstitutionAdmin | undefined {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return undefined;
  const row = plain<InstitutionAdmin>(
    database()
      .prepare(`
        SELECT a.id, a.institutionId, a.username, a.name, a.title
        FROM admin_sessions s
        JOIN institution_admins a ON a.id = s.adminId
        WHERE s.token = ? AND s.expiresAt > ? AND a.active = 1
      `)
      .get(digest(token), Date.now()),
  );
  if (!row) return undefined;
  if (requiredInstitutionId && row.institutionId !== requiredInstitutionId) return undefined;
  return row;
}

export function revokeAdminSession(token?: string) {
  if (!token) return;
  database().prepare("DELETE FROM admin_sessions WHERE token = ?").run(digest(token));
}

export interface SuperAdmin {
  id: string;
  username: string;
  name: string;
  title: string;
}

export async function provisionSuperAdmin(
  usernameInput: string,
  password: string,
  nameInput: string,
  titleInput: string,
) {
  const username = cleanText(usernameInput, 3, 40, "Username super admin 3–40 karakter.").toLowerCase();
  const name = cleanText(nameInput, 2, 70, "Nama super admin 2–70 karakter.");
  const title = cleanText(titleInput, 2, 80, "Jabatan super admin 2–80 karakter.");
  const passhash = await hashPassword(password);
  const now = Date.now();
  database().prepare(`
    INSERT INTO super_admins (id, username, name, title, passhash, active, createdAt)
    VALUES (?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(username) DO UPDATE SET
      name = excluded.name,
      title = excluded.title,
      passhash = excluded.passhash,
      active = 1
  `).run(randomUUID(), username, name, title, passhash, now);
}

export async function authenticateSuperAdmin(
  usernameInput: unknown,
  passwordInput: unknown,
): Promise<SuperAdmin> {
  const username = cleanText(usernameInput, 3, 40, "Masukkan nama pengguna Super Admin.").toLowerCase();
  if (typeof passwordInput !== "string" || !passwordInput) {
    throw new PlatformInputError("Masukkan kata sandi Super Admin.");
  }
  const db = database();
  const attemptKey = `super:${username}`;
  const now = Date.now();
  const attempt = db
    .prepare("SELECT count, until FROM admin_login_attempts WHERE key = ?")
    .get(attemptKey) as { count: number; until: number } | undefined;
  if (attempt && attempt.until > now && attempt.count >= 8) {
    throw new PlatformInputError("Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba lagi.");
  }

  const row = plain<SuperAdmin & { passhash: string; active: number }>(
    db.prepare("SELECT id, username, name, title, passhash, active FROM super_admins WHERE username = ?").get(username),
  );
  const valid = Boolean(row && row.active === 1 && (await verifyPassword(passwordInput, row.passhash)));
  if (!valid || !row) {
    const nextCount = attempt && attempt.until > now ? attempt.count + 1 : 1;
    db.prepare(`
      INSERT INTO admin_login_attempts (key, count, until) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET count = excluded.count, until = excluded.until
    `).run(attemptKey, nextCount, now + 10 * 60 * 1000);
    throw new PlatformInputError("Nama pengguna atau kata sandi Super Admin tidak sesuai.");
  }

  db.prepare("DELETE FROM admin_login_attempts WHERE key = ?").run(attemptKey);
  recordAudit(db, {
    actorType: "super_admin",
    actorId: row.id,
    actorName: row.name,
    institutionId: null,
    action: "super_admin_login",
    targetType: "system",
    targetId: "civitown",
  });
  return { id: row.id, username: row.username, name: row.name, title: row.title };
}

export function issueSuperAdminSession(admin: SuperAdmin): string {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  atomic((db) => {
    db.prepare("DELETE FROM super_admin_sessions WHERE expiresAt <= ?").run(now);
    db.prepare("INSERT INTO super_admin_sessions (token, superAdminId, expiresAt) VALUES (?, ?, ?)").run(
      digest(token),
      admin.id,
      now + adminSessionMaxAge * 1000,
    );
  });
  return token;
}

export function readSuperAdminSession(token?: string): SuperAdmin | undefined {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return undefined;
  return plain<SuperAdmin>(
    database()
      .prepare(`
        SELECT s.id, s.username, s.name, s.title
        FROM super_admin_sessions ses
        JOIN super_admins s ON s.id = ses.superAdminId
        WHERE ses.token = ? AND ses.expiresAt > ? AND s.active = 1
      `)
      .get(digest(token), Date.now()),
  );
}

export function revokeSuperAdminSession(token?: string) {
  if (!token) return;
  database().prepare("DELETE FROM super_admin_sessions WHERE token = ?").run(digest(token));
}

export function getSuperAdminOverview() {
  const db = database();
  const applications = plainAll<ApplicationSummary>(
    db
      .prepare(`
        SELECT
          a.*,
          acc.name AS ownerName,
          b.name AS businessName,
          (SELECT COUNT(*) FROM application_documents d WHERE d.applicationId = a.id AND d.status IN ('menunggu','perlu_revisi')) AS pendingDocsCount,
          (SELECT COUNT(*) FROM application_documents d WHERE d.applicationId = a.id) AS totalDocsCount
        FROM applications a
        JOIN accounts acc ON acc.id = a.ownerId
        JOIN businesses b ON b.id = a.businessId
        ORDER BY a.updatedAt DESC
        LIMIT 50
      `)
      .all(),
  );
  const auditLogs = plainAll<AuditLogRecord>(
    db.prepare("SELECT * FROM audit_logs ORDER BY createdAt DESC LIMIT 30").all(),
  );
  const totalUsers = Number((db.prepare("SELECT COUNT(*) AS c FROM accounts WHERE role = 'warga'").get() as { c: number }).c);
  const totalBusinesses = Number((db.prepare("SELECT COUNT(*) AS c FROM businesses").get() as { c: number }).c);
  const totalIssued = Number((db.prepare("SELECT COUNT(*) AS c FROM issued_documents").get() as { c: number }).c);
  const mapStats = getBuildingMapStats();
  const counts = {
    totalApplications: applications.length,
    pending: applications.filter((a) => ["diajukan", "ditinjau", "diajukan_ulang", "diteruskan"].includes(a.status)).length,
    revision: applications.filter((a) => a.status === "perlu_revisi").length,
    issued: totalIssued,
    rejected: applications.filter((a) => a.status === "ditolak").length,
    totalUsers,
    totalBusinesses,
  };
  return { counts, applications, auditLogs, mapStats };
}

/* ============================================================================
 * BUSINESS PROFILE MANAGEMENT (MY BUSINESS)
 * ========================================================================== */

export function listBusinesses(ownerId: string): BusinessRecord[] {
  return plainAll<BusinessRecord>(
    database()
      .prepare("SELECT * FROM businesses WHERE ownerId = ? ORDER BY updatedAt DESC")
      .all(ownerId),
  );
}

export function getBusiness(ownerId: string, businessId: string): BusinessRecord | undefined {
  return plain<BusinessRecord>(
    database().prepare("SELECT * FROM businesses WHERE id = ? AND ownerId = ?").get(businessId, ownerId),
  );
}

export function saveBusiness(
  ownerId: string,
  ownerName: string,
  input: {
    id?: string;
    name: unknown;
    category: unknown;
    kbliCode: unknown;
    kbliTitle: unknown;
    riskLevel: unknown;
    scale: unknown;
    address: unknown;
    district?: unknown;
    description: unknown;
    nibNumber?: unknown;
  },
): BusinessRecord {
  const name = cleanText(input.name, 2, 100, "Nama usaha wajib diisi (2–100 karakter).");
  const category = cleanText(input.category, 2, 80, "Pilih kategori bidang usaha.");
  const kbliCode = cleanText(input.kbliCode, 4, 10, "Masukkan kode KBLI (4–10 karakter, contoh: 10792).");
  const kbliTitle = cleanText(input.kbliTitle, 3, 140, "Masukkan uraian bidang KBLI (3–140 karakter).");
  const risk = String(input.riskLevel || "rendah") as RiskLevel;
  if (!["rendah", "menengah_rendah", "menengah_tinggi", "tinggi"].includes(risk)) {
    throw new PlatformInputError("Pilih klasifikasi risiko usaha yang valid.");
  }
  const scale = String(input.scale || "mikro") as BusinessScale;
  if (!["mikro", "kecil", "menengah"].includes(scale)) {
    throw new PlatformInputError("Pilih skala usaha yang valid.");
  }
  const address = cleanText(input.address, 5, 220, "Masukkan alamat lokasi usaha (5–220 karakter).");
  const district = typeof input.district === "string" ? input.district.trim().slice(0, 80) : "";
  const description = cleanText(input.description, 10, 1200, "Tuliskan deskripsi kegiatan usaha (10–1.200 karakter).");
  const nibNumber = typeof input.nibNumber === "string" ? input.nibNumber.trim().slice(0, 30) : "";
  const now = Date.now();

  return atomic((db) => {
    if (input.id) {
      const existing = db
        .prepare("SELECT id FROM businesses WHERE id = ? AND ownerId = ?")
        .get(input.id, ownerId);
      if (!existing) throw new PlatformInputError("Profil usaha tidak ditemukan untuk akun ini.");
      db.prepare(`
        UPDATE businesses
        SET name=?, category=?, kbliCode=?, kbliTitle=?, riskLevel=?, scale=?, address=?, district=?, description=?, nibNumber=?, updatedAt=?
        WHERE id=? AND ownerId=?
      `).run(name, category, kbliCode, kbliTitle, risk, scale, address, district, description, nibNumber, now, input.id, ownerId);
      recordAudit(db, {
        actorType: "warga",
        actorId: ownerId,
        actorName: ownerName,
        institutionId: null,
        action: "business_updated",
        targetType: "business",
        targetId: input.id,
        metadata: { name, kbliCode, risk },
      });
      return plain<BusinessRecord>(db.prepare("SELECT * FROM businesses WHERE id = ?").get(input.id))!;
    }

    const id = `UMKM-${randomBytes(4).toString("hex").toUpperCase()}`;
    db.prepare(`
      INSERT INTO businesses (id, ownerId, name, category, kbliCode, kbliTitle, riskLevel, scale, address, district, description, nibNumber, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, ownerId, name, category, kbliCode, kbliTitle, risk, scale, address, district, description, nibNumber, now, now);
    recordAudit(db, {
      actorType: "warga",
      actorId: ownerId,
      actorName: ownerName,
      institutionId: null,
      action: "business_created",
      targetType: "business",
      targetId: id,
      metadata: { name, kbliCode, risk },
    });
    return plain<BusinessRecord>(db.prepare("SELECT * FROM businesses WHERE id = ?").get(id))!;
  });
}

/* ============================================================================
 * DOCUMENT STORAGE (UPLOAD & AUTHORIZED DOWNLOAD)
 * ========================================================================== */

export interface UploadedFilePayload {
  requirementCode: string;
  requirementLabel: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}

function validateUploadedFile(file: UploadedFilePayload) {
  if (!file.buffer || file.buffer.byteLength === 0) {
    throw new PlatformInputError(`Berkas "${file.requirementLabel}" kosong.`);
  }
  if (file.buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new PlatformInputError(`Ukuran berkas "${file.requirementLabel}" melebihi batas 5 MB.`);
  }
  const ext = extname(file.fileName).toLowerCase();
  if (!ALLOWED_EXT.has(ext) || !ALLOWED_MIME.has(file.mimeType)) {
    throw new PlatformInputError(`Format berkas "${file.requirementLabel}" harus PDF, JPG, PNG, atau WebP.`);
  }
}

function sanitizeFileName(raw: string) {
  return raw.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "dokumen.pdf";
}

function persistFileToDisk(buffer: Buffer, fileName: string) {
  const ext = extname(fileName).toLowerCase() || ".bin";
  const storedName = `${Date.now()}-${randomUUID()}${ext}`;
  const fullPath = join(uploadsDir(), storedName);
  writeFileSync(fullPath, buffer, { mode: 0o600 });
  return storedName;
}

/* ============================================================================
 * LICENSING APPLICATIONS & WORKFLOW ENGINE
 * ========================================================================== */

export function createLicensingApplication(
  owner: { id: string; name: string },
  input: {
    businessId: string;
    serviceId: ServiceId;
    notes: unknown;
    files: UploadedFilePayload[];
  },
): ApplicationSummary {
  const svc = findService(input.serviceId);
  if (!svc) throw new PlatformInputError("Layanan perizinan tidak ditemukan.");

  const notes = typeof input.notes === "string" ? input.notes.trim().slice(0, 2000) : "";
  for (const file of input.files) validateUploadedFile(file);

  const requiredDocs = svc.requiredDocuments.filter((d) => d.required);
  for (const reqDoc of requiredDocs) {
    if (!input.files.some((f) => f.requirementCode === reqDoc.code)) {
      throw new PlatformInputError(`Unggah berkas wajib: ${reqDoc.label}.`);
    }
  }

  return atomic((db) => {
    const business = db
      .prepare("SELECT * FROM businesses WHERE id = ? AND ownerId = ?")
      .get(input.businessId, owner.id) as unknown as BusinessRecord | undefined;
    if (!business) {
      throw new PlatformInputError("Pilih atau daftarkan profil usaha UMKM Anda terlebih dahulu.");
    }

    const stages = resolveWorkflowStages(svc.id, business.riskLevel, business.kbliCode);
    const firstStage = stages[0];
    const now = Date.now();
    const id = `IZN-${new Date(now).getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;

    db.prepare(`
      INSERT INTO applications (
        id, ownerId, businessId, serviceId, title, kbliCode, riskLevel,
        currentInstitutionId, currentStageOrder, totalStages, status, notes,
        externalRefUrl, externalRefCode, submittedAt, updatedAt
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'diajukan', ?, ?, '', ?, ?)
    `).run(
      id,
      owner.id,
      business.id,
      svc.id,
      svc.title,
      business.kbliCode,
      business.riskLevel,
      firstStage.institutionId,
      stages.length,
      notes,
      svc.portal.url,
      now,
      now,
    );

    for (const file of input.files) {
      const safeName = sanitizeFileName(file.fileName);
      const storedName = persistFileToDisk(file.buffer, safeName);
      db.prepare(`
        INSERT INTO application_documents (
          id, applicationId, businessId, ownerId, requirementCode, requirementLabel,
          fileName, storedName, mimeType, sizeBytes, status, reviewNote, reviewedByAdminId, uploadedAt, reviewedAt
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'menunggu', '', NULL, ?, NULL)
      `).run(
        `DOC-${randomBytes(5).toString("hex").toUpperCase()}`,
        id,
        business.id,
        owner.id,
        file.requirementCode,
        file.requirementLabel,
        safeName,
        storedName,
        file.mimeType,
        file.buffer.byteLength,
        now,
      );
    }

    db.prepare(`
      INSERT INTO application_history (
        applicationId, stageOrder, stageName, institutionId, actorType, actorId, actorName, action, fromStatus, toStatus, note, createdAt
      )
      VALUES (?, 1, ?, ?, 'warga', ?, ?, 'Permohonan diajukan', NULL, 'diajukan', ?, ?)
    `).run(
      id,
      firstStage.stageName,
      firstStage.institutionId,
      owner.id,
      owner.name,
      notes || `Permohonan ${svc.title} untuk ${business.name} dikirim dengan ${input.files.length} berkas pendukung.`,
      now,
    );

    pushNotification(db, {
      recipientType: "instansi",
      recipientId: firstStage.institutionId,
      applicationId: id,
      kind: "baru",
      title: `Permohonan Baru · ${svc.title}`,
      message: `${business.name} (${owner.name}) mengajukan ${svc.title} dengan ${input.files.length} berkas menunggu verifikasi.`,
    });

    pushNotification(db, {
      recipientType: "warga",
      recipientId: owner.id,
      applicationId: id,
      kind: "status",
      title: `Permohonan ${id} Terkirim`,
      message: `Permohonan ${svc.title} Anda telah diterima dan diarahkan ke ${institutions[firstStage.institutionId].shortName}.`,
    });

    recordAudit(db, {
      actorType: "warga",
      actorId: owner.id,
      actorName: owner.name,
      institutionId: firstStage.institutionId,
      action: "application_submitted",
      targetType: "application",
      targetId: id,
      metadata: { serviceId: svc.id, businessId: business.id, docsCount: input.files.length },
    });

    return queryApplicationSummaryById(db, id)!;
  });
}

function queryApplicationSummaryById(db: DatabaseSync, id: string): ApplicationSummary | undefined {
  return plain<ApplicationSummary>(
    db
      .prepare(`
        SELECT
          a.*,
          acc.name AS ownerName,
          b.name AS businessName,
          (SELECT COUNT(*) FROM application_documents d WHERE d.applicationId = a.id AND d.status IN ('menunggu','perlu_revisi')) AS pendingDocsCount,
          (SELECT COUNT(*) FROM application_documents d WHERE d.applicationId = a.id) AS totalDocsCount
        FROM applications a
        JOIN accounts acc ON acc.id = a.ownerId
        JOIN businesses b ON b.id = a.businessId
        WHERE a.id = ?
      `)
      .get(id),
  );
}

export function listCitizenApplications(ownerId: string, serviceId?: ServiceId): ApplicationSummary[] {
  const sql = `
    SELECT
      a.*,
      acc.name AS ownerName,
      b.name AS businessName,
      (SELECT COUNT(*) FROM application_documents d WHERE d.applicationId = a.id AND d.status IN ('menunggu','perlu_revisi')) AS pendingDocsCount,
      (SELECT COUNT(*) FROM application_documents d WHERE d.applicationId = a.id) AS totalDocsCount
    FROM applications a
    JOIN accounts acc ON acc.id = a.ownerId
    JOIN businesses b ON b.id = a.businessId
    WHERE a.ownerId = ? ${serviceId ? "AND a.serviceId = ?" : ""}
    ORDER BY a.updatedAt DESC
  `;
  const rows = serviceId
    ? database().prepare(sql).all(ownerId, serviceId)
    : database().prepare(sql).all(ownerId);
  return plainAll<ApplicationSummary>(rows);
}

export function getCitizenApplicationDetail(ownerId: string, applicationId: string) {
  const db = database();
  const app = queryApplicationSummaryById(db, applicationId);
  if (!app || app.ownerId !== ownerId) return undefined;
  const business = plain<BusinessRecord>(db.prepare("SELECT * FROM businesses WHERE id = ?").get(app.businessId))!;
  const documents = plainAll<ApplicationDocumentRecord>(
    db.prepare("SELECT * FROM application_documents WHERE applicationId = ? ORDER BY uploadedAt DESC").all(applicationId),
  );
  const history = plainAll<ApplicationHistoryRecord>(
    db.prepare("SELECT * FROM application_history WHERE applicationId = ? ORDER BY id ASC").all(applicationId),
  );
  const issued = plainAll<IssuedDocumentRecord>(
    db.prepare("SELECT * FROM issued_documents WHERE applicationId = ? ORDER BY issuedAt DESC").all(applicationId),
  );
  const stages = resolveWorkflowStages(app.serviceId, app.riskLevel, app.kbliCode);
  return { application: app, business, documents, history, issued, stages };
}

export function resubmitCitizenApplication(
  owner: { id: string; name: string },
  applicationId: string,
  noteInput: unknown,
  files: UploadedFilePayload[],
) {
  const note = cleanText(noteInput, 5, 2000, "Tuliskan penjelasan perbaikan revisi (5–2.000 karakter).");
  for (const file of files) validateUploadedFile(file);

  return atomic((db) => {
    const app = db
      .prepare("SELECT * FROM applications WHERE id = ? AND ownerId = ?")
      .get(applicationId, owner.id) as unknown as {
        id: string;
        businessId: string;
        serviceId: ServiceId;
        title: string;
        currentInstitutionId: InstitutionId;
        currentStageOrder: number;
        status: ApplicationStatus;
      } | undefined;
    if (!app) throw new PlatformInputError("Permohonan tidak ditemukan.");
    if (app.status !== "perlu_revisi") {
      throw new PlatformInputError("Pengajuan ulang hanya tersedia saat permohonan berstatus Perlu Revisi.");
    }

    const now = Date.now();
    for (const file of files) {
      const safeName = sanitizeFileName(file.fileName);
      const storedName = persistFileToDisk(file.buffer, safeName);
      // Supersede prior revision-needed document for the same requirement code or insert a new one
      const existingDoc = db
        .prepare("SELECT id FROM application_documents WHERE applicationId = ? AND requirementCode = ? ORDER BY uploadedAt DESC LIMIT 1")
        .get(applicationId, file.requirementCode) as { id: string } | undefined;
      if (existingDoc) {
        db.prepare(`
          UPDATE application_documents
          SET fileName=?, storedName=?, mimeType=?, sizeBytes=?, status='menunggu', reviewNote='', reviewedByAdminId=NULL, uploadedAt=?, reviewedAt=NULL
          WHERE id=?
        `).run(safeName, storedName, file.mimeType, file.buffer.byteLength, now, existingDoc.id);
      } else {
        db.prepare(`
          INSERT INTO application_documents (
            id, applicationId, businessId, ownerId, requirementCode, requirementLabel,
            fileName, storedName, mimeType, sizeBytes, status, reviewNote, reviewedByAdminId, uploadedAt, reviewedAt
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'menunggu', '', NULL, ?, NULL)
        `).run(
          `DOC-${randomBytes(5).toString("hex").toUpperCase()}`,
          applicationId,
          app.businessId,
          owner.id,
          file.requirementCode,
          file.requirementLabel,
          safeName,
          storedName,
          file.mimeType,
          file.buffer.byteLength,
          now,
        );
      }
    }

    db.prepare("UPDATE applications SET status='diajukan_ulang', updatedAt=? WHERE id=?").run(now, applicationId);
    db.prepare(`
      INSERT INTO application_history (
        applicationId, stageOrder, stageName, institutionId, actorType, actorId, actorName, action, fromStatus, toStatus, note, createdAt
      )
      VALUES (?, ?, ?, ?, 'warga', ?, ?, 'Perbaikan diajukan ulang', 'perlu_revisi', 'diajukan_ulang', ?, ?)
    `).run(
      applicationId,
      app.currentStageOrder,
      `Pengajuan Ulang · ${institutions[app.currentInstitutionId].shortName}`,
      app.currentInstitutionId,
      owner.id,
      owner.name,
      note,
      now,
    );

    pushNotification(db, {
      recipientType: "instansi",
      recipientId: app.currentInstitutionId,
      applicationId,
      kind: "baru",
      title: `Revisi Diajukan Ulang · ${applicationId}`,
      message: `${owner.name} mengirim perbaikan untuk ${app.title}.`,
    });

    recordAudit(db, {
      actorType: "warga",
      actorId: owner.id,
      actorName: owner.name,
      institutionId: app.currentInstitutionId,
      action: "application_resubmitted",
      targetType: "application",
      targetId: applicationId,
      metadata: { uploadedFiles: files.length },
    });
  });
}

export function getCitizenDashboardOverview(ownerId: string) {
  const db = database();
  const apps = listCitizenApplications(ownerId);
  const businesses = listBusinesses(ownerId);
  const documents = plainAll<ApplicationDocumentRecord & { applicationTitle: string; serviceId: ServiceId }>(
    db
      .prepare(`
        SELECT d.*, a.title AS applicationTitle, a.serviceId AS serviceId
        FROM application_documents d
        JOIN applications a ON a.id = d.applicationId
        WHERE d.ownerId = ?
        ORDER BY d.uploadedAt DESC
      `)
      .all(ownerId),
  );
  const issuedDocuments = plainAll<IssuedDocumentRecord>(
    db.prepare("SELECT * FROM issued_documents WHERE ownerId = ? ORDER BY issuedAt DESC").all(ownerId),
  );
  const notifications = plainAll<NotificationRecord>(
    db.prepare("SELECT * FROM notifications WHERE recipientType='warga' AND recipientId=? ORDER BY createdAt DESC LIMIT 30").all(ownerId),
  );

  const counts = {
    total: apps.length,
    pending: apps.filter((a) => a.status === "diajukan" || a.status === "diajukan_ulang").length,
    inProgress: apps.filter((a) => a.status === "ditinjau" || a.status === "diteruskan").length,
    approved: apps.filter((a) => a.status === "disetujui" || a.status === "terbit").length,
    revision: apps.filter((a) => a.status === "perlu_revisi").length,
    rejected: apps.filter((a) => a.status === "ditolak").length,
    unreadNotifications: notifications.filter((n) => n.isRead === 0).length,
  };

  return { counts, applications: apps, businesses, documents, issuedDocuments, notifications };
}

export function markCitizenNotificationsRead(ownerId: string) {
  database()
    .prepare("UPDATE notifications SET isRead = 1 WHERE recipientType = 'warga' AND recipientId = ?")
    .run(ownerId);
}

/* ============================================================================
 * INSTITUTION ADMIN DASHBOARD & WORKFLOW PROCESSING (STRICT RBAC)
 * ========================================================================== */

export function getInstitutionDashboardData(institutionId: InstitutionId, statusFilter?: string) {
  const db = database();
  const allRows = plainAll<ApplicationSummary>(
    db
      .prepare(`
        SELECT DISTINCT
          a.*,
          acc.name AS ownerName,
          b.name AS businessName,
          (SELECT COUNT(*) FROM application_documents d WHERE d.applicationId = a.id AND d.status IN ('menunggu','perlu_revisi')) AS pendingDocsCount,
          (SELECT COUNT(*) FROM application_documents d WHERE d.applicationId = a.id) AS totalDocsCount
        FROM applications a
        JOIN accounts acc ON acc.id = a.ownerId
        JOIN businesses b ON b.id = a.businessId
        LEFT JOIN application_history h ON h.applicationId = a.id AND h.institutionId = ?
        WHERE a.currentInstitutionId = ? OR h.institutionId = ?
        ORDER BY CASE WHEN a.currentInstitutionId = ? THEN 0 ELSE 1 END, a.updatedAt DESC
      `)
      .all(institutionId, institutionId, institutionId, institutionId),
  );

  const assigned = allRows.filter((r) => r.currentInstitutionId === institutionId);
  const stats = {
    total: allRows.length,
    assignedCount: assigned.length,
    pendingVerification: assigned.filter((a) =>
      ["diajukan", "ditinjau", "diajukan_ulang", "diteruskan"].includes(a.status),
    ).length,
    approved: allRows.filter((a) => a.status === "disetujui" || a.status === "terbit").length,
    rejected: allRows.filter((a) => a.status === "ditolak").length,
    revision: assigned.filter((a) => a.status === "perlu_revisi").length,
    documentsToReview: assigned.reduce((acc, row) => acc + Number(row.pendingDocsCount || 0), 0),
  };

  const validStatuses = new Set([
    "diajukan",
    "ditinjau",
    "perlu_revisi",
    "diajukan_ulang",
    "diteruskan",
    "disetujui",
    "ditolak",
    "terbit",
  ]);
  const applications =
    statusFilter && validStatuses.has(statusFilter)
      ? allRows.filter((a) => a.status === statusFilter)
      : allRows;

  const auditLogs = plainAll<AuditLogRecord>(
    db.prepare("SELECT * FROM audit_logs WHERE institutionId = ? ORDER BY createdAt DESC LIMIT 25").all(institutionId),
  );

  const notifications = plainAll<NotificationRecord>(
    db.prepare("SELECT * FROM notifications WHERE recipientType = 'instansi' AND recipientId = ? ORDER BY createdAt DESC LIMIT 15").all(institutionId),
  );

  return { stats, applications, auditLogs, notifications };
}

export function getInstitutionApplicationDetail(
  admin: InstitutionAdmin,
  applicationId: string,
  isSuperAdmin = false,
) {
  const db = database();
  const app = queryApplicationSummaryById(db, applicationId);
  if (!app) return undefined;

  const hasHistory = db
    .prepare("SELECT 1 FROM application_history WHERE applicationId = ? AND institutionId = ? LIMIT 1")
    .get(applicationId, admin.institutionId);

  if (!isSuperAdmin && app.currentInstitutionId !== admin.institutionId && !hasHistory) {
    throw new PlatformAccessError("Permohonan ini tidak berada dalam kewenangan instansi Anda.");
  }

  const business = plain<BusinessRecord>(db.prepare("SELECT * FROM businesses WHERE id = ?").get(app.businessId))!;
  const documents = plainAll<ApplicationDocumentRecord>(
    db.prepare("SELECT * FROM application_documents WHERE applicationId = ? ORDER BY uploadedAt DESC").all(applicationId),
  );
  const history = plainAll<ApplicationHistoryRecord>(
    db.prepare("SELECT * FROM application_history WHERE applicationId = ? ORDER BY id ASC").all(applicationId),
  );
  const issued = plainAll<IssuedDocumentRecord>(
    db.prepare("SELECT * FROM issued_documents WHERE applicationId = ? ORDER BY issuedAt DESC").all(applicationId),
  );
  const stages = resolveWorkflowStages(app.serviceId, app.riskLevel, app.kbliCode);
  const canAct =
    (isSuperAdmin || app.currentInstitutionId === admin.institutionId) &&
    app.status !== "terbit" &&
    app.status !== "ditolak";

  return { application: app, business, documents, history, issued, stages, canAct };
}

export function verifyApplicationDocument(
  admin: InstitutionAdmin,
  documentId: string,
  decision: DocumentStatus,
  reviewNoteInput: unknown,
  isSuperAdmin = false,
) {
  if (!["terverifikasi", "perlu_revisi", "ditolak"].includes(decision)) {
    throw new PlatformInputError("Pilih status verifikasi dokumen yang valid.");
  }
  const reviewNote = typeof reviewNoteInput === "string" ? reviewNoteInput.trim().slice(0, 500) : "";

  return atomic((db) => {
    const doc = db
      .prepare(`
        SELECT d.id, d.applicationId, d.requirementLabel, d.ownerId, a.currentInstitutionId, a.status AS appStatus, a.title AS appTitle
        FROM application_documents d
        JOIN applications a ON a.id = d.applicationId
        WHERE d.id = ?
      `)
      .get(documentId) as
      | {
          id: string;
          applicationId: string;
          requirementLabel: string;
          ownerId: string;
          currentInstitutionId: InstitutionId;
          appStatus: ApplicationStatus;
          appTitle: string;
        }
      | undefined;

    if (!doc) throw new PlatformInputError("Dokumen tidak ditemukan.");
    if (!isSuperAdmin && doc.currentInstitutionId !== admin.institutionId) {
      throw new PlatformAccessError("Anda tidak berwenang memverifikasi dokumen untuk instansi lain.");
    }

    const now = Date.now();
    db.prepare(`
      UPDATE application_documents
      SET status = ?, reviewNote = ?, reviewedByAdminId = ?, reviewedAt = ?
      WHERE id = ?
    `).run(decision, reviewNote, isSuperAdmin ? null : admin.id, now, documentId);

    // Move application from diajukan/diajukan_ulang to ditinjau automatically when admin starts verifying
    if (doc.appStatus === "diajukan" || doc.appStatus === "diajukan_ulang") {
      db.prepare("UPDATE applications SET status = 'ditinjau', updatedAt = ? WHERE id = ?").run(now, doc.applicationId);
    } else {
      db.prepare("UPDATE applications SET updatedAt = ? WHERE id = ?").run(now, doc.applicationId);
    }

    db.prepare(`
      INSERT INTO application_history (
        applicationId, stageOrder, stageName, institutionId, actorType, actorId, actorName, action, fromStatus, toStatus, note, createdAt
      )
      VALUES (?, (SELECT currentStageOrder FROM applications WHERE id=?), ?, ?, 'admin', ?, ?, ?, ?, (SELECT status FROM applications WHERE id=?), ?, ?)
    `).run(
      doc.applicationId,
      doc.applicationId,
      `Verifikasi Berkas · ${institutions[admin.institutionId].shortName}`,
      admin.institutionId,
      admin.id,
      admin.name,
      `Berkas "${doc.requirementLabel}" ditandai ${decision === "terverifikasi" ? "Terverifikasi" : decision === "perlu_revisi" ? "Perlu Revisi" : "Ditolak"}`,
      doc.appStatus,
      doc.applicationId,
      reviewNote,
      now,
    );

    if (decision === "perlu_revisi") {
      pushNotification(db, {
        recipientType: "warga",
        recipientId: doc.ownerId,
        applicationId: doc.applicationId,
        kind: "revisi",
        title: `Catatan Berkas · ${doc.applicationId}`,
        message: `Berkas "${doc.requirementLabel}" pada ${doc.appTitle} perlu perbaikan: ${reviewNote || "Periksa catatan petugas."}`,
      });
    }

    recordAudit(db, {
      actorType: "admin",
      actorId: admin.id,
      actorName: admin.name,
      institutionId: admin.institutionId,
      action: `document_${decision}`,
      targetType: "application_document",
      targetId: documentId,
      metadata: { applicationId: doc.applicationId, reviewNote },
    });

    return doc.applicationId;
  });
}

export type AdminWorkflowAction =
  | "ditinjau"
  | "perlu_revisi"
  | "diteruskan"
  | "disetujui"
  | "ditolak"
  | "terbit";

export function processApplicationAction(
  admin: InstitutionAdmin,
  applicationId: string,
  action: AdminWorkflowAction,
  noteInput: unknown,
  targetInstitutionId?: InstitutionId,
  isSuperAdmin = false,
) {
  const note =
    action === "perlu_revisi" || action === "ditolak"
      ? cleanText(noteInput, 5, 1500, "Tuliskan alasan atau arahan petugas minimal 5 karakter.")
      : typeof noteInput === "string"
        ? noteInput.trim().slice(0, 1500)
        : "";

  return atomic((db) => {
    const app = queryApplicationSummaryById(db, applicationId);
    if (!app) throw new PlatformInputError("Permohonan tidak ditemukan.");
    if (!isSuperAdmin && app.currentInstitutionId !== admin.institutionId) {
      throw new PlatformAccessError(
        `Permohonan ini sedang berada di ${institutions[app.currentInstitutionId].shortName}, bukan di kewenangan instansi Anda.`,
      );
    }
    if (app.status === "terbit" || app.status === "ditolak") {
      throw new PlatformInputError("Permohonan sudah selesai diproses.");
    }

    const stages = resolveWorkflowStages(app.serviceId, app.riskLevel, app.kbliCode);
    const svc = findService(app.serviceId)!;
    const now = Date.now();
    let nextInstitution = app.currentInstitutionId;
    let nextStageOrder = app.currentStageOrder;
    let actionLabel = "";
    let notifKind: NotificationRecord["kind"] = "status";
    let notifTitle = "";
    let notifMessage = "";

    if (action === "ditinjau") {
      actionLabel = `Peninjauan dimulai oleh ${institutions[admin.institutionId].shortName}`;
      notifTitle = `Permohonan ${app.id} Sedang Ditinjau`;
      notifMessage = `${institutions[admin.institutionId].shortName} sedang memeriksa dokumen ${app.title} Anda.`;
    } else if (action === "perlu_revisi") {
      actionLabel = `Permintaan revisi oleh ${institutions[admin.institutionId].shortName}`;
      notifKind = "revisi";
      notifTitle = `Perlu Revisi · ${app.id}`;
      notifMessage = `${institutions[admin.institutionId].shortName} meminta perbaikan: ${note}`;
    } else if (action === "diteruskan") {
      if (!targetInstitutionId || !Object.hasOwn(institutions, targetInstitutionId)) {
        throw new PlatformInputError("Pilih instansi tujuan penerusan.");
      }
      if (targetInstitutionId === admin.institutionId) {
        throw new PlatformInputError("Pilih instansi lain yang berbeda dari instansi Anda saat ini.");
      }
      nextInstitution = targetInstitutionId;
      nextStageOrder = Math.min(app.totalStages, app.currentStageOrder + 1);
      actionLabel = `Diteruskan ke ${institutions[targetInstitutionId].shortName}`;
      notifKind = "diteruskan";
      notifTitle = `Diteruskan ke ${institutions[targetInstitutionId].shortName}`;
      notifMessage = `Permohonan ${app.id} (${app.title}) diteruskan dari ${institutions[admin.institutionId].shortName} ke ${institutions[targetInstitutionId].shortName}.`;

      pushNotification(db, {
        recipientType: "instansi",
        recipientId: targetInstitutionId,
        applicationId: app.id,
        kind: "diteruskan",
        title: `Permohonan Terusan · ${app.id}`,
        message: `${institutions[admin.institutionId].shortName} meneruskan ${app.title} milik ${app.businessName} untuk verifikasi teknis.`,
      });
    } else if (action === "disetujui") {
      nextStageOrder = Math.min(app.totalStages, Math.max(app.currentStageOrder, app.totalStages - 1));
      actionLabel = `Disetujui oleh ${institutions[admin.institutionId].shortName}`;
      notifKind = "verifikasi";
      notifTitle = `Permohonan ${app.id} Disetujui`;
      notifMessage = `${institutions[admin.institutionId].shortName} telah menyetujui verifikasi ${app.title}. Menunggu penerbitan dokumen resmi.`;
    } else if (action === "ditolak") {
      actionLabel = `Ditolak oleh ${institutions[admin.institutionId].shortName}`;
      notifTitle = `Permohonan ${app.id} Ditolak`;
      notifMessage = `${institutions[admin.institutionId].shortName} menolak permohonan: ${note}`;
    } else if (action === "terbit") {
      nextStageOrder = app.totalStages;
      actionLabel = `Dokumen resmi diterbitkan oleh ${institutions[admin.institutionId].shortName}`;
      notifKind = "terbit";
      notifTitle = `Dokumen Resmi Terbit · ${app.id}`;
      notifMessage = `${svc.issuanceLabel} untuk ${app.businessName} telah terbit dan siap diunduh di Pusat Dokumen.`;

      // Automatically mark still-pending docs as verified when officially issuing
      db.prepare(`
        UPDATE application_documents
        SET status = 'terverifikasi', reviewedByAdminId = COALESCE(reviewedByAdminId, ?), reviewedAt = COALESCE(reviewedAt, ?)
        WHERE applicationId = ? AND status = 'menunggu'
      `).run(isSuperAdmin ? null : admin.id, now, app.id);

      const year = new Date(now).getFullYear();
      const serial = randomBytes(3).toString("hex").toUpperCase();
      const docNumber = `${institutions[admin.institutionId].code}/${year}/${serial}`;
      const verificationCode = `CVT-${randomBytes(4).toString("hex").toUpperCase()}`;
      const validUntil = now + 1000 * 60 * 60 * 24 * 365 * 3; // 3 years validity

      const business = db.prepare("SELECT * FROM businesses WHERE id = ?").get(app.businessId) as unknown as BusinessRecord;
      const summaryPayload = {
        applicationId: app.id,
        businessName: business.name,
        category: business.category,
        kbliCode: business.kbliCode,
        kbliTitle: business.kbliTitle,
        riskLevel: business.riskLevel,
        address: business.address,
        ownerName: app.ownerName,
        institutionName: institutions[admin.institutionId].name,
        legalReferralNote: svc.legalReferralNote,
        officerNote: note,
      };

      db.prepare(`
        INSERT INTO issued_documents (
          id, applicationId, ownerId, institutionId, documentNumber, documentType, title,
          issuanceMode, externalPortalUrl, externalPortalLabel, validUntil, verificationCode,
          issuedByName, issuedAt, summaryJson
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `TERBIT-${serial}`,
        app.id,
        app.ownerId,
        admin.institutionId,
        docNumber,
        svc.id,
        svc.issuanceLabel,
        svc.issuanceMode,
        svc.portal.url,
        svc.portal.label,
        validUntil,
        verificationCode,
        `${admin.name} (${admin.title})`,
        now,
        JSON.stringify(summaryPayload),
      );

      db.prepare("UPDATE applications SET externalRefCode = ? WHERE id = ?").run(docNumber, app.id);
    }

    db.prepare(`
      UPDATE applications
      SET currentInstitutionId = ?, currentStageOrder = ?, status = ?, updatedAt = ?
      WHERE id = ?
    `).run(nextInstitution, nextStageOrder, action, now, app.id);

    const stageMeta = stages[Math.min(stages.length - 1, Math.max(0, nextStageOrder - 1))];
    db.prepare(`
      INSERT INTO application_history (
        applicationId, stageOrder, stageName, institutionId, actorType, actorId, actorName, action, fromStatus, toStatus, note, createdAt
      )
      VALUES (?, ?, ?, ?, 'admin', ?, ?, ?, ?, ?, ?, ?)
    `).run(
      app.id,
      nextStageOrder,
      stageMeta?.stageName || institutions[nextInstitution].shortName,
      admin.institutionId,
      admin.id,
      admin.name,
      actionLabel,
      app.status,
      action,
      note,
      now,
    );

    pushNotification(db, {
      recipientType: "warga",
      recipientId: app.ownerId,
      applicationId: app.id,
      kind: notifKind,
      title: notifTitle,
      message: notifMessage,
    });

    recordAudit(db, {
      actorType: "admin",
      actorId: admin.id,
      actorName: admin.name,
      institutionId: admin.institutionId,
      action: `application_${action}`,
      targetType: "application",
      targetId: app.id,
      metadata: { fromStatus: app.status, toStatus: action, targetInstitutionId: targetInstitutionId ?? null, note },
    });
  });
}

/* ============================================================================
 * SECURE DOCUMENT & ISSUED CERTIFICATE RETRIEVAL
 * ========================================================================== */

export function readAuthorizedDocument(
  actor: { citizenId?: string; admin?: InstitutionAdmin; isSuperAdmin?: boolean },
  documentId: string,
): { fileName: string; mimeType: string; buffer: Buffer } | undefined {
  const db = database();
  const doc = db
    .prepare(`
      SELECT d.*, a.currentInstitutionId
      FROM application_documents d
      JOIN applications a ON a.id = d.applicationId
      WHERE d.id = ?
    `)
    .get(documentId) as unknown as (ApplicationDocumentRecord & { currentInstitutionId: InstitutionId }) | undefined;
  if (!doc) return undefined;

  const isOwner = Boolean(actor.citizenId && doc.ownerId === actor.citizenId);
  const isAuthorizedAdmin = Boolean(
    actor.isSuperAdmin ||
      (actor.admin &&
        (doc.currentInstitutionId === actor.admin.institutionId ||
          db
            .prepare("SELECT 1 FROM application_history WHERE applicationId = ? AND institutionId = ? LIMIT 1")
            .get(doc.applicationId, actor.admin.institutionId))),
  );
  if (!isOwner && !isAuthorizedAdmin) return undefined;

  const filePath = join(uploadsDir(), doc.storedName);
  if (!existsSync(filePath)) return undefined;
  return { fileName: doc.fileName, mimeType: doc.mimeType, buffer: readFileSync(filePath) };
}

export function readAuthorizedIssuedDocument(
  actor: { citizenId?: string; admin?: InstitutionAdmin; isSuperAdmin?: boolean },
  issuedId: string,
): IssuedDocumentRecord | undefined {
  const db = database();
  const doc = plain<IssuedDocumentRecord>(
    db.prepare("SELECT * FROM issued_documents WHERE id = ?").get(issuedId),
  );
  if (!doc) return undefined;
  const isOwner = Boolean(actor.citizenId && doc.ownerId === actor.citizenId);
  const isAdmin = Boolean(actor.isSuperAdmin || (actor.admin && doc.institutionId === actor.admin.institutionId));
  if (!isOwner && !isAdmin) return undefined;
  return doc;
}

/* ============================================================================
 * LIVE 3D MAP BUILDING NOTIFICATION BADGES
 * ========================================================================== */

export function getBuildingMapStats(): Record<BuildingId, BuildingMapStat> {
  const db = database();
  const appCounts = db
    .prepare(`
      SELECT
        currentInstitutionId AS institutionId,
        SUM(CASE WHEN status IN ('diajukan','ditinjau','diajukan_ulang','diteruskan') THEN 1 ELSE 0 END) AS pendingApplications,
        SUM(CASE WHEN status IN ('diajukan','diajukan_ulang') THEN 1 ELSE 0 END) AS newApplications,
        COUNT(*) AS totalApplications
      FROM applications
      GROUP BY currentInstitutionId
    `)
    .all() as {
      institutionId: InstitutionId;
      pendingApplications: number;
      newApplications: number;
      totalApplications: number;
    }[];

  const docCounts = db
    .prepare(`
      SELECT
        a.currentInstitutionId AS institutionId,
        COUNT(*) AS documentsToReview
      FROM application_documents d
      JOIN applications a ON a.id = d.applicationId
      WHERE d.status = 'menunggu' AND a.status NOT IN ('terbit','ditolak')
      GROUP BY a.currentInstitutionId
    `)
    .all() as { institutionId: InstitutionId; documentsToReview: number }[];

  const appByInst = new Map(appCounts.map((r) => [r.institutionId, r]));
  const docByInst = new Map(docCounts.map((r) => [r.institutionId, Number(r.documentsToReview || 0)]));

  const result = {} as Record<BuildingId, BuildingMapStat>;
  for (const inst of institutionList) {
    const counts = appByInst.get(inst.id);
    const pendingApplications = Number(counts?.pendingApplications || 0);
    const newApplications = Number(counts?.newApplications || 0);
    const totalApplications = Number(counts?.totalApplications || 0);
    const documentsToReview = docByInst.get(inst.id) ?? 0;

    let badgeText = "";
    if (pendingApplications > 0) {
      badgeText = `${String(pendingApplications).padStart(2, "0")} Menunggu`;
    } else if (documentsToReview > 0) {
      badgeText = `${String(documentsToReview).padStart(2, "0")} Berkas`;
    }

    result[inst.buildingId] = {
      buildingId: inst.buildingId,
      institutionId: inst.id,
      institutionName: inst.name,
      shortName: inst.shortName,
      pendingApplications,
      newApplications,
      documentsToReview,
      totalApplications,
      badgeText,
      locked: false,
      scope: "all",
    };
  }
  return result;
}

export type MapStatsScope =
  | { role: "super_admin" }
  | { role: "admin_instansi"; institutionId: InstitutionId }
  | { role: "warga"; ownerId: string }
  | { role: "petugas" };

export function getScopedBuildingMapStats(scope: MapStatsScope): Record<BuildingId, BuildingMapStat> {
  if (scope.role === "super_admin") {
    return getBuildingMapStats();
  }

  if (scope.role === "admin_instansi") {
    const all = getBuildingMapStats();
    const scoped = {} as Record<BuildingId, BuildingMapStat>;
    for (const inst of institutionList) {
      if (inst.id === scope.institutionId) {
        scoped[inst.buildingId] = {
          ...all[inst.buildingId],
          locked: false,
          scope: "institution",
        };
      } else {
        scoped[inst.buildingId] = {
          buildingId: inst.buildingId,
          institutionId: inst.id,
          institutionName: inst.name,
          shortName: inst.shortName,
          pendingApplications: 0,
          newApplications: 0,
          documentsToReview: 0,
          totalApplications: 0,
          badgeText: "",
          locked: true,
          scope: "institution",
        };
      }
    }
    return scoped;
  }

  if (scope.role === "warga") {
    const db = database();
    const appCounts = db
      .prepare(`
        SELECT
          currentInstitutionId AS institutionId,
          SUM(CASE WHEN status IN ('diajukan','ditinjau','diajukan_ulang','diteruskan','perlu_revisi') THEN 1 ELSE 0 END) AS pendingApplications,
          SUM(CASE WHEN status IN ('diajukan','diajukan_ulang') THEN 1 ELSE 0 END) AS newApplications,
          COUNT(*) AS totalApplications
        FROM applications
        WHERE ownerId = ?
        GROUP BY currentInstitutionId
      `)
      .all(scope.ownerId) as {
        institutionId: InstitutionId;
        pendingApplications: number;
        newApplications: number;
        totalApplications: number;
      }[];

    const docCounts = db
      .prepare(`
        SELECT
          a.currentInstitutionId AS institutionId,
          COUNT(*) AS documentsToReview
        FROM application_documents d
        JOIN applications a ON a.id = d.applicationId
        WHERE a.ownerId = ? AND d.status IN ('menunggu','perlu_revisi') AND a.status NOT IN ('terbit','ditolak')
        GROUP BY a.currentInstitutionId
      `)
      .all(scope.ownerId) as { institutionId: InstitutionId; documentsToReview: number }[];

    const appByInst = new Map(appCounts.map((r) => [r.institutionId, r]));
    const docByInst = new Map(docCounts.map((r) => [r.institutionId, Number(r.documentsToReview || 0)]));
    const result = {} as Record<BuildingId, BuildingMapStat>;
    for (const inst of institutionList) {
      const counts = appByInst.get(inst.id);
      const pendingApplications = Number(counts?.pendingApplications || 0);
      const newApplications = Number(counts?.newApplications || 0);
      const totalApplications = Number(counts?.totalApplications || 0);
      const documentsToReview = docByInst.get(inst.id) ?? 0;
      const badgeText =
        pendingApplications > 0
          ? `${String(pendingApplications).padStart(2, "0")} Ajuan Anda`
          : "";
      result[inst.buildingId] = {
        buildingId: inst.buildingId,
        institutionId: inst.id,
        institutionName: inst.name,
        shortName: inst.shortName,
        pendingApplications,
        newApplications,
        documentsToReview,
        totalApplications,
        badgeText,
        locked: false,
        scope: "citizen",
      };
    }
    return result;
  }

  // Petugas / read-only public summary
  const result = {} as Record<BuildingId, BuildingMapStat>;
  for (const inst of institutionList) {
    result[inst.buildingId] = {
      buildingId: inst.buildingId,
      institutionId: inst.id,
      institutionName: inst.name,
      shortName: inst.shortName,
      pendingApplications: 0,
      newApplications: 0,
      documentsToReview: 0,
      totalApplications: 0,
      badgeText: "",
      locked: false,
      scope: "public",
    };
  }
  return result;
}

/* ============================================================================
 * LOCAL DEVELOPMENT SEED (IDEMPOTENT, NEVER OVERWRITES EXISTING DATA)
 * ========================================================================== */

let localBootstrapDone = false;

export async function ensureLocalPlatformSeed() {
  const allowDemoSeed =
    process.env.NODE_ENV !== "production" || process.env.CIVITOWN_SEED_DEMO === "1";
  if (!allowDemoSeed || localBootstrapDone) return;

  const db = database();
  const superCount = (db.prepare("SELECT COUNT(*) AS c FROM super_admins").get() as { c: number }).c;
  if (superCount === 0) {
    await provisionSuperAdmin(
      "superadmin",
      process.env.CIVITOWN_SUPER_ADMIN_PASSWORD || "SuperAdminCivitown2026!",
      "Koordinator Utama CIVITOWN",
      "Super Administrator Lintas Instansi",
    );
  }

  const adminCount = (db.prepare("SELECT COUNT(*) AS c FROM institution_admins").get() as { c: number }).c;
  if (adminCount > 0) {
    localBootstrapDone = true;
    return;
  }

  const defaultPass = process.env.CIVITOWN_ADMIN_BOOTSTRAP_PASSWORD || "CivitownAdmin2026!";
  for (const inst of institutionList) {
    await provisionInstitutionAdmin(
      inst.id,
      inst.defaultAdminUsername,
      defaultPass,
      inst.defaultAdminName,
      inst.defaultAdminTitle,
    );
  }

  // Seed one demo citizen + realistic UMKM applications if no applications exist yet
  const appCount = (db.prepare("SELECT COUNT(*) AS c FROM applications").get() as { c: number }).c;
  if (appCount === 0) {
    let citizen = db
      .prepare("SELECT id, name FROM accounts WHERE username = 'warga.demo'")
      .get() as { id: string; name: string } | undefined;
    if (!citizen) {
      const citizenId = randomUUID();
      const citizenHash = await hashPassword(process.env.CIVITOWN_DEMO_CITIZEN_PASSWORD || "WargaCivitown2026!");
      db.prepare("INSERT OR IGNORE INTO accounts (id, username, name, passhash, role) VALUES (?, ?, ?, ?, 'warga')").run(
        citizenId,
        "warga.demo",
        "Dewi Lestari",
        citizenHash,
      );
      citizen = { id: citizenId, name: "Dewi Lestari" };
    }

    const bizKopi = saveBusiness(citizen.id, citizen.name, {
      name: "Kopi Sangrai Nusantara",
      category: "Kopi & Minuman Kemasan",
      kbliCode: "10761",
      kbliTitle: "Industri Pengolahan Kopi & Teh",
      riskLevel: "menengah_rendah",
      scale: "mikro",
      address: "Jl. Kenanga No. 14, Desa Civitown",
      district: "Kecamatan Tengah",
      description: "Usaha sangrai biji kopi robusta dan arabika kemasan rumah tangga untuk pasar lokal dan daring.",
      nibNumber: "8120114291042",
    });

    const bizKeripik = saveBusiness(citizen.id, citizen.name, {
      name: "Dapur Keripik Sari",
      category: "Kuliner & Pangan Olahan",
      kbliCode: "10792",
      kbliTitle: "Industri Kue Basah & Makanan Ringan",
      riskLevel: "rendah",
      scale: "mikro",
      address: "Jl. Melati No. 8, Desa Civitown",
      district: "Kecamatan Timur",
      description: "Produksi keripik pisang dan singkong aneka rasa skala pangan industri rumah tangga.",
      nibNumber: "8120114291099",
    });

    const samplePdf = Buffer.from(
      "%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Count 0 /Kids [] >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n",
      "utf-8",
    );

    // 1. DPMPTSP — Pending NIB verification
    createLicensingApplication(citizen, {
      businessId: bizKopi.id,
      serviceId: "perizinan",
      notes: "Mohon pra-verifikasi KBLI 10761 dan kesiapan berkas untuk pembaruan NIB OSS.",
      files: [
        { requirementCode: "ktp_pemilik", requirementLabel: "Salinan KTP Pemilik Usaha", fileName: "ktp-dewi-lestari.pdf", mimeType: "application/pdf", buffer: samplePdf },
        { requirementCode: "foto_lokasi", requirementLabel: "Foto Lokasi / Tempat Usaha", fileName: "lokasi-sangrai-kopi.pdf", mimeType: "application/pdf", buffer: samplePdf },
      ],
    });

    // 2. Dinas Koperasi & UMKM — Pending UMKM coaching
    createLicensingApplication(citizen, {
      businessId: bizKopi.id,
      serviceId: "umkm",
      notes: "Mengajukan registrasi binaan UMKM serta pendampingan peningkatan desain kemasan ekspor.",
      files: [
        { requirementCode: "ktp_pemilik", requirementLabel: "Salinan KTP Pelaku UMKM", fileName: "ktp-dewi.pdf", mimeType: "application/pdf", buffer: samplePdf },
        { requirementCode: "foto_produk", requirementLabel: "Foto Produk & Kemasan", fileName: "kemasan-kopi.pdf", mimeType: "application/pdf", buffer: samplePdf },
      ],
    });

    // 3. Dinas Kesehatan — Forwarded from DPMPTSP to Dinkes for SPP-IRT technical review
    const sppirtApp = createLicensingApplication(citizen, {
      businessId: bizKeripik.id,
      serviceId: "pangan",
      notes: "Pengajuan verifikasi rancangan label dan sanitasi dapur untuk SPP-IRT keripik pisang.",
      files: [
        { requirementCode: "rancangan_label", requirementLabel: "Rancangan Label Kemasan Produk", fileName: "label-keripik-sari.pdf", mimeType: "application/pdf", buffer: samplePdf },
        { requirementCode: "alur_produksi", requirementLabel: "Daftar Bahan & Alur Produksi", fileName: "alur-produksi-keripik.pdf", mimeType: "application/pdf", buffer: samplePdf },
        { requirementCode: "foto_dapur", requirementLabel: "Foto Ruang Produksi / Dapur", fileName: "dapur-produksi.pdf", mimeType: "application/pdf", buffer: samplePdf },
      ],
    });
    const dpmptspAdmin = db
      .prepare("SELECT id, institutionId, username, name, title FROM institution_admins WHERE institutionId = 'dpmptsp' LIMIT 1")
      .get() as unknown as InstitutionAdmin;
    if (dpmptspAdmin) {
      processApplicationAction(
        dpmptspAdmin,
        sppirtApp.id,
        "diteruskan",
        "Kelengkapan NIB terkonfirmasi. Diteruskan ke Dinas Kesehatan untuk peninjauan teknis label dan keamanan pangan.",
        "dinkes",
      );
    }

    // 4. Dinas Lingkungan Hidup — Pending SPPL
    createLicensingApplication(citizen, {
      businessId: bizKopi.id,
      serviceId: "lingkungan",
      notes: "Pengajuan komitmen pengelolaan kulit kopi dan saluran kebersihan rumah sangrai.",
      files: [
        { requirementCode: "rencana_pengelolaan", requirementLabel: "Uraian Pengelolaan Limbah & Lingkungan", fileName: "sppl-kopi-nusantara.pdf", mimeType: "application/pdf", buffer: samplePdf },
        { requirementCode: "foto_sanitasi", requirementLabel: "Foto Area Produksi & Sarana Kebersihan", fileName: "sanitasi-sangrai.pdf", mimeType: "application/pdf", buffer: samplePdf },
      ],
    });

    // 5. Dinas PUPR — Forwarded to PUPR for building & spatial compliance
    const pbgApp = createLicensingApplication(citizen, {
      businessId: bizKopi.id,
      serviceId: "bangunan",
      notes: "Verifikasi kesesuaian tata ruang ruko produksi Kopi Sangrai Nusantara seluas 72 m2.",
      files: [
        { requirementCode: "denah_bangunan", requirementLabel: "Denah & Sketsa Bangunan Usaha", fileName: "denah-ruko-kopi.pdf", mimeType: "application/pdf", buffer: samplePdf },
        { requirementCode: "bukti_lahan", requirementLabel: "Bukti Penguasaan Lahan / Sewa", fileName: "surat-sewa-ruko.pdf", mimeType: "application/pdf", buffer: samplePdf },
        { requirementCode: "foto_bangunan", requirementLabel: "Foto Eksisting Bangunan", fileName: "tampak-depan-ruko.pdf", mimeType: "application/pdf", buffer: samplePdf },
      ],
    });
    if (dpmptspAdmin) {
      processApplicationAction(
        dpmptspAdmin,
        pbgApp.id,
        "diteruskan",
        "Berkas administrasi pemohon lengkap. Diteruskan ke Dinas PUPR untuk evaluasi tata ruang dan denah bangunan.",
        "pupr",
      );
    }
  }

  localBootstrapDone = true;
}
