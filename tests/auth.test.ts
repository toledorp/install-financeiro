import assert from "node:assert/strict";
import test from "node:test";

import { hashAuthToken, hashPassword, verifyCsrfToken, verifyPassword } from "../src/lib/auth-crypto.ts";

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

test("validates CSRF tokens against the session hash", () => {
  const secret = "secret-de-teste-com-tamanho-suficiente";
  const token = "csrf-token";
  const hash = hashAuthToken(token, secret);
  assert.equal(verifyCsrfToken(token, hash, secret), true);
  assert.equal(verifyCsrfToken("outro-token", hash, secret), false);
  assert.equal(verifyCsrfToken(token, hash, "outro-segredo"), false);
});
