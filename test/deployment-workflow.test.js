"use strict";

const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const workflowPath = path.join(
  __dirname,
  "..",
  ".github",
  "workflows",
  "ci.yml",
);
const replacementSetupPath = path.join(
  __dirname,
  "..",
  "scripts",
  "setup-replacement-vm.sh",
);
const deploySudoersPath = path.join(
  __dirname,
  "..",
  "ops",
  "deploy",
  "sight-words-github-sudoers",
);
const detachedExecPath = path.join(
  __dirname,
  "..",
  "scripts",
  "alpacon-exec-detached.sh",
);
const copyWithBackoffPath = path.join(
  __dirname,
  "..",
  "scripts",
  "alpacon-cp-with-backoff.sh",
);
const deploymentGuidePath = path.join(
  __dirname,
  "..",
  "docs",
  "deploying-with-github-actions.md",
);

function runDetachedExec(
  terminalStatus,
  terminalOutput,
  {
    pendingOutput = "command is still running (status: verifying).",
    pendingStatus = 0,
    repeatPending = false,
    timeoutSeconds = 5,
  } = {},
) {
  const mockDirectory = fs.mkdtempSync(
    path.join(os.tmpdir(), "sight-words-alpacon-"),
  );
  const mockPath = path.join(mockDirectory, "alpacon");
  const statePath = path.join(mockDirectory, "polled");
  fs.writeFileSync(
    mockPath,
    `#!/usr/bin/env bash
set -Eeuo pipefail
if [[ " $* " == *" --output json exec --detach "* ]]; then
  printf '{"job_id":"job-123"}\\n'
  exit 0
fi
if [[ " $* " == *" exec logs job-123 "* ]]; then
  if [[ "\${MOCK_REPEAT_PENDING}" == "true" || ! -f "\${MOCK_STATE_PATH}" ]]; then
    touch "\${MOCK_STATE_PATH}"
    printf '%s\\n' "\${MOCK_PENDING_OUTPUT}"
    exit "\${MOCK_PENDING_STATUS}"
  fi
  printf '%s\\n' "\${MOCK_TERMINAL_OUTPUT}"
  exit "\${MOCK_TERMINAL_STATUS}"
fi
exit 99
`,
    { mode: 0o755 },
  );

  try {
    return childProcess.spawnSync(
      detachedExecPath,
      ["sightwordsdeploy", "production", "sudo", "-n", "check"],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          MOCK_PENDING_OUTPUT: pendingOutput,
          MOCK_PENDING_STATUS: String(pendingStatus),
          MOCK_REPEAT_PENDING: String(repeatPending),
          MOCK_STATE_PATH: statePath,
          MOCK_TERMINAL_OUTPUT: terminalOutput,
          MOCK_TERMINAL_STATUS: String(terminalStatus),
          PATH: `${mockDirectory}:${process.env.PATH}`,
          SIGHT_WORDS_ALPACON_POLL_SECONDS: "0",
          SIGHT_WORDS_ALPACON_TIMEOUT_SECONDS: String(timeoutSeconds),
        },
      },
    );
  } finally {
    fs.rmSync(mockDirectory, { recursive: true, force: true });
  }
}

function runCopyWithBackoff(
  terminalStatus,
  terminalOutput,
  {
    initialOutput = "upload complete",
    initialStatus = 0,
    timeoutSeconds = 5,
  } = {},
) {
  const mockDirectory = fs.mkdtempSync(
    path.join(os.tmpdir(), "sight-words-alpacon-copy-"),
  );
  const mockPath = path.join(mockDirectory, "alpacon");
  const statePath = path.join(mockDirectory, "copied");
  fs.writeFileSync(
    mockPath,
    `#!/usr/bin/env bash
set -Eeuo pipefail
if [[ " $* " == *" cp -u sightwordsdeploy source.tar production:/release.tar "* ]]; then
  if [[ ! -f "\${MOCK_STATE_PATH}" ]]; then
    touch "\${MOCK_STATE_PATH}"
    printf '%s\\n' "\${MOCK_INITIAL_OUTPUT}"
    exit "\${MOCK_INITIAL_STATUS}"
  fi
  printf '%s\\n' "\${MOCK_TERMINAL_OUTPUT}"
  exit "\${MOCK_TERMINAL_STATUS}"
fi
exit 99
`,
    { mode: 0o755 },
  );

  try {
    return childProcess.spawnSync(
      copyWithBackoffPath,
      ["sightwordsdeploy", "source.tar", "production:/release.tar"],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          MOCK_INITIAL_OUTPUT: initialOutput,
          MOCK_INITIAL_STATUS: String(initialStatus),
          MOCK_STATE_PATH: statePath,
          MOCK_TERMINAL_OUTPUT: terminalOutput,
          MOCK_TERMINAL_STATUS: String(terminalStatus),
          PATH: `${mockDirectory}:${process.env.PATH}`,
          SIGHT_WORDS_ALPACON_UPLOAD_TIMEOUT_SECONDS: String(timeoutSeconds),
        },
      },
    );
  } finally {
    fs.rmSync(mockDirectory, { recursive: true, force: true });
  }
}

