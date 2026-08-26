# Deploying with GitHub Actions and Alpacon

> **Retired.** Production was permanently retired on 2026-08-26. The VM,
> Cloudflare tunnel, and Alpacon pipeline described below no longer exist, and
> the `scripts/` and `ops/` files referenced here were removed in the same
> change. Both remain recoverable at commit `b3e2ebc`. This document is kept
> for reference only; nothing in it is safe to follow as-is.

## Purpose and security decision

The production workflow deploys a successfully tested commit after it reaches
protected `main`. GitHub builds a versioned `linux/arm64` Docker archive and
uses a restricted Alpacon CI/CD Application to upload four exact files as the
locked `sightwordsdeploy` account. A root-owned systemd path unit observes the
final ready marker and runs the fixed deployment program.

GitHub does not submit remote commands, use sudo, receive direct root access,
or join the Docker group. This upload-trigger design replaces the earlier
command-based prototype, whose exact deploy command remained in Alpacon's
`awaiting_approval` state. That limitation and the Application IAM setup
journey remain documented in
[Configuring Alpacon Application IAM for GitHub Actions](configuring-alpacon-application-iam-for-github-actions.md).

The GitHub path is the sole unattended VM-change exception. Human, Codex, and
recovery work still requires short approved Work Sessions. Manual Mac-built
archives under `/mnt/utm` remain the recovery path.

## Trust boundaries

```text
protected main
└── GitHub-hosted ARM64 runner
    ├── tests and production build
    ├── sight-words:<12-character-commit>
    ├── archive, checksum, commit, ready marker
    └── Alpacon Application token
        ├── one server
        ├── sightwordsdeploy only
        └── four exact upload paths
            └── release.ready uploaded last
                └── root-owned systemd path/service
                    └── fixed sight-words-deploy program
                        ├── root-owned input snapshot
                        ├── backup and image validation
                        ├── application switch
                        ├── exact private/public commit health
                        └── rollback on failure
```

The token cannot execute commands, download files, select another user or
server, or upload outside the four paths. Production secrets and PostgreSQL
data remain on the VM.

Possession of the service token authorizes an application release through this
fixed input protocol. Protect and rotate it accordingly.

## One-time VM bootstrap

Bootstrap through a short approved Alpacon Work Session. Create
`sightwordsdeploy` in Ubuntu's regular UID range so Alpacon can link it, but
keep it automation-only:

- UID from 1000 through 60000;
- locked password and no SSH keys;
- private home;
- no `sudo`, `docker`, or other privileged group;
- ownership only of `/var/tmp/sight-words-deploy`, mode `0700`.

Keep `/var/lib/sight-words-deploy` and all installed deployment assets
`root:root`; the state directory must have mode `0700`.

Install these version-controlled assets:

```text
/usr/local/sbin/sight-words-deploy
/etc/systemd/system/sight-words-deploy.path
/etc/systemd/system/sight-words-deploy.service
```

Validate both units with `systemd-analyze verify`, reload systemd, and enable
only `sight-words-deploy.path`. The path unit uses:

```text
PathChanged=/var/tmp/sight-words-deploy/release.ready
```

The root oneshot service has a `ConditionPathExists` guard and runs only:

```text
/usr/local/sbin/sight-words-deploy deploy
```

Do not enable the service directly. Do not set `PrivateTmp=true`: it would hide
the `/var/tmp` staging path from the service. The committed unit instead uses
compatible hardening for the Docker socket, network health checks, production
directory, and backup service.

Remove `/etc/sudoers.d/sight-words-github-production` after installing the
trigger. It belonged to the unsuccessful command-based prototype and is no
longer part of the production design.

