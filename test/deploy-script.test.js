"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const repositoryRoot = path.join(__dirname, "..");
const sourceScript = path.join(
  repositoryRoot,
  "ops",
  "deploy",
  "sight-words-deploy",
);
const oldImage = "sight-words:111111111111";
const newCommit = "222222222222";
const newImage = `sight-words:${newCommit}`;

function writeExecutable(filePath, contents) {
  fs.writeFileSync(filePath, contents, { mode: 0o755 });
}

function replaceRequired(source, search, replacement) {
  assert.ok(source.includes(search), `Missing test replacement target: ${search}`);
  return source.replace(search, replacement);
}

function createFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sight-words-deploy-"));
  const deployDir = path.join(root, "opt", "sight-words");
  const stagingDir = path.join(root, "var", "tmp", "sight-words-deploy");
  const stateDir = path.join(root, "var", "lib", "sight-words-deploy");
  const lockFile = path.join(root, "run", "lock", "sight-words-deploy.lock");
  const fakeBin = path.join(root, "bin");
  const envFile = path.join(deployDir, ".env.production");
  const logFile = path.join(root, "commands.log");

  fs.mkdirSync(deployDir, { recursive: true });
  fs.mkdirSync(stagingDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  fs.mkdirSync(path.dirname(lockFile), { recursive: true });
  fs.mkdirSync(fakeBin, { recursive: true });
  fs.writeFileSync(
    envFile,
    [
      "POSTGRES_PASSWORD=never-print-this-password",
      `APP_IMAGE=${oldImage}`,
      "SESSION_SECRET=never-print-this-secret",
      "",
    ].join("\n"),
    { mode: 0o600 },
  );
  fs.writeFileSync(path.join(deployDir, "compose.production.yaml"), "name: test\n");

  let script = fs.readFileSync(sourceScript, "utf8");
  script = replaceRequired(
    script,
    "readonly DEPLOY_DIR=/opt/sight-words",
    `readonly DEPLOY_DIR=${deployDir}`,
  );
  script = replaceRequired(
    script,
    "readonly STAGING_DIR=/var/tmp/sight-words-deploy",
    `readonly STAGING_DIR=${stagingDir}`,
  );
  script = replaceRequired(
    script,
    "readonly STATE_DIR=/var/lib/sight-words-deploy",
    `readonly STATE_DIR=${stateDir}`,
  );
  script = replaceRequired(
    script,
    "readonly LOCK_FILE=/run/lock/sight-words-deploy.lock",
    `readonly LOCK_FILE=${lockFile}`,
  );
  script = replaceRequired(
    script,
    "require_root() {\n  [[ ${EUID} -eq 0 ]] || die \"run as root\"\n}",
    "require_root() {\n  return 0\n}",
  );
  script = script.replaceAll("sleep 5", "sleep 0");

  const executable = path.join(root, "sight-words-deploy");
  writeExecutable(executable, script);

  const docker = `#!/usr/bin/env bash
set -Eeuo pipefail
printf 'docker %s\\n' "$*" >>"$FAKE_LOG"
current_image=$(sed -n 's/^APP_IMAGE=//p' "$FAKE_ENV_FILE")
case "\${1:-} \${2:-}" in
  "image inspect")
    if [[ "$*" == *org.opencontainers.image.revision* ]]; then
      if [[ \${FAKE_FAILURE:-} == revision ]]; then
        printf '333333333333\\n'
      else
        printf '%s\\n' "\${FAKE_NEW_IMAGE#sight-words:}"
      fi
    else
      printf 'linux/arm64\\n'
    fi
    ;;
  "inspect --format")
    format=\${3:-}
    container=\${4:-}
    if [[ $format == *State.Health.Status* ]]; then
      if [[ \${FAKE_FAILURE:-} == app-health && $container == sight-words-app-1 && $current_image == "$FAKE_NEW_IMAGE" ]]; then
        printf 'unhealthy\\n'
      else
        printf 'healthy\\n'
      fi
    elif [[ $format == *Config.Image* ]]; then
      printf '%s\\n' "$current_image"
    elif [[ $format == *State.Running* ]]; then
      printf 'true\\n'
    fi
    ;;
  "exec sight-words-app-1")
    if [[ $current_image == "$FAKE_NEW_IMAGE" ]]; then
      printf '{"ok":true,"commit":"%s"}\\n' "\${FAKE_NEW_IMAGE#sight-words:}"
    else
      printf '{"ok":true}\\n'
    fi
    ;;
esac
`;
  writeExecutable(path.join(fakeBin, "docker"), docker);

  const systemctl = `#!/usr/bin/env bash
set -Eeuo pipefail
printf 'systemctl %s\\n' "$*" >>"$FAKE_LOG"
if [[ \${1:-} == start && \${FAKE_FAILURE:-} == backup ]]; then
  exit 1
fi
if [[ \${1:-} == show ]]; then
  printf 'success\\n'
fi
`;
  writeExecutable(path.join(fakeBin, "systemctl"), systemctl);

  const curl = `#!/usr/bin/env bash
set -Eeuo pipefail
printf 'curl %s\\n' "$*" >>"$FAKE_LOG"
current_image=$(sed -n 's/^APP_IMAGE=//p' "$FAKE_ENV_FILE")
if [[ \${FAKE_FAILURE:-} == public && $current_image == "$FAKE_NEW_IMAGE" ]]; then
  exit 22
fi
if [[ $current_image == "$FAKE_NEW_IMAGE" ]]; then
  printf '{"ok":true,"commit":"%s"}\\n' "\${FAKE_NEW_IMAGE#sight-words:}"
else
  printf '{"ok":true}\\n'
fi
`;
  writeExecutable(path.join(fakeBin, "curl"), curl);

  writeExecutable(
    path.join(fakeBin, "date"),
    "#!/usr/bin/env bash\nprintf '2026-07-26T12:00:00+09:00\\n'\n",
  );
  writeExecutable(path.join(fakeBin, "flock"), "#!/usr/bin/env bash\nexit 0\n");
  writeExecutable(
    path.join(fakeBin, "sha256sum"),
    "#!/usr/bin/env bash\nshasum -a 256 \"$@\"\n",
  );
  writeExecutable(path.join(fakeBin, "chmod"), "#!/usr/bin/env bash\nexit 0\n");
  writeExecutable(path.join(fakeBin, "chown"), "#!/usr/bin/env bash\nexit 0\n");
  writeExecutable(
    path.join(fakeBin, "stat"),
    `#!/usr/bin/env bash
set -Eeuo pipefail
case "\${2:-}" in
  "%U:%G")
    if [[ \${3:-} == "$FAKE_STATE_DIR" ]]; then
      printf '%s\\n' "\${FAKE_STATE_OWNERSHIP:-root:root}"
    else
      printf '%s\\n' "\${FAKE_STAGING_OWNERSHIP:-sightwordsdeploy:sightwordsdeploy}"
    fi
    ;;
  "%a")
    if [[ \${3:-} == "$FAKE_STATE_DIR" ]]; then
      printf '%s\\n' "\${FAKE_STATE_MODE:-700}"
    else
      printf '%s\\n' "\${FAKE_STAGING_MODE:-700}"
    fi
    ;;
  *)
    exit 2
    ;;
esac
`,
  );

  return {
    root,
    deployDir,
    stagingDir,
    stateDir,
    envFile,
    executable,
    logFile,
    env: {
      ...process.env,
      PATH: `${fakeBin}:${process.env.PATH}`,
      FAKE_ENV_FILE: envFile,
      FAKE_LOG: logFile,
      FAKE_NEW_IMAGE: newImage,
      FAKE_STATE_DIR: stateDir,
    },
  };
}

