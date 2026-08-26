# Configuring Alpacon Application IAM for GitHub Actions

> **Retired.** Production was permanently retired on 2026-08-26. The VM,
> Cloudflare tunnel, and Alpacon pipeline described below no longer exist, and
> the `scripts/` and `ops/` files referenced here were removed in the same
> change. Both remain recoverable at commit `b3e2ebc`. This document is kept
> for reference only; nothing in it is safe to follow as-is.

## Purpose and final architecture

This guide records the behavior observed while configuring Alpacon's new
Application IAM feature for the Sight Words GitHub Actions deployment path. It
supplements Alpacon's upstream documentation with UI order, permission
intersections, identity constraints, failure modes, and the final production
design verified in this workspace.

The initial Application token successfully authenticated, resolved the server,
uploaded files, and ran a low-risk prerequisite command. Its exact privileged
deploy command did not run unattended: Alpacon classified it as medium risk
and held it in `awaiting_approval`.

The final design therefore grants the Application no command or sudo
permission. It uploads four exact files as `sightwordsdeploy`; a root-owned
systemd path unit activates the fixed deployment program when `release.ready`
is uploaded last. See
[Deploying with GitHub Actions](deploying-with-github-actions.md).

Direct root remains disabled. Human and agent maintenance continues to require
a short Work Session, and the manual archive workflow remains the recovery
path.

## Effective permission model

An Application service token does not receive access from one setting. The
final upload operation is allowed only by the intersection of:

```text
Application role permissions
        ∩
service-token scopes
        ∩
service-token server and file ACLs
        ∩
linked Linux system user permissions
        ∩
host file ownership and systemd deployment protocol
```

A token scope does not compensate for a missing role permission, and an ACL
does not compensate for a missing token scope. Alpacon can validate role
permissions before applying resource ACLs, so a narrow ACL can still produce a
`403 Forbidden`.

## Tested identity layout

| Item | Value or rule |
| --- | --- |
| Application | `sight-words-github-production` |
| Service type | CI/CD |
| Service token | `github-actions-production` |
| Linux user | `sightwordsdeploy` |
| Token lifetime | 90 days |
| Server access | One connected and commissioned production server |
| Commands and sudo | None |
| Direct root | Disabled |
| GitHub storage | Protected `production` Environment secret |

Never record Application IDs, token IDs, or token values in this repository.

## 1. Prepare a linkable Linux user

The linked account must use Ubuntu's regular UID range. An account created with
`useradd --system` was not selectable in the Application UI. A locked account
with a UID between 1000 and 60000 was selectable.

Keep the account automation-only:

- lock its password;
- install no SSH keys;
- give it a private home;
- make it owner only of `/var/tmp/sight-words-deploy`, mode `0700`;
- leave `/var/lib/sight-words-deploy`, installed programs, and systemd units
  `root:root`;
- do not add it to `sudo`, `docker`, or another privileged group.

The Application system user, GitHub `ALPACON_DEPLOY_USER`, and every token file
ACL username must all be exactly `sightwordsdeploy`.

## 2. Create and provision the Application

In Alpacon:

1. Open **IAM > Applications**.
2. Create `sight-words-github-production`.
3. Select **CI/CD** as the service type.
4. Assign a human owner responsible for rotation and incident response.
5. Describe the repository, production environment, and upload-only purpose
   without including credentials.
6. Open Provisioning or System users and link `sightwordsdeploy` on the exact
   production server.
7. Verify the linked entry shows the intended server, username, regular-range
   UID, and no root identity.

Creating the Application does not grant access. Provisioning, System users,
Roles, Credentials, and Activity are separate steps.

If the user is missing, verify that the server is connected and commissioned,
the UID is in range, and Alpamon has refreshed its system-user inventory.
Never enable workspace-wide direct root to work around a missing user.

## 3. Assign the upload-only Application role

Create a dedicated role containing only:

| Permission | Reason |
| --- | --- |
| `server:read` | Resolve and validate the one allowed server. |
| `uploaded_file:create` | Create one transfer record per file. |
| `uploaded_file:upload` | Transfer the payload. |
| `uploaded_file:status` | Poll upload completion. |

Scope the permissions to the exact production server where the UI supports it.
Do not grant `command:create`, `command:read`, `command:sudo`, terminal access,
downloads, bulk upload, token management, wildcard access, package management,
Docker access, or other servers.

### Historical command-permission finding

The discarded command prototype needed `command:create` and `command:read` in
both the token and role. Detached polling unexpectedly required unscoped
`command:read` on the Application role before Alpacon applied the token's
one-server ACL. This explains earlier `403` responses, but it is not a reason
to retain command access in the upload-trigger architecture.

## 4. Create and restrict the service token

