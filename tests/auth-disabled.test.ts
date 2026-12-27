import test from "node:test";
import assert from "node:assert/strict";
import { isAuthDisabled } from "../src/lib/mvp-features.ts";

test("bypass somente funciona em desenvolvimento", () => {
  const env: Record<string, string | undefined> = process.env;
  const oldNode = env.NODE_ENV;
  const oldFlag = env.MVP_AUTH_DISABLED;
  try {
    env.MVP_AUTH_DISABLED = "true";
    env.NODE_ENV = "production";
    assert.equal(isAuthDisabled(), false);
    env.NODE_ENV = "development";
    assert.equal(isAuthDisabled(), true);
    env.MVP_AUTH_DISABLED = "false";
    assert.equal(isAuthDisabled(), false);
  } finally {
    if (oldNode === undefined) delete env.NODE_ENV; else env.NODE_ENV = oldNode;
    if (oldFlag === undefined) delete env.MVP_AUTH_DISABLED; else env.MVP_AUTH_DISABLED = oldFlag;
  }
});