function createArchive(fixture, commit = newCommit) {
  const archive = path.join(fixture.stagingDir, "release.tar");
  const checksum = path.join(fixture.stagingDir, "release.tar.sha256");
  const commitPath = path.join(fixture.stagingDir, "release.commit");
  const readyPath = path.join(fixture.stagingDir, "release.ready");
  fs.writeFileSync(archive, `archive for ${commit}\n`);
  const digest = crypto.createHash("sha256").update(fs.readFileSync(archive)).digest("hex");
  fs.writeFileSync(checksum, `${digest}\n`);
  fs.writeFileSync(commitPath, `${commit}\n`);
  fs.writeFileSync(readyPath, `${commit}\n`);
  return { archive, checksum, commitPath, readyPath };
}

function run(fixture, args, extraEnv = {}) {
  return spawnSync(fixture.executable, args, {
    cwd: repositoryRoot,
    encoding: "utf8",
    env: { ...fixture.env, ...extraEnv },
  });
}

test("deployment claims, validates, switches, verifies, and records success", () => {
  const fixture = createFixture();
  const { archive, checksum, commitPath, readyPath } = createArchive(fixture);
  const result = run(fixture, ["deploy"]);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, new RegExp(`Deployment of ${newImage} completed successfully`));
  assert.match(fs.readFileSync(fixture.envFile, "utf8"), new RegExp(`^APP_IMAGE=${newImage}$`, "m"));
  assert.doesNotMatch(result.stdout + result.stderr, /never-print-this/);
  assert.equal(fs.existsSync(archive), false);
  assert.equal(fs.existsSync(checksum), false);
  assert.equal(fs.existsSync(commitPath), false);
  assert.equal(fs.existsSync(readyPath), false);
  assert.equal(
    fs.readdirSync(fixture.stateDir).some((entry) => entry.startsWith("incoming.")),
    false,
  );
  assert.match(
    fs.readFileSync(path.join(fixture.stateDir, "last-successful"), "utf8"),
    new RegExp(`CURRENT_IMAGE=${newImage}`),
  );
  assert.match(
    fs.readFileSync(path.join(fixture.stateDir, "last-attempt"), "utf8"),
    /STATUS=SUCCESS/,
  );
  assert.match(fs.readFileSync(fixture.logFile, "utf8"), /systemctl start sight-words-backup.service/);
});