For a live VM change, stage checksummed assets at fixed paths, then request the
actual raw privileged commands through `--sudo` on the agent Work Session.
The policy values do not contain a `sudo` wrapper. See
[Using Alpacon](using-alpacon.md#requesting-agent-work-sessions-with-sudo-patterns).

## Application IAM and token ACLs

Create or retain the CI/CD Application `sight-words-github-production`, link it
to `sightwordsdeploy` on the exact production server, and issue the
`github-actions-production` service token with a 90-day lifetime.

The Application role and token need only `server:read`,
`uploaded_file:create`, `uploaded_file:upload`, and `uploaded_file:status`.

Configure one allowed server and these four Upload rules, all with Username
`sightwordsdeploy`:

| Path | Purpose |
| --- | --- |
| `/var/tmp/sight-words-deploy/release.tar` | Docker image archive |
| `/var/tmp/sight-words-deploy/release.tar.sha256` | Archive checksum |
| `/var/tmp/sight-words-deploy/release.commit` | Expected 12-character commit |
| `/var/tmp/sight-words-deploy/release.ready` | Matching activation marker |

Do not grant any `command:*`, sudo, terminal, download, bulk upload, token
management, wildcard path, other server, or other username permission. Remove
the two obsolete `sudo -n ...` command ACLs from existing tokens.

## GitHub configuration

Use the protected `production` Environment, restricted to `main`, for:

- secret `ALPACON_API_TOKEN`;
- variable `ALPACON_WORKSPACE_URL`;
- variable `ALPACON_TARGET_SERVER`;
- variable `ALPACON_DEPLOY_USER=sightwordsdeploy`.

The repository-level `PRODUCTION_DEPLOY_ENABLED` variable is the only release
gate. Keep it `false` during bootstrap and proof. Do not create a duplicate
Environment-level gate because Environment variables are not available to the
job-level condition.

Protect `main` from direct/force pushes and require the `Test and build` check.

## Workflow and release protocol

The deploy job runs on GitHub's native `ubuntu-24.04-arm` runner only for
`main`, after tests pass, and when either:

- the run is a manual `workflow_dispatch`; or
- repository variable `PRODUCTION_DEPLOY_ENABLED` is `true`.

Deployments are serialized and never cancelled by a later merge.

The job:

1. checks out the exact event commit;
2. builds and inspects `sight-words:<12-character-commit>` for `linux/arm64`;
3. embeds that commit in `SIGHT_WORDS_COMMIT` and the OCI revision label;
4. exports the archive and checksum;
5. writes matching one-line `release.commit` and `release.ready` files;
6. retains all four files as a 14-day GitHub artifact;
7. confirms the current routed health endpoint reports `ok: true`;
8. authenticates with the protected Application service token;
9. uploads archive, checksum, and commit to their exact paths;
10. uploads `release.ready` last, activating the path unit;
11. polls routed health for up to ten minutes until both `ok: true` and the
    exact expected commit are present.

Every upload uses the bounded throttle-aware wrapper. It retries only Alpacon's
explicit throttle response and fails closed on every other error.

`/api/health` returns:

```json
{"ok":true,"commit":"012345abcdef"}
```

It sets `Cache-Control: no-store`. The routed health check therefore proves the
application, database, tunnel route, and exact deployed image rather than only
proving that some process is healthy.

## Server-side validation and rollback

The deployer keeps the read-only `check` interface for approved human
diagnostics, but GitHub never calls it. The systemd service calls only
`sight-words-deploy deploy`.

On activation, the deployer:

1. validates staging and private-state ownership and mode;
2. atomically claims the ready marker;
3. snapshots the other three regular files into a fresh root-owned private
   directory and removes their staging copies;
4. requires the marker and manifest to contain the same 12-character commit;
5. verifies the SHA-256, `linux/arm64` platform, exact image tag, and OCI
   revision label;
6. requires the existing `APP_IMAGE` to be a rollback-safe commit tag;
7. runs the validated PostgreSQL backup service;
8. changes only `APP_IMAGE` and starts Compose without building or pulling;
9. requires healthy PostgreSQL and application containers, running
   Cloudflared, the exact container image, and matching private/public commit
   health;
10. records a root-private result and removes claimed inputs.

A missing marker is a successful no-op, which makes duplicate path events
harmless. A failed attempt is not retried from stale files; GitHub must upload a
fresh ready marker.

If a post-switch check fails, the program restores the previous `APP_IMAGE` and
requires legacy-compatible `ok: true` private and public health. It never
restores or replaces the PostgreSQL volume. Database migrations used by this
path must therefore remain compatible with the immediately previous image.

## Enabling, disabling, and rotating

Initial rollout:

1. merge repository implementation while the gate is false;
2. reject or let expire any stale approval request from the old workflow;
3. install and verify the path/service through an approved Work Session;
4. remove command permissions, add the ready-path ACL, and remove legacy
   sudoers;
5. manually dispatch the workflow from `main`;
6. verify the artifact, audit activity, path/service journal, backup, exact
   image label/tag, containers, private health, and routed commit health;
7. prove commands, downloads, other users/servers, and out-of-path uploads are
   denied;
8. close the Work Session;
9. set the repository gate to `true`;
10. remove any duplicate Environment-level gate and disable an obsolete
    personal deployment token only after confirming the Application token is
    in use.

Set the repository gate back to `false` to stop merge-triggered releases.
Revoke the token immediately if exposure is suspected. Rotate at least every
90 days by creating a replacement, reproducing the exact ACLs, temporarily
disabling the gate, running a manual proof, and only then disabling the old
token.

If the file-trigger path cannot be proven, leave automation disabled and use
the manual `/mnt/utm` archive workflow. Do not add direct root, a registry, a
self-hosted runner, or broader access without a separate architecture review.
