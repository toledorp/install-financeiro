import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import nextEnv from "@next/env";

import { hashPassword, verifyPassword } from "../src/lib/auth-crypto.ts";

const { loadEnvConfig } = nextEnv;

test("preserva hash scrypt ao persistir e recarregar pelo Next.js", () => {
  const password = "homolog-password-com-special-$-chars";
  const username = "homolog_admin";
  const passwordHash = hashPassword(password);
  const usersJson = JSON.stringify([{ username, passwordHash }]);
  const persistedUsers = usersJson.replaceAll("$", "\\$");
  const directory = mkdtempSync(join(tmpdir(), "install-auth-"));
  const previousUsers = process.env.MVP_AUTH_USERS;
  const previousSecret = process.env.MVP_AUTH_SESSION_SECRET;

  try {
    writeFileSync(
      join(directory, ".env.local"),
      [
        `MVP_AUTH_USERS='${persistedUsers}'`,
        "MVP_AUTH_SESSION_SECRET='test-session-secret-with-32-characters'",
      ].join("\n"),
      "utf8",
    );
    delete process.env.MVP_AUTH_USERS;
    delete process.env.MVP_AUTH_SESSION_SECRET;
    loadEnvConfig(directory, true, undefined, true);

    const loadedUsers = JSON.parse(process.env.MVP_AUTH_USERS ?? "null") as Array<{
      username: string;
      passwordHash: string;
    }>;
    assert.equal(loadedUsers[0]?.username, username);
    assert.equal(loadedUsers[0]?.passwordHash, passwordHash);
    assert.equal(verifyPassword(password, loadedUsers[0].passwordHash), true);
    assert.equal(
      readFileSync(join(directory, ".env.local"), "utf8").includes(password),
      false,
    );
  } finally {
    if (previousUsers === undefined) delete process.env.MVP_AUTH_USERS;
    else process.env.MVP_AUTH_USERS = previousUsers;
    if (previousSecret === undefined) delete process.env.MVP_AUTH_SESSION_SECRET;
    else process.env.MVP_AUTH_SESSION_SECRET = previousSecret;
    rmSync(directory, { recursive: true, force: true });
  }
});