test("production workflow uses the isolated non-root deployment account", () => {
  const workflow = fs.readFileSync(workflowPath, "utf8");

  assert.match(
    workflow,
    /deploy:[\s\S]*?runs-on: ubuntu-24\.04-arm[\s\S]*?environment: production/,
  );
  assert.doesNotMatch(workflow, /docker\/setup-qemu-action/);
  assert.doesNotMatch(workflow, /username:\s+root/);
  assert.match(
    workflow,
    /sudo -n \/usr\/local\/sbin\/sight-words-deploy check/,
  );
  assert.match(
    workflow,
    /sudo -n \/usr\/local\/sbin\/sight-words-deploy deploy/,
  );
  assert.doesNotMatch(
    workflow,
    /(?:run|script): \/usr\/local\/sbin\/sight-words-deploy (?:check|deploy)/,
  );
  assert.match(
    workflow,
    /alpacon login "\$\{ALPACON_WORKSPACE_URL\}" -t "\$\{ALPACON_API_TOKEN\}"/,
  );
  assert.equal(
    workflow.match(/\.\/scripts\/alpacon-cp-with-backoff\.sh \\/g)?.length,
    3,
  );
  assert.match(
    workflow,
    /archive_path \}\}" \\\n\s+"\$\{ALPACON_TARGET_SERVER\}:\/var\/tmp\/sight-words-deploy\/release\.tar"/,
  );
  assert.match(
    workflow,
    /checksum_path \}\}" \\\n\s+"\$\{ALPACON_TARGET_SERVER\}:\/var\/tmp\/sight-words-deploy\/release\.tar\.sha256"/,
  );
  assert.match(
    workflow,
    /commit_path \}\}" \\\n\s+"\$\{ALPACON_TARGET_SERVER\}:\/var\/tmp\/sight-words-deploy\/release\.commit"/,
  );
  assert.doesNotMatch(
    workflow,
    /"\$\{ALPACON_TARGET_SERVER\}:\/var\/tmp\/sight-words-deploy\/"/,
  );
  assert.doesNotMatch(workflow, /\/var\/tmp\/sight-words-deploy\/[^"\n]*\*/);
  assert.doesNotMatch(workflow, /uploaded_file:(?:bulk|bulk_upload)/);
  assert.doesNotMatch(workflow, /alpacon-(?:websh|cp)-action/);
});

