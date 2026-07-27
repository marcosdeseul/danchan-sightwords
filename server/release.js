"use strict";

const COMMIT_PATTERN = /^[0-9a-f]{12}$/;

function resolveReleaseCommit(environment = process.env) {
  const commit = environment.SIGHT_WORDS_COMMIT;

  if (environment.NODE_ENV === "production") {
    if (!COMMIT_PATTERN.test(commit || "")) {
      throw new Error(
        "SIGHT_WORDS_COMMIT must be exactly 12 lowercase hexadecimal characters in production.",
      );
    }

    return commit;
  }

  return COMMIT_PATTERN.test(commit || "") ? commit : "development";
}

module.exports = {
  resolveReleaseCommit,
};