test("checksum mismatch leaves production unchanged", () => {
  const fixture = createFixture();
  const { archive, checksum } = createArchive(fixture);
  fs.writeFileSync(checksum, `${"0".repeat(64)}\n`);
  const result = run(fixture, ["deploy"]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /image checksum mismatch/);
  assert.match(fs.readFileSync(fixture.envFile, "utf8"), new RegExp(`^APP_IMAGE=${oldImage}$`, "m"));
  assert.doesNotMatch(fs.readFileSync(fixture.logFile, "utf8"), /docker load/);
  assert.equal(fs.readdirSync(fixture.stagingDir).length, 0);
});

test("missing ready marker is a successful no-op and preserves partial uploads", () => {
  const fixture = createFixture();
  const partialArchive = path.join(fixture.stagingDir, "release.tar");
  fs.writeFileSync(partialArchive, "partial upload\n");
  const result = run(fixture, ["deploy"]);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /No pending release marker; nothing to deploy/);
  assert.equal(fs.readFileSync(partialArchive, "utf8"), "partial upload\n");
  assert.doesNotMatch(fs.readFileSync(fixture.logFile, "utf8"), /docker load/);
});

test("ready marker must match the commit manifest", () => {
  const fixture = createFixture();
  const { readyPath } = createArchive(fixture);
  fs.writeFileSync(readyPath, "333333333333\n");
  const result = run(fixture, ["deploy"]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /ready marker does not match release commit/);
  assert.match(fs.readFileSync(fixture.envFile, "utf8"), new RegExp(`^APP_IMAGE=${oldImage}$`, "m"));
  assert.equal(fs.readdirSync(fixture.stagingDir).length, 0);
});

test("image revision must match the release commit", () => {
  const fixture = createFixture();
  createArchive(fixture);
  const result = run(fixture, ["deploy"], {
    FAKE_FAILURE: "revision",
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /image revision 333333333333 does not match/);
  assert.match(fs.readFileSync(fixture.envFile, "utf8"), new RegExp(`^APP_IMAGE=${oldImage}$`, "m"));
  assert.match(
    fs.readFileSync(path.join(fixture.stateDir, "last-attempt"), "utf8"),
    /STATUS=FAILED/,
  );
});

test("failed public health check restores and verifies the previous image", () => {
  const fixture = createFixture();
  const { archive, checksum } = createArchive(fixture);
  const result = run(fixture, ["deploy"], {
    FAKE_FAILURE: "public",
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stdout, new RegExp(`Rollback to ${oldImage} verified`));
  assert.match(fs.readFileSync(fixture.envFile, "utf8"), new RegExp(`^APP_IMAGE=${oldImage}$`, "m"));
  const commandLog = fs.readFileSync(fixture.logFile, "utf8");
  assert.equal((commandLog.match(/compose .* up -d --no-build app cloudflared/g) || []).length, 2);
  assert.doesNotMatch(result.stdout + result.stderr, /never-print-this/);
});

test("check performs read-only production health validation", () => {
  const fixture = createFixture();
  const originalEnvironment = fs.readFileSync(fixture.envFile, "utf8");
  const result = run(fixture, ["check"]);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /prerequisites and health checks passed/);
  assert.equal(fs.readFileSync(fixture.envFile, "utf8"), originalEnvironment);
  assert.doesNotMatch(fs.readFileSync(fixture.logFile, "utf8"), /systemctl start/);
});

test("check rejects an incorrectly owned staging directory", () => {
  const fixture = createFixture();
  const result = run(fixture, ["check"], {
    FAKE_STAGING_OWNERSHIP: "root:root",
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /must be owned by sightwordsdeploy:sightwordsdeploy/);
  assert.equal(fs.existsSync(fixture.logFile), false);
});

test("check rejects an overly broad staging-directory mode", () => {
  const fixture = createFixture();
  const result = run(fixture, ["check"], {
    FAKE_STAGING_MODE: "770",
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /must have mode 0700/);
  assert.equal(fs.existsSync(fixture.logFile), false);
});

test("check rejects an incorrectly owned private state directory", () => {
  const fixture = createFixture();
  const result = run(fixture, ["check"], {
    FAKE_STATE_OWNERSHIP: "sightwordsdeploy:sightwordsdeploy",
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /state directory must be owned by root:root/);
  assert.equal(fs.existsSync(fixture.logFile), false);
});