test("detached Alpacon execution polls terminal results without eval", () => {
  const detachedExec = fs.readFileSync(detachedExecPath, "utf8");

  assert.match(detachedExec, /alpacon --output json exec \\\n\s+--detach/);
  assert.match(detachedExec, /jq -er '\.job_id/);
  assert.match(detachedExec, /alpacon exec logs "\$\{job_id\}"/);
  assert.match(detachedExec, /command is still running \(status:/);
  assert.match(detachedExec, /command is awaiting approval \(status:/);
  assert.match(
    detachedExec,
    /Request\\ was\\ throttled\\\.\\ Expected\\ available\\ in/,
  );
  assert.match(detachedExec, /SIGHT_WORDS_ALPACON_POLL_SECONDS:-10/);
  assert.match(detachedExec, /exit "\$\{command_status\}"/);
  assert.doesNotMatch(detachedExec, /\beval\b/);
});

test("deployment guide requires command read for detached polling", () => {
  const deploymentGuide = fs.readFileSync(deploymentGuidePath, "utf8");

  assert.match(
    deploymentGuide,
    /`server:read`,\s+`uploaded_file:create`, `uploaded_file:upload`, `uploaded_file:status`,\s+`command:create`, and `command:read`/,
  );
  assert.match(
    deploymentGuide,
    /unscoped `command:read` permission[\s\S]*token's server and command ACLs/,
  );
  assert.match(
    deploymentGuide,
    /`alpacon exec logs`[\s\S]*`command:read`/,
  );
  assert.match(
    deploymentGuide,
    /Do not grant `uploaded_file:read`,\s+`uploaded_file:bulk`, `uploaded_file:bulk_upload`/,
  );
});

test("detached Alpacon execution polls and returns remote status", () => {
  const success = runDetachedExec(0, "remote check passed");
  const failure = runDetachedExec(17, "remote check failed");

  assert.equal(success.status, 0);
  assert.match(success.stdout, /Alpacon command submitted: job-123/);
  assert.match(success.stdout, /remote check passed/);
  assert.equal(failure.status, 17);
  assert.match(failure.stdout, /remote check failed/);
});

test("detached Alpacon execution waits for command approval", () => {
  const approved = runDetachedExec(0, "approved deploy passed", {
    pendingOutput:
      "command is awaiting approval (status: awaiting_approval).",
  });
  const timedOut = runDetachedExec(0, "must not be reached", {
    pendingOutput:
      "command is awaiting approval (status: awaiting_approval).",
    repeatPending: true,
    timeoutSeconds: 1,
  });

  assert.equal(approved.status, 0);
  assert.match(approved.stdout, /approved deploy passed/);
  assert.equal(timedOut.status, 124);
  assert.doesNotMatch(timedOut.stdout, /must not be reached/);
  assert.match(timedOut.stderr, /Timed out waiting for Alpacon command job-123/);
});

test("detached Alpacon execution backs off after API throttling", () => {
  const recovered = runDetachedExec(0, "remote result after throttle", {
    pendingOutput:
      "Error: failed to fetch command result: Request was throttled. Expected available in 0 seconds.",
    pendingStatus: 1,
  });

  assert.equal(recovered.status, 0);
  assert.match(recovered.stdout, /remote result after throttle/);
});

test("Alpacon uploads retry only after an explicit throttle response", () => {
  const copyWithBackoff = fs.readFileSync(copyWithBackoffPath, "utf8");
  const recovered = runCopyWithBackoff(0, "upload complete", {
    initialOutput:
      "Request was throttled. Expected available in 0 seconds.",
    initialStatus: 1,
  });
  const failure = runCopyWithBackoff(17, "must not be reached", {
    initialOutput: "upload denied",
    initialStatus: 17,
  });

  assert.match(copyWithBackoff, /alpacon cp/);
  assert.match(
    copyWithBackoff,
    /Request\\ was\\ throttled\\\.\\ Expected\\ available\\ in/,
  );
  assert.match(copyWithBackoff, /SIGHT_WORDS_ALPACON_UPLOAD_TIMEOUT_SECONDS/);
  assert.equal(recovered.status, 0);
  assert.match(recovered.stdout, /upload complete/);
  assert.match(recovered.stderr, /retrying in 0 seconds/);
  assert.equal(failure.status, 17);
  assert.match(failure.stderr, /upload denied/);
  assert.doesNotMatch(failure.stdout, /must not be reached/);
});

test("replacement setup provisions the isolated upload account", () => {
  const setup = fs.readFileSync(replacementSetupPath, "utf8");
  const sudoers = fs.readFileSync(deploySudoersPath, "utf8");

  assert.match(setup, /readonly DEPLOY_UPLOAD_USER=sightwordsdeploy/);
  assert.match(setup, /readonly DEPLOY_UPLOAD_MIN_UID=1000/);
  assert.match(setup, /readonly DEPLOY_UPLOAD_MAX_UID=60000/);
  assert.match(setup, /useradd \\\n\s+--user-group/);
  assert.doesNotMatch(setup, /useradd \\\n\s+--system/);
  assert.match(
    setup,
    /account_uid >= DEPLOY_UPLOAD_MIN_UID[\s\S]*account_uid <= DEPLOY_UPLOAD_MAX_UID/,
  );
  assert.match(setup, /usermod --lock "\$\{DEPLOY_UPLOAD_USER\}"/);
  assert.match(
    setup,
    /-o "\$\{DEPLOY_UPLOAD_USER\}" \\\n[\s\S]*-g "\$\{DEPLOY_UPLOAD_USER\}" \\\n[\s\S]*\/var\/tmp\/sight-words-deploy/,
  );
  assert.match(
    setup,
    /install -d -o root -g root -m 0700 \/var\/lib\/sight-words-deploy/,
  );
  assert.match(
    setup,
    /visudo -cf "\$\{DEPLOY_ASSET_DIR\}\/sight-words-github-sudoers"/,
  );
  assert.match(
    setup,
    /install -o root -g root -m 0440 \\\n\s+"\$\{DEPLOY_ASSET_DIR\}\/sight-words-github-sudoers" \\\n\s+"\$\{DEPLOY_SUDOERS_FILE\}"/,
  );
  assert.equal(
    sudoers,
    "sightwordsdeploy ALL=(root) NOPASSWD: " +
      "/usr/local/sbin/sight-words-deploy check, " +
      "/usr/local/sbin/sight-words-deploy deploy\n",
  );
  assert.doesNotMatch(sudoers, /\bALL\b\s*$/m);
});
