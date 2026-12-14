import assert from "node:assert/strict";
import test from "node:test";

import { hashPassword, verifyPassword } from "../src/lib/auth-crypto.ts";

test("hashes passwords without storing the clear text", () => {
  const password = "senha-de-teste-segura";
  const encoded = hashPassword(password);
  assert.notEqual(encoded, password);
  assert.match(encoded, /^scrypt\$/);
  assert.equal(verifyPassword(password, encoded), true);
  assert.equal(verifyPassword("senha-incorreta", encoded), false);
});

test("rejects malformed password hashes", () => {
  assert.equal(verifyPassword("qualquer", "invalid"), false);
  assert.equal(verifyPassword("qualquer", "scrypt$bad$bad"), false);
});
