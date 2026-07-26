# Deploying with GitHub Actions and Alpacon

## Purpose

The production workflow automatically deploys a successfully tested commit
after it reaches protected `main`. GitHub builds a versioned `linux/arm64`
Docker archive, Alpacon transfers it to the VM, and a root-owned deployment
program validates and switches the application.

This is the only unattended VM-change path. API-token authentication is the
deliberate CI/CD exception to the approved Work Session required for human,
Codex, and other ad-hoc VM access.

The manual Mac build and `/mnt/utm` archive workflow remains the recovery path.
Do not remove it when changing CI.

## Architecture and trust boundaries

```text
protected main
└── GitHub-hosted Ubuntu runner
    ├── test and build
    ├── build linux/arm64 archive + SHA-256
    ├── retain artifact for 14 days
    └── Alpacon API token
        ├── act only as the locked sightwordsdeploy account
        ├── upload only to /var/tmp/sight-words-deploy/
        └── sudo only /usr/local/sbin/sight-words-deploy
            ├── validate archive and image
            ├── create PostgreSQL backup
            ├── change only APP_IMAGE
            ├── verify private and public health
            └── restore the previous image on failure
```

The workflow never receives the database password, session secret, Cloudflare
token, PostgreSQL data, or a general-purpose VM credential. Those remain on
the VM.

## One-time VM bootstrap

Bootstrap must happen through a short, approved Alpacon Work Session before
automatic deployment is enabled.

Copy the committed deployment program to the UTM shared folder from a clean
checkout, then install it, the locked upload account, and the private staging
directories. Create `sightwordsdeploy` in Ubuntu's regular UID range rather
than with `useradd --system`: Alpacon accepts it as an execution identity only
when its UID is between 1000 and 60000. The locked password, absent SSH keys,
private home, and exact token and sudo policies keep it automation-only.

```bash
sudo useradd \
  --user-group \
  --home-dir /var/lib/sightwordsdeploy \
  --create-home \
  --shell /bin/bash \
  sightwordsdeploy
sudo usermod --lock sightwordsdeploy

sudo install \
  -o root \
  -g root \
  -m 0755 \
  /mnt/utm/sight-words-recovery/ops/deploy/sight-words-deploy \
  /usr/local/sbin/sight-words-deploy
sudo visudo -cf \
  /mnt/utm/sight-words-recovery/ops/deploy/sight-words-github-sudoers
sudo install \
  -o root \
  -g root \
  -m 0440 \
  /mnt/utm/sight-words-recovery/ops/deploy/sight-words-github-sudoers \
  /etc/sudoers.d/sight-words-github-production
sudo visudo -cf /etc/sudoers.d/sight-words-github-production

sudo install -d -o sightwordsdeploy -g sightwordsdeploy -m 0700 \
  /var/lib/sightwordsdeploy \
  /var/tmp/sight-words-deploy
sudo install -d -o root -g root -m 0700 /var/lib/sight-words-deploy

sudo /usr/local/sbin/sight-words-deploy check
```

The `check` command is read-only. It validates Docker, Compose, the backup
service, production paths, the loaded application image, PostgreSQL,
Cloudflared, and the private and public health endpoints.

Close the bootstrap Work Session after the check passes.

The installed sudoers entry grants `sightwordsdeploy` passwordless access only
to the two argument-exact deployment commands. It does not grant a shell,
general-purpose root, or any other command.

## Alpacon automation identity

Create a CI/CD Application named `sight-words-github-production`, link its
provisioning identity to the existing `sightwordsdeploy` system user, and issue
a service token named `github-actions-production`. Use a 90-day expiration and
rotate it before expiry. Do not use a personal full-access token or the local
MCP token.

