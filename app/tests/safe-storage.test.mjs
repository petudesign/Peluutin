import test from "node:test";
import assert from "node:assert/strict";

const store = new Map();
let quotaFull = false;
let storageBlocked = false;
globalThis.localStorage = {
  getItem: (key) => { if (storageBlocked) throw new Error("SecurityError"); return store.has(key) ? store.get(key) : null; },
  setItem: (key, value) => {
    if (storageBlocked) throw new Error("SecurityError");
    if (quotaFull) throw Object.assign(new Error("Quota exceeded"), { name: "QuotaExceededError" });
    store.set(key, String(value));
  },
  removeItem: (key) => { store.delete(key); },
};
console.warn = () => {};

const { isStorageFailing, onStorageFailureChange, preserveUnreadable, readStorage, unreadableStorageKey, writeStorage } = await import("../src/data/safeStorage.ts");

test("a refused write returns false instead of throwing and reports the failure once", () => {
  const changes = [];
  const unsubscribe = onStorageFailureChange((failing) => changes.push(failing));
  quotaFull = true;
  assert.equal(writeStorage("a", "1"), false);
  assert.equal(writeStorage("b", "1"), false);
  assert.equal(isStorageFailing(), true);
  quotaFull = false;
  assert.equal(writeStorage("a", "1"), true);
  assert.equal(isStorageFailing(), true, "b still has not been saved");
  assert.equal(writeStorage("b", "1"), true);
  assert.equal(isStorageFailing(), false);
  assert.deepEqual(changes, [true, false]);
  unsubscribe();
});

test("a blocked storage read returns null instead of throwing", () => {
  storageBlocked = true;
  assert.equal(readStorage("a"), null);
  storageBlocked = false;
});

test("keeps the first copy of unreadable data", () => {
  preserveUnreadable("teams", "original");
  preserveUnreadable("teams", "later");
  assert.equal(store.get(unreadableStorageKey("teams")), "original");
});
