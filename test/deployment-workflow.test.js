"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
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

test("production workflow uses the isolated non-root deployment account", () => {
  const workflow = fs.readFileSync(workflowPath, "utf8");
  const deployUserReferences =
    workflow.match(/username: \$\{\{ vars\.ALPACON_DEPLOY_USER \}\}/g) || [];

  assert.equal(deployUserReferences.length, 3);
  assert.doesNotMatch(workflow, /username:\s+root/);
  assert.match(
    workflow,
    /script: sudo -n \/usr\/local\/sbin\/sight-words-deploy check/,
  );
  assert.match(
    workflow,
    /script: sudo -n \/usr\/local\/sbin\/sight-words-deploy deploy/,
  );
  assert.doesNotMatch(
    workflow,
    /script: \/usr\/local\/sbin\/sight-words-deploy (?:check|deploy)/,
  );
});

test("replacement setup provisions the isolated upload account", () => {
  const setup = fs.readFileSync(replacementSetupPath, "utf8");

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
});
