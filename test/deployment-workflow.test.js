"use strict";

const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const repositoryRoot = path.join(__dirname, "..");
const workflowPath = path.join(repositoryRoot, ".github", "workflows", "ci.yml");
const setupPath = path.join(repositoryRoot, "scripts", "setup-replacement-vm.sh");
const copyPath = path.join(repositoryRoot, "scripts", "alpacon-cp-with-backoff.sh");
const healthPollPath = path.join(
  repositoryRoot,
  "scripts",
  "wait-for-release-health.sh",
);
const pathUnitPath = path.join(
  repositoryRoot,
  "ops",
  "deploy",
  "sight-words-deploy.path",
);
const serviceUnitPath = path.join(
  repositoryRoot,
  "ops",
  "deploy",
  "sight-words-deploy.service",
);
const deploymentGuidePath = path.join(
  repositoryRoot,
  "docs",
  "deploying-with-github-actions.md",
);
const applicationIamGuidePath = path.join(
  repositoryRoot,
  "docs",
  "configuring-alpacon-application-iam-for-github-actions.md",
);

function runCopyWithBackoff(initialStatus, initialOutput, terminalStatus, terminalOutput) {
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
      copyPath,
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
          SIGHT_WORDS_ALPACON_UPLOAD_TIMEOUT_SECONDS: "5",
        },
      },
    );
  } finally {
    fs.rmSync(mockDirectory, { recursive: true, force: true });
  }
}

function runHealthPoll(responses) {
  const mockDirectory = fs.mkdtempSync(
    path.join(os.tmpdir(), "sight-words-health-poll-"),
  );
  const mockPath = path.join(mockDirectory, "curl");
  const statePath = path.join(mockDirectory, "count");
  fs.writeFileSync(
    mockPath,
    `#!/usr/bin/env bash
set -Eeuo pipefail
count=0
if [[ -f "\${MOCK_STATE_PATH}" ]]; then
  count=$(cat "\${MOCK_STATE_PATH}")
fi
response=$(printf '%s' "\${MOCK_RESPONSES}" | jq -r --argjson index "$count" '.[$index] // .[-1]')
printf '%s' "$((count + 1))" >"\${MOCK_STATE_PATH}"
printf '%s\\n' "$response"
`,
    { mode: 0o755 },
  );

  try {
    return childProcess.spawnSync(
      healthPollPath,
      ["https://words.example/api/health", "012345abcdef"],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          MOCK_RESPONSES: JSON.stringify(responses),
          MOCK_STATE_PATH: statePath,
          PATH: `${mockDirectory}:${process.env.PATH}`,
          SIGHT_WORDS_HEALTH_POLL_SECONDS: "0",
          SIGHT_WORDS_HEALTH_TIMEOUT_SECONDS: "1",
        },
      },
    );
  } finally {
    fs.rmSync(mockDirectory, { recursive: true, force: true });
  }
}

test("production workflow uses upload-only Alpacon activation", () => {
  const workflow = fs.readFileSync(workflowPath, "utf8");

  assert.match(
    workflow,
    /deploy:[\s\S]*?runs-on: ubuntu-24\.04-arm[\s\S]*?environment: production/,
  );
  assert.match(
    workflow,
    /github\.event_name == 'workflow_dispatch'[\s\S]*vars\.PRODUCTION_DEPLOY_ENABLED == 'true'/,
  );
  assert.match(workflow, /ALPACON_DEPLOY_USER: \$\{\{ vars\.ALPACON_DEPLOY_USER \}\}/);
  assert.doesNotMatch(workflow, /username:\s+root/);
  assert.doesNotMatch(workflow, /alpacon exec|alpacon-exec-detached|sudo -n/);
  assert.doesNotMatch(workflow, /docker\/setup-qemu-action/);
  assert.equal(
    workflow.match(/\.\/scripts\/alpacon-cp-with-backoff\.sh \\/g)?.length,
    4,
  );

  const archiveIndex = workflow.indexOf(
    "${ALPACON_TARGET_SERVER}:/var/tmp/sight-words-deploy/release.tar",
  );
  const checksumIndex = workflow.indexOf(
    "${ALPACON_TARGET_SERVER}:/var/tmp/sight-words-deploy/release.tar.sha256",
  );
  const commitIndex = workflow.indexOf(
    "${ALPACON_TARGET_SERVER}:/var/tmp/sight-words-deploy/release.commit",
  );
  const readyIndex = workflow.indexOf(
    "${ALPACON_TARGET_SERVER}:/var/tmp/sight-words-deploy/release.ready",
  );
  assert.ok(archiveIndex > 0);
  assert.ok(checksumIndex > archiveIndex);
  assert.ok(commitIndex > checksumIndex);
  assert.ok(readyIndex > commitIndex);
  assert.match(
    workflow,
    /wait-for-release-health\.sh[\s\S]*steps\.image\.outputs\.commit_sha/,
  );
});

test("systemd trigger is root-owned, argument-free, and narrowly hardened", () => {
  const pathUnit = fs.readFileSync(pathUnitPath, "utf8");
  const serviceUnit = fs.readFileSync(serviceUnitPath, "utf8");

  assert.match(
    pathUnit,
    /PathChanged=\/var\/tmp\/sight-words-deploy\/release\.ready/,
  );
  assert.match(pathUnit, /Unit=sight-words-deploy\.service/);
  assert.match(
    serviceUnit,
    /ConditionPathExists=\/var\/tmp\/sight-words-deploy\/release\.ready/,
  );
  assert.match(
    serviceUnit,
    /ExecStart=\/usr\/local\/sbin\/sight-words-deploy deploy/,
  );
  assert.match(serviceUnit, /User=root/);
  assert.match(serviceUnit, /NoNewPrivileges=true/);
  assert.match(serviceUnit, /ProtectHome=true/);
  assert.match(serviceUnit, /ProtectSystem=full/);
  assert.doesNotMatch(serviceUnit, /PrivateTmp=true/);
});