Under **Credentials**, create `github-actions-production` with a 90-day
expiration. Copy its one-time value directly into the protected GitHub
Environment secret. Never paste it into a shell, issue, pull request, document,
or local diagnostic tool.

Select only:

```text
server:read
uploaded_file:create
uploaded_file:upload
uploaded_file:status
```

Add one allowed-server entry for the connected and commissioned production
server.

Add four separate **Upload** operations:

```text
/var/tmp/sight-words-deploy/release.tar
/var/tmp/sight-words-deploy/release.tar.sha256
/var/tmp/sight-words-deploy/release.commit
/var/tmp/sight-words-deploy/release.ready
```

Set **Username** to `sightwordsdeploy` on every operation. Do not use a
directory wildcard, blank username, group override, download action, or bulk
scope.

Leave Allowed commands empty. Delete the historical rules:

```text
sudo -n /usr/local/sbin/sight-words-deploy check
sudo -n /usr/local/sbin/sight-words-deploy deploy
```

Also remove their role permissions and the host file
`/etc/sudoers.d/sight-words-github-production`. The systemd trigger does not
use Alpacon command execution or passwordless sudo.

## 5. Configure GitHub

Create the protected `production` Environment, restricted to `main`, with:

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `ALPACON_API_TOKEN` | Application service-token value |
| Variable | `ALPACON_WORKSPACE_URL` | Alpacon workspace URL |
| Variable | `ALPACON_TARGET_SERVER` | Exact production server name |
| Variable | `ALPACON_DEPLOY_USER` | `sightwordsdeploy` |

Create repository variable `PRODUCTION_DEPLOY_ENABLED=false`. This repository
variable is canonical because the workflow evaluates it in the job-level
condition. Remove a duplicate Environment variable after the manual proof.

Do not set the gate true merely because authentication or uploads work.

## 6. Validate least privilege

Keep the gate false and validate in this order:

1. Confirm or reject any stale approval request from the discarded workflow;
   never approve a request after its GitHub job timed out.
2. Authenticate the CLI in a controlled GitHub run.
3. Resolve only the allowed server.
4. Upload non-activating test payloads to the three data paths.
5. Confirm another user, another server, downloads, commands, and uploads
   outside all four paths are denied.
6. Install and verify the root-owned path/service through an approved Work
   Session.
7. Manually dispatch a fresh workflow, which uploads `release.ready` last.
8. Verify the GitHub artifact, Application and token Activity, file-transfer
   audit, systemd journal, backup, exact image revision, containers, private
   health, and routed commit health.
9. Enable the repository gate only after the entire run finishes without
   human deployment approval.

The workflow waits for `/api/health` to report both `ok: true` and the exact
commit. A completed upload alone is not a completed deployment.

## Observed failures and lessons

| Symptom | Cause and response |
| --- | --- |
| Token scope exists but API returns `403 Forbidden` | Check the Application role and ACL as separate layers. |
| `alpacon cp` starts but cannot finish or report status | Grant exactly create, upload, and status in role and token; do not jump to bulk permissions. |
| `sightwordsdeploy` is not selectable | Replace an out-of-range system UID with a locked regular-range account. |
| ACL exists but upload is denied | Compare server, full path, Username, action, and linked user exactly. Blank Username is not equivalent. |
| Request is throttled | Sleep for Alpacon's stated interval and retry only that explicit response. |
| Low-risk check succeeds but deploy is `awaiting_approval` | Authentication worked, but sudo risk/MFA policy held the command. Remove the command path rather than broadening access. |

The standalone privileged-access policy experiment did not make the command
unattended. The policy UI targeted workspace members rather than the
Application-linked system user, and MFA bypass was available only when bound to
a Work Session. Authentication is therefore not proof of unattended
privileged execution.

## Rotation and incident response

Before expiration:

1. create a replacement token under the same Application;
2. reproduce and review its four scopes, one server, and four exact file ACLs;
3. set the repository gate false;
4. update the GitHub Environment secret atomically;
5. run a manual proof;
6. disable the old token only after proof;
7. restore the gate and review Activity.

Disable and rotate immediately if exposure is suspected. A token with this
protocol authorizes a production application release even though it cannot
execute arbitrary commands.

## Upstream references

- [Alpacon Applications](https://docs.alpacax.com/use/iam/applications/)
- [Alpacon API access tokens](https://docs.alpacax.com/use/deployment/tokens/api-access/)
- [Alpacon sudo with MFA](https://docs.alpacax.com/use/websh/sudo-with-mfa/)
- [Alpacon workspace access settings](https://docs.alpacax.com/use/workspace/manage-settings/)
- [Alpacon GitHub Actions integration](https://docs.alpacax.com/integrate/github-actions/)
