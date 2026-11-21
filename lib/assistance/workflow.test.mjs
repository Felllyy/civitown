import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  authenticate, createRequest, issueSession, listRequests, provisionStaff, readRequest, readSession,
  registerAccount, revokeSession, updateRequest
} from "./store.ts";

test("pendampingan persists the consultation and keeps citizen and staff access scoped", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "civitown-consultation-"));
  process.env.CIVITOWN_DB_PATH = join(directory, "cases.sqlite");
  t.after(() => rm(directory, { recursive: true, force: true }));
  const password = randomUUID();
  const owner = await registerAccount("Ratna", "ratna", password);
  const guest = await registerAccount("Ari", "ari", randomUUID());
  assert.equal(owner.role, "warga");
  await assert.rejects(() => registerAccount("Ratna", "RATNA", randomUUID()));
  await assert.rejects(() => authenticate("ratna", randomUUID()));
  assert.equal((await authenticate("RATNA", password)).id, owner.id);
  await assert.rejects(() => provisionStaff("ratna", randomUUID(), "Tim"));
  const staffPassword = randomUUID();
  await provisionStaff("meja", staffPassword, "Tim pendampingan");
  const staff = await authenticate("meja", staffPassword);
  assert.equal(staff.role, "petugas");
  const token = issueSession(owner.id);
  assert.equal(readSession(token)?.id, owner.id);
  revokeSession(token);
  assert.equal(readSession(token), undefined);

  const submitKey = randomUUID();
  const input = [owner, "perizinan", "Bidang usaha untuk katering", "Mohon arahan untuk menemukan pilihan bidang usaha.", submitKey];
  const id = createRequest(...input);
  assert.equal(createRequest(...input), id);
  assert.equal(listRequests(owner).length, 1);
  assert.equal(listRequests(staff).length, 1);
  assert.deepEqual(listRequests(guest), []);
  assert.equal(readRequest(guest, id), undefined);
  assert.throws(() => updateRequest(guest, id, "balas", "Halo", "diajukan", randomUUID()));
  assert.throws(() => updateRequest(owner, id, "ditinjau", "", "diajukan", randomUUID()));
  updateRequest(staff, id, "ditinjau", "", "diajukan", randomUUID());
  assert.throws(() => updateRequest(staff, id, "selesai", "", "diajukan", randomUUID()));
  assert.throws(() => updateRequest(staff, id, "perlu_info", "", "ditinjau", randomUUID()));
  updateRequest(staff, id, "perlu_info", "Apakah usaha memasak sesuai pesanan?", "ditinjau", randomUUID());
  const replyKey = randomUUID();
  updateRequest(owner, id, "balas", "Ya, berdasarkan pesanan pelanggan.", "perlu_info", replyKey);
  updateRequest(owner, id, "balas", "Ya, berdasarkan pesanan pelanggan.", "perlu_info", replyKey);
  updateRequest(staff, id, "balas", "Berikut langkah pada panduan OSS.", "ditinjau", randomUUID());
  updateRequest(owner, id, "selesai", "Terima kasih.", "ditinjau", randomUUID());
  assert.throws(() => updateRequest(owner, id, "balas", "Satu lagi.", "selesai", randomUUID()));
  const snapshot = readRequest(owner, id);
  assert.equal(snapshot.request.status, "selesai");
  assert.deepEqual(snapshot.events.map((entry) => entry.status), ["diajukan", "ditinjau", "perlu_info", "ditinjau", null, "selesai"]);

  const url = new URL("./store.ts", import.meta.url).href;
  const persisted = execFileSync(process.execPath, ["--input-type=module", "-e",
    `import { readRequest } from ${JSON.stringify(url)}; const r=readRequest(${JSON.stringify(owner)},${JSON.stringify(id)}); console.log(r.request.status,r.events.length)`
  ], { encoding: "utf8", env: { ...process.env, NODE_NO_WARNINGS: "1" } });
  assert.equal(persisted.trim(), "selesai 6");
});