Grant only the minimum scopes needed to read the target server, create and
complete a single-file upload, poll its transfer status, submit a remote
command, and poll that command's terminal result: `server:read`,
`uploaded_file:create`, `uploaded_file:upload`, `uploaded_file:status`,
`command:create`, and `command:read`.
The matching Application role needs an unscoped `command:read` permission
because Alpacon validates token scopes against role permissions before applying
the token's server and command ACLs. The role also needs the three
`uploaded_file` permissions above and `command:sudo` scoped to the exact
production server. The token's one-server, three-file, and two-command ACLs
remain the effective resource boundary. Do not grant `uploaded_file:read`,
`uploaded_file:bulk`, `uploaded_file:bulk_upload`, or a resource-wide wildcard.

Configure the token's deny-by-default ACLs:

| ACL | Allowed value |
| --- | --- |
| Server | The exact connected and commissioned production server name |
| File | Upload only, `/var/tmp/sight-words-deploy/release.tar`, username `sightwordsdeploy` |
| File | Upload only, `/var/tmp/sight-words-deploy/release.tar.sha256`, username `sightwordsdeploy` |
| File | Upload only, `/var/tmp/sight-words-deploy/release.commit`, username `sightwordsdeploy` |
| Command | `sudo -n /usr/local/sbin/sight-words-deploy check`, username `sightwordsdeploy` |
| Command | `sudo -n /usr/local/sbin/sight-words-deploy deploy`, username `sightwordsdeploy` |

Direct root commands remain disabled. The root-owned sudoers file installed
during bootstrap is the automation-only passwordless exception and permits
only these raw commands:

```text
/usr/local/sbin/sight-words-deploy check
/usr/local/sbin/sight-words-deploy deploy
```

The service-token command ACL evaluates the full `sudo -n ...` command, and
the host sudoers entry evaluates the raw command after the wrapper. Both must
match. This long-lived, exact rule is the unattended GitHub exception; human
and agent maintenance must continue to use temporary Work Session policies.

Do not add file-download access, other servers, other usernames, token
management, shell wildcards, package management, Docker commands, or arbitrary
root commands. If Alpacon reports a missing internal transport scope, add only
the named scope from that denial and update this runbook.

Before enabling deployment, prove that the two allowed commands work and that
an unrelated command and an upload outside the staging path are denied. Review
the token's activity log after the first deployment.

## GitHub configuration

Create a GitHub Environment named `production`:

- deployment branch: `main` only;
- required reviewers: none;
- secret: `ALPACON_API_TOKEN`;
- variables:
  - `ALPACON_WORKSPACE_URL`;
  - `ALPACON_TARGET_SERVER`;
  - `ALPACON_DEPLOY_USER`, set to `sightwordsdeploy`.

Create the repository variable `PRODUCTION_DEPLOY_ENABLED`. Leave it absent or
set to `false` during bootstrap.

Protect `main` with these rules:

- changes must arrive through a pull request;
- the `Test and build` check must pass;
- direct and force pushes are blocked;
- branch deletion is blocked;
- no approval count is required for the single-maintainer workflow.

The repository is public. The Alpacon ACLs are the final containment boundary
if workflow code is changed maliciously, so never broaden them for
convenience.

## Workflow behavior

`.github/workflows/ci.yml` runs tests for pull requests and `main`. The
production job runs only for `main`, only after tests pass, and only when:

- it was started manually with `workflow_dispatch`; or
- `PRODUCTION_DEPLOY_ENABLED` equals `true`.

Production deployments are serialized and an active deployment is never
cancelled by a later merge.

The workflow:

1. checks out the exact event commit;
2. builds and inspects `sight-words:<12-character-commit>` for
   `linux/arm64` on GitHub's native `ubuntu-24.04-arm` hosted runner;
3. exports the image archive and SHA-256 sidecar;
4. retains the archive, sidecar, and release manifest as a GitHub artifact for
   14 days;
