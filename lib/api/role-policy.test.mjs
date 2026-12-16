import test from "node:test";
import assert from "node:assert/strict";
import { canManageUser, generationCreditCost, roleForNewUser, usesPresetOnly } from "./role-policy.ts";

test("Admin and Reseller require presets; Admin generation is free while Reseller uses preset cost", () => {
  assert.equal(usesPresetOnly("admin"), true);
  assert.equal(usesPresetOnly("reseller"), true);
  assert.equal(usesPresetOnly("owner"), false);
  assert.equal(generationCreditCost("admin", 75), 0);
  assert.equal(generationCreditCost("owner", 75), 0);
  assert.equal(generationCreditCost("reseller", 75), 75);
});

test("Owner may create only Admin or Reseller roles", () => {
  assert.equal(roleForNewUser("owner", "admin"), "admin");
  assert.equal(roleForNewUser("owner", "reseller"), "reseller");
  assert.equal(roleForNewUser("owner"), null);
  assert.equal(roleForNewUser("owner", "owner"), null);
});

test("Admin can create Resellers only and cannot escalate", () => {
  assert.equal(roleForNewUser("admin", "reseller"), "reseller");
  assert.equal(roleForNewUser("admin"), "reseller");
  assert.equal(roleForNewUser("admin", "admin"), null);
  assert.equal(roleForNewUser("admin", "owner"), null);
});

test("Admin manages only their own Resellers; Owner can manage both account roles", () => {
  assert.equal(canManageUser("admin", "admin-a", "reseller", "admin-a"), true);
  assert.equal(canManageUser("admin", "admin-a", "reseller", "admin-b"), false);
  assert.equal(canManageUser("admin", "admin-a", "admin", "admin-a"), false);
  assert.equal(canManageUser("owner", "owner-id", "reseller", "admin-b"), true);
  assert.equal(canManageUser("owner", "owner-id", "admin", "owner-id"), true);
});
