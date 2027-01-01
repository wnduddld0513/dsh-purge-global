import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readTuning, writeTuning } from "../lib/tuning.js";
import { acquireMaintenanceLock } from "../lib/maintenance-lock.js";

const cli = fileURLToPath(new URL("../bin/community.js", import.meta.url));

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "purge-tuning-test-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const dir = path.join(home, "dsh-purge");
  fs.mkdirSync(dir);
  return { home, dir, file: path.join(dir, "tuning.json") };
}

test("invalid or unreadable tuning is reported and never replaced", t => {
  const { home, dir, file } = fixture(t);
  for (const raw of ['{"private_custom_key":', "null", "42", '"value"', "[]", "false", ""]) {
    fs.writeFileSync(file, raw);
    for (const action of [() => readTuning(home), () => writeTuning({ rewind: true }, home)]) {
      assert.throws(action, e => e.code === "TUNING_UNREADABLE" &&
        e.message.includes("tuning.json") && !e.message.includes("private_custom_key"));
    }
    assert.equal(fs.readFileSync(file, "utf8"), raw);
    assert.deepEqual(fs.readdirSync(dir), ["tuning.json"]);
  }
  fs.unlinkSync(file);
  fs.mkdirSync(file);
  assert.throws(() => writeTuning({ rewind: true }, home), { code: "TUNING_UNREADABLE" });
  assert.ok(fs.statSync(file).isDirectory());
});

test("rewind CLI protects corrupt settings and accepts a repaired file including unknown fields", t => {
  const { home, file } = fixture(t);
  const run = sub => spawnSync(process.execPath, [cli, "rewind", sub], {
    env: { ...process.env, DSH_HOME: home }, encoding: "utf8",
  });
  assert.equal(readTuning(home).rewind, false);
  assert.equal(run("on").status, 0);
  assert.equal(readTuning(home).rewind, true);
  const raw = '{"rewind":true,"custom":"secret text"';
  fs.writeFileSync(file, raw);
  for (const sub of ["status", "off"]) {
    const r = run(sub);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /tuning\.json/);
    assert.doesNotMatch(r.stderr, /secret text/);
    assert.equal(fs.readFileSync(file, "utf8"), raw);
  }
  fs.writeFileSync(file, raw + "}");
  assert.equal(run("off").status, 0);
  assert.equal(readTuning(home).rewind, false);
  assert.equal(readTuning(home).custom, "secret text");
});

test("overlapping writers report busy without losing unrelated settings", t => {
  const { home, dir, file } = fixture(t);
  fs.writeFileSync(file, '{"custom":1}');
  const guard = acquireMaintenanceLock(dir);
  try {
    assert.throws(() => writeTuning({ rewind: true }, home), { code: "MAINTENANCE_BUSY" });
    assert.equal(fs.readFileSync(file, "utf8"), '{"custom":1}');
  } finally { guard.release(); }
  assert.equal(writeTuning({ rewind: true }, home).custom, 1);
});

test("linked tuning keeps the link, including when the target is missing", { skip: process.platform === "win32" }, t => {
  const { home, file } = fixture(t);
  const target = path.join(home, "shared-settings");
  fs.symlinkSync(target, file);
  assert.throws(() => writeTuning({ rewind: true }, home), { code: "TUNING_UNREADABLE" });
  fs.writeFileSync(target, '{"custom":"keep"}', { mode: 0o640 });
  assert.equal(writeTuning({ rewind: true }, home).custom, "keep");
  assert.ok(fs.lstatSync(file).isSymbolicLink());
  assert.equal(JSON.parse(fs.readFileSync(target)).rewind, true);
  assert.equal(fs.statSync(target).mode & 0o777, 0o640);
});

test("refusal retry rescue is opt-in and invalid values fall back", t => {
  const { home, file } = fixture(t);
  assert.equal(readTuning(home).refusalRetryEffort, "");
  for (const [saved, expected] of [["off", "off"], ["low", "low"], ["HIGH", "high"], ["", ""], ["invalid", ""], [42, ""]]) {
    fs.writeFileSync(file, JSON.stringify({ refusalRetryEffort: saved }));
    assert.equal(readTuning(home).refusalRetryEffort, expected, String(saved));
  }
});