5. authenticates the Alpacon CLI with the protected service token;
6. submits the server-side `check` as a detached command and polls its job ID;
7. uploads the archive, sidecar, and release manifest through three separate
   `alpacon cp` calls wrapped in a bounded retry that honors Alpacon's exact
   throttle interval; Alpacon requires `uploaded_file:create`,
   `uploaded_file:upload`, and `uploaded_file:status` for the single-file flow,
   but not its broader bulk or history scopes. Each remote destination is a
   fixed, full filename matching one exact path ACL, avoiding
   wildcard-dependent service-token authorization;
8. submits `sight-words-deploy deploy` and polls its job ID.

Detached execution is deliberate. The streaming WebSH action can remain open
after the server has already recorded a terminal command result. The polling
wrapper treats Alpacon's documented “still running” and “awaiting approval”
responses as non-terminal, then returns only the remote command's terminal
output and exit status. An approval request therefore cannot make the workflow
report a successful deployment before the command runs. The wrapper has a
bounded ten-minute timeout, polls at ten-second intervals to stay within the
token's rate limit, honors Alpacon's stated retry interval after throttling,
and never uses `eval`. Polling with `alpacon exec logs` requires both the token
scope and matching Application-role permission `command:read`; command
submission alone requires only `command:create`.

Uploads use the same fail-closed rate-limit rule. The wrapper retries only when
Alpacon returns its exact “Request was throttled” response, sleeps for the
reported interval, and otherwise returns the original `alpacon cp` failure.
Its bounded twenty-minute timeout prevents an indefinitely stalled production
job.

All third-party actions are pinned to immutable commit SHAs.

The production job runs natively on ARM64. Do not add QEMU emulation back to
this path: an emulated `npm ci` can terminate with an illegal instruction and
leave BuildKit waiting until the job timeout. The native runner produces the
same required `linux/arm64` image without executing build steps through QEMU.

## Server-side deployment and rollback

`sight-words-deploy` accepts only these exact interfaces:

```text
sight-words-deploy check
sight-words-deploy deploy
```

The deploy command reads `release.commit`, requires exactly one 12-character
commit hash, and reads the fixed `release.tar` and `release.tar.sha256` staging
paths. The archive itself remains versioned in the GitHub recovery artifact,
and the server still verifies its checksum and exact commit image tag before
switching. The program refuses other tags, checksums, image platforms, current
image formats, or concurrent deployments. Keeping the remote command
argument-free also prevents command ACL bypasses through shell metacharacters.

Before switching the app, it runs the existing validated PostgreSQL backup
service. It then loads the image, changes only `APP_IMAGE`, starts the existing
Compose definition without building or pulling, and requires:

- healthy PostgreSQL and application containers;
- the exact commit image in the application container;
- running Cloudflared;
- private `/api/health` response `{"ok":true}`;
- public `https://words.marcokwak.com/api/health` response `{"ok":true}`.

If any post-switch check fails, the previous `APP_IMAGE` is restored and the
same health checks must pass. A rollback never restores or replaces the
PostgreSQL volume.

Database migrations therefore must be forward-only and compatible with the
immediately previous application image. A destructive or incompatible schema
change requires a separately approved rollout plan and must not use automatic
deployment.

## Enabling and disabling deployment

Initial rollout:

1. merge the implementation while deployment is disabled;
2. complete the VM bootstrap;
3. create and restrict the Alpacon token;
4. configure the GitHub Environment and branch protection;
5. manually dispatch one deployment from `main`;
6. verify the backup, image tag, containers, health responses, artifact, and
   Alpacon audit record;
7. set `PRODUCTION_DEPLOY_ENABLED=true`.

To stop future automatic deployments without deleting credentials, set
`PRODUCTION_DEPLOY_ENABLED=false`. Revoke the Alpacon token immediately if it
may have been exposed.

If direct Alpacon transfer cannot carry the current archive reliably, leave
automation disabled and return to the manual `/mnt/utm` workflow. Do not add a
registry or self-hosted runner without a separate architecture decision.
