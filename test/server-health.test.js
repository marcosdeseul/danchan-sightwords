"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

test("health reports the immutable release commit without caching", async (context) => {
  const dbPath = require.resolve("../server/db");
  const releasePath = require.resolve("../server/release");
  const serverPath = require.resolve("../server/server");
  const originalDbModule = require.cache[dbPath];
  const originalNodeEnv = process.env.NODE_ENV;
  const originalCommit = process.env.SIGHT_WORDS_COMMIT;

  require.cache[dbPath] = {
    exports: {
      pool: {},
      query: async () => ({ rows: [{ "?column?": 1 }] }),
    },
  };
  delete require.cache[releasePath];
  delete require.cache[serverPath];
  process.env.NODE_ENV = "test";
  process.env.SIGHT_WORDS_COMMIT = "012345abcdef";

  const { createApp } = require("../server/server");
  const app = createApp();
  context.after(() => {
    delete require.cache[releasePath];
    delete require.cache[serverPath];
    if (originalDbModule) {
      require.cache[dbPath] = originalDbModule;
    } else {
      delete require.cache[dbPath];
    }
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
    if (originalCommit === undefined) {
      delete process.env.SIGHT_WORDS_COMMIT;
    } else {
      process.env.SIGHT_WORDS_COMMIT = originalCommit;
    }
  });

  const healthLayer = app.router.stack.find(
    (layer) => layer.route?.path === "/api/health",
  );
  assert.ok(healthLayer, "health route should be registered");

  const headers = new Map();
  const payload = await new Promise((resolve, reject) => {
    healthLayer.route.stack[0].handle(
      {},
      {
        set(name, value) {
          headers.set(name.toLowerCase(), value);
          return this;
        },
        json(value) {
          resolve(value);
        },
      },
      reject,
    );
  });

  assert.equal(headers.get("cache-control"), "no-store");
  assert.deepEqual(payload, {
    ok: true,
    commit: "012345abcdef",
  });
});