test("replacement setup installs the trigger and removes legacy sudoers", () => {
  const setup = fs.readFileSync(setupPath, "utf8");

  assert.match(setup, /readonly DEPLOY_UPLOAD_USER=sightwordsdeploy/);
  assert.match(setup, /readonly DEPLOY_UPLOAD_MIN_UID=1000/);
  assert.match(setup, /readonly DEPLOY_UPLOAD_MAX_UID=60000/);
  assert.match(setup, /useradd \\\n\s+--user-group/);
  assert.doesNotMatch(setup, /useradd \\\n\s+--system/);
  assert.match(setup, /usermod --lock "\$\{DEPLOY_UPLOAD_USER\}"/);
  assert.match(
    setup,
    /systemd-analyze verify "\$\{DEPLOY_PATH_UNIT\}" "\$\{DEPLOY_SERVICE_UNIT\}"/,
  );
  assert.match(setup, /systemctl enable --now sight-words-deploy\.path/);
  assert.match(setup, /rm -f "\$\{LEGACY_DEPLOY_SUDOERS_FILE\}"/);
  assert.doesNotMatch(setup, /NOPASSWD/);
  assert.equal(
    fs.existsSync(
      path.join(repositoryRoot, "ops", "deploy", "sight-words-github-sudoers"),
    ),
    false,
  );
  assert.equal(
    fs.existsSync(
      path.join(repositoryRoot, "scripts", "alpacon-exec-detached.sh"),
    ),
    false,
  );
});

test("image builders bind and inspect exact commit metadata", () => {
  const dockerfile = fs.readFileSync(path.join(repositoryRoot, "Dockerfile"), "utf8");
  const ciBuilder = fs.readFileSync(
    path.join(repositoryRoot, "scripts", "build-ci-image-archive.sh"),
    "utf8",
  );
  const manualBuilder = fs.readFileSync(
    path.join(repositoryRoot, "scripts", "build-image-archive.sh"),
    "utf8",
  );

  assert.match(dockerfile, /ARG SIGHT_WORDS_COMMIT/);
  assert.match(dockerfile, /ENV SIGHT_WORDS_COMMIT=\$\{SIGHT_WORDS_COMMIT\}/);
  assert.match(
    dockerfile,
    /LABEL org\.opencontainers\.image\.revision=\$\{SIGHT_WORDS_COMMIT\}/,
  );
  for (const builder of [ciBuilder, manualBuilder]) {
    assert.match(builder, /--build-arg "SIGHT_WORDS_COMMIT=\$\{commit_sha\}"/);
    assert.match(builder, /org\.opencontainers\.image\.revision/);
  }
});

test("routed health poll waits for the exact commit and times out closed", () => {
  const success = runHealthPoll([
    '{"ok":true,"commit":"111111111111"}',
    '{"ok":true,"commit":"012345abcdef"}',
  ]);
  const timeout = runHealthPoll(['{"ok":true,"commit":"111111111111"}']);

  assert.equal(success.status, 0, success.stderr);
  assert.match(success.stdout, /reports commit 012345abcdef/);
  assert.equal(timeout.status, 124);
  assert.match(timeout.stderr, /Timed out waiting for routed production commit/);
});

test("Alpacon uploads retry only after an explicit throttle response", () => {
  const recovered = runCopyWithBackoff(
    1,
    "Request was throttled. Expected available in 0 seconds.",
    0,
    "upload complete",
  );
  const failure = runCopyWithBackoff(17, "upload denied", 0, "must not be reached");

  assert.equal(recovered.status, 0);
  assert.match(recovered.stdout, /upload complete/);
  assert.match(recovered.stderr, /retrying in 0 seconds/);
  assert.equal(failure.status, 17);
  assert.match(failure.stderr, /upload denied/);
  assert.doesNotMatch(failure.stdout, /must not be reached/);
});

test("deployment guides preserve the observed limitation and final upload-only boundary", () => {
  const deploymentGuide = fs.readFileSync(deploymentGuidePath, "utf8");
  const applicationIamGuide = fs.readFileSync(applicationIamGuidePath, "utf8");

  assert.match(
    applicationIamGuide,
    /medium risk[\s\S]*`awaiting_approval`/,
  );
  assert.match(
    applicationIamGuide,
    /Application role permissions[\s\S]*service-token scopes[\s\S]*file ACLs/,
  );
  assert.match(applicationIamGuide, /UID between 1000 and 60000/);
  assert.match(deploymentGuide, /release\.ready/);
  assert.match(deploymentGuide, /systemd[\s\S]*PathChanged/);

  for (const guide of [deploymentGuide, applicationIamGuide]) {
    assert.match(guide, /`server:read`/);
    assert.match(guide, /`uploaded_file:create`/);
    assert.match(guide, /`uploaded_file:upload`/);
    assert.match(guide, /`uploaded_file:status`/);
    assert.doesNotMatch(guide, /needs? `command:create`|requires? `command:read`/i);
    assert.doesNotMatch(guide, /Command \| `sudo -n/);
  }
});
