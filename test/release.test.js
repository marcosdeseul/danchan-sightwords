"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { resolveReleaseCommit } = require("../server/release");

test("release commit uses a stable development fallback", () => {
  assert.equal(resolveReleaseCommit({ NODE_ENV: "development" }), "development");
  assert.equal(
    resolveReleaseCommit({
      NODE_ENV: "test",
      SIGHT_WORDS_COMMIT: "not-a-commit",
    }),
    "development",
  );
});

test("release commit preserves valid image metadata outside production", () => {
  assert.equal(
    resolveReleaseCommit({
      NODE_ENV: "test",
      SIGHT_WORDS_COMMIT: "012345abcdef",
    }),
    "012345abcdef",
  );
});

test("production requires exact lowercase commit metadata", () => {
  assert.equal(
    resolveReleaseCommit({
      NODE_ENV: "production",
      SIGHT_WORDS_COMMIT: "012345abcdef",
    }),
    "012345abcdef",
  );

  assert.throws(
    () => resolveReleaseCommit({ NODE_ENV: "production" }),
    /SIGHT_WORDS_COMMIT must be exactly 12 lowercase hexadecimal characters/,
  );
  assert.throws(
    () =>
      resolveReleaseCommit({
        NODE_ENV: "production",
        SIGHT_WORDS_COMMIT: "012345ABCDEf",
      }),
    /SIGHT_WORDS_COMMIT must be exactly 12 lowercase hexadecimal characters/,
  );
});