test("refusalRetry defaults on, maxRetries defaults 8 (range 1..10), explicit off persists", t => {
  const { home, file } = fixture(t);
  // Fresh default: on, maxRetries=8, disableSessionTitleLlm=false
  const fresh = readTuning(home);
  assert.equal(fresh.refusalRetry, true);
  assert.equal(fresh.refusalMaxRetries, 8);
  assert.equal(fresh.disableSessionTitleLlm, false);

  // Both legacy tuning.json and v1.9.18 explicit-off files (refusalRetryOptIn: true
  // without v1.9.19's refusalRetryPrefVersion: 2) migrate to default-on.
  // Legacy default refusalMaxRetries=3 (without refusalMaxRetriesPrefVersion: 2)
  // also migrates to the new default 8, while custom legacy counts (e.g. 6) stay intact.
  for (const [legacy, expectedRetry, expectedMax] of [
    [{ refusalRetry: false, refusalMaxRetries: 8 }, true, 8],
    [{ refusalRetry: false, refusalRetryOptIn: true, refusalMaxRetries: 3 }, true, 8],
    [{ refusalRetry: true, refusalRetryPrefVersion: 2, refusalMaxRetries: 3 }, true, 8],
    [{ refusalRetry: false, refusalRetryPrefVersion: 2, refusalMaxRetries: 3 }, false, 8],
    [{ refusalRetry: true, refusalRetryOptIn: true, refusalMaxRetries: 6 }, true, 6],
  ]) {
    fs.writeFileSync(file, JSON.stringify(legacy));
    const migrated = readTuning(home);
    assert.equal(migrated.refusalRetry, expectedRetry);
    assert.equal(migrated.refusalMaxRetries, expectedMax);
  }

  // Saving an unrelated setting after legacy-3 migration keeps the migrated default 8.
  fs.writeFileSync(file, JSON.stringify({ refusalRetry: true, refusalMaxRetries: 3 }));
  assert.equal(writeTuning({ rewind: true }, home).refusalMaxRetries, 8);
  assert.equal(readTuning(home).refusalMaxRetries, 8);

  // Explicit settings via writeTuning persist across reads (including explicit 3, 1, 10).
  for (const value of [1, 3, 10]) {
    const saved = writeTuning({ refusalRetry: true, refusalMaxRetries: value, disableSessionTitleLlm: true }, home);
    assert.equal(saved.refusalRetry, true);
    assert.equal(saved.refusalMaxRetries, value);
    assert.equal(saved.disableSessionTitleLlm, true);
    assert.equal(readTuning(home).refusalRetry, true);
    assert.equal(readTuning(home).refusalMaxRetries, value);
    assert.equal(readTuning(home).disableSessionTitleLlm, true);
  }
  // Explicit 3 also survives subsequent unrelated writes.
  writeTuning({ refusalMaxRetries: 3 }, home);
  assert.equal(writeTuning({ rewind: false }, home).refusalMaxRetries, 3);
  assert.equal(readTuning(home).refusalMaxRetries, 3);
  for (const value of [0, 11, -1, 1.5, "8"]) {
    fs.writeFileSync(file, JSON.stringify({ refusalMaxRetries: value }));
    assert.equal(readTuning(home).refusalMaxRetries, 8, String(value));
  }
  fs.writeFileSync(file, JSON.stringify({ refusalRetry: true, refusalMaxRetries: 6, refusalRetryOptIn: true }));
  const enabled = readTuning(home);
  assert.equal(enabled.refusalRetry, true);
  assert.equal(enabled.refusalMaxRetries, 6);

  // Turning back off persists
  const disabled = writeTuning({ refusalRetry: false, disableSessionTitleLlm: false }, home);
  assert.equal(disabled.refusalRetry, false);
  assert.equal(disabled.disableSessionTitleLlm, false);
  assert.equal(readTuning(home).refusalRetry, false);
  assert.equal(readTuning(home).disableSessionTitleLlm, false);
});

test("reasoning early stop and host neutralization have safe defaults and validation", t => {
  const { home, file } = fixture(t);
  const defaults = readTuning(home);
  assert.equal(defaults.reasoningStop, true);
  assert.equal(defaults.reasoningPrefixChars, 900);
  assert.equal(defaults.neutralizeHostIdentity, false);
  const saved = writeTuning({
    reasoningStop: false,
    reasoningPrefixChars: 1200,
    neutralizeHostIdentity: true,
  }, home);
  assert.equal(saved.reasoningStop, false);
  assert.equal(saved.reasoningPrefixChars, 1200);
  assert.equal(saved.neutralizeHostIdentity, true);
  assert.equal(readTuning(home).neutralizeHostIdentity, true);
  for (const [value, expected] of [[128, 128], [8000, 8000], ["1500", 1500], [0, 900], [9001, 900], ["bad", 900], [12.9, 900]]) {
    fs.writeFileSync(file, JSON.stringify({ reasoningPrefixChars: value }));
    assert.equal(readTuning(home).reasoningPrefixChars, expected, String(value));
  }
  for (const value of ["true", 1, null]) {
    fs.writeFileSync(file, JSON.stringify({ neutralizeHostIdentity: value, reasoningStop: value }));
    assert.equal(readTuning(home).neutralizeHostIdentity, false, String(value));
    assert.equal(readTuning(home).reasoningStop, true, String(value));
  }
});
