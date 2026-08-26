# Using Alpacon for the UTM VM

> **Retired.** Production was permanently retired on 2026-08-26. The VM,
> Cloudflare tunnel, and Alpacon pipeline described below no longer exist, and
> the `scripts/` and `ops/` files referenced here were removed in the same
> change. Both remain recoverable at commit `b3e2ebc`. This document is kept
> for reference only; nothing in it is safe to follow as-is.

## Purpose

Alpacon is the approved management path for the Ubuntu VM. Alpamon runs on the
VM as a native system service, while Alpacon grants time-limited, audited access
to operate the host.

Use Alpacon instead of enabling SSH for routine maintenance.

## GitHub Actions automation exception

The production GitHub Actions workflow uses a dedicated Alpacon CI/CD
Application and an expiring service token. Token authentication is
non-interactive and bypasses the Work Session requirement, so it is permitted
only for the exact workflow documented in
[Deploying with GitHub Actions](deploying-with-github-actions.md).
The complete Application setup and its observed sudo limitation are documented
in
[Configuring Alpacon Application IAM for GitHub Actions](configuring-alpacon-application-iam-for-github-actions.md).

That token must have deny-by-default server and file ACLs. It may upload only
the four fixed Sight Words release files as `sightwordsdeploy`. It has no
command, sudo, terminal, download, direct-root, or Docker permission. The final
`release.ready` upload activates the root-owned systemd deployment service.
Store the token only as `ALPACON_API_TOKEN` in the protected GitHub
`production` Environment, rotate it every 90 days, and revoke it immediately
if exposure is suspected.

All human, Codex, MCP, CLI, emergency, and other ad-hoc operations still use a
short approved Work Session. Do not reuse the GitHub token locally.

The earlier command-based prototype proved that token authentication did not
guarantee unattended sudo: the low-risk check ran, while deploy waited for
approval. The production design removes Application command access entirely.
Keep the GitHub gate false until an end-to-end file-trigger dispatch reports the
exact release commit through routed health.

## Local MCP connection

Codex connects through the local Alpacon MCP server, started with `uvx`.
The local MCP server stores an API token outside this repository. Never commit,
print, or paste that token into a command, issue, or document.

The token needs both API scopes and matching ACLs:

- an allowed-server rule for the target VM;
- command API scopes and an allowed-command rule for the commands being run;
- Work Session scopes to create, inspect, and complete sessions when Codex is
  requesting the session;
- only the read or management scopes required for the current task.

Keep the token restricted to this VM and rotate or revoke it when it is no
longer needed.

## Local CLI connection

Install the macOS CLI from Alpacon's Homebrew tap and verify it:

```bash
brew install alpacax/alpacon/alpacon-cli
alpacon version
```

Authenticate to this workspace without opening a browser automatically:

```bash
alpacon login --workspace personal --region ap1 --no-browser
```

The CLI prints a device-authorization URL and code. Complete that authorization
in the browser; the resulting CLI login is stored outside this repository at
`~/.alpacon/config.json`. Do not print, copy into the repository, or share that
file.

An MCP-created agent Work Session is not attachable from the human CLI. When a
human must enter a credential, create a separate short user Work Session from
the CLI, bind it with `alpacon work-session use <session-id>`, and complete it
immediately after the handoff.

For credential forwarding, read the value silently into a shell environment
variable and use `alpacon exec --env="VARIABLE"`. This sends the value without
putting it on the Alpacon command line or in the command audit log. Never use
the literal `--env="VARIABLE=value"` form for a credential. Clear both the
variable and active session afterward:

```bash
unset VARIABLE
alpacon work-session complete <session-id>
alpacon work-session use --unset
```

## Work Session workflow

Before a VM change:

1. Create a Work Session scoped to the target VM, task purpose, and required
   features, such as `command` and, when necessary, `sudo`.
2. Wait for a human to approve it in Alpacon. Do not run the change while the
   session is pending.
3. Attach every command to that active Work Session.
4. Verify the requested result, then close the Work Session immediately.

The session is an access boundary, not merely an audit label. It expires
automatically and records the command history.

## Requesting agent Work Sessions with sudo patterns

Describing privileged commands in a Work Session's purpose or description does
**not** grant permission to run them. Bind each required command as a
session-scoped sudo pattern when creating the session.

When an agent needs these patterns, use the Alpacon CLI to create an **agent**
session. The MCP Work Session creation interface may request the `sudo` scope,
but does not expose the CLI's `--sudo` pattern option. Do not substitute a
CLI-created user session: it is not interchangeable with an agent session.

Select the target workspace, then request only the exact commands needed:

```bash
alpacon workspace switch <workspace>

alpacon work-session create \
  --scope command \
  --server <connected-and-commissioned-server> \
  --expires-in 1h \
  --purpose "<specific task and no-op boundaries>" \
  --requester-type agent \
  --sudo '<exact privileged command 1>' \
  --sudo '<exact privileged command 2>' \
  --sudo-reason '<why these commands are required>'
```

Each `--sudo` value is the command policy itself. It must **not** start with
`sudo`, `sudo -S`, or `sudo -n`. For example, authorize
`install -d -o root -g root -m 0700 /var/tmp/example`, then execute it through
MCP as `sudo -S install -d -o root -g root -m 0700 /var/tmp/example` with one
empty line on standard input. The wrapper is needed only at execution time for
MCP's non-interactive transport; it is not part of the policy.

Wait for human approval, then inspect the session. Run commands only when the
status is `active` and the requested entries appear under `sudo_policies`.
Entries under `proposed_sudo_policies`, or an empty `sudo_policies` list, are
not authorization.

If an exact command is denied with `SUDO_NO_WORKSESSION_POLICY`, add its raw
command pattern to the existing agent session and obtain any required approval:

```bash
alpacon work-session update <session-id> \
  --sudo '<new exact privileged command>' \
  --sudo-reason '<why this additional command is required>'
```

Never create a permanent sudo policy to bypass a missing session pattern. Close
the Work Session after verification so its temporary policies expire, and
switch the local CLI back to the user's previous workspace if it was changed.

The restricted GitHub deployment service token is the sole unattended
exception. It uses the locked `sightwordsdeploy` account only for four exact
uploads. The root-owned systemd path unit reacts to the final marker and runs
the fixed deployment program; no GitHub sudoers rule or command ACL exists.
Do not reuse this file-trigger protocol for human, agent, or general-purpose
automation.

## Linux account and sudo rules

Direct root commands are disabled for this workspace. Commands on the rebuilt
VM currently run as the session-assigned `cloudflaretunnel` account in the
`alpacon` group. Confirm the account shown on the Work Session rather than
hard-coding a local Ubuntu login name.

For a privileged operation:

1. Include the `sudo` feature in the approved Work Session.
2. Bind a temporary, session-scoped sudo policy that permits only the required
   command patterns on the intended VM and user.
3. Confirm the active Work Session lists the bound policy before running the
   command. The `sudo` scope declares the requested capability but does not by
   itself grant any sudo command.
4. In an interactive Alpacon terminal, run ordinary `sudo <command>`. Through
   MCP `execute_command`, which has no TTY, use `sudo -S <command>` and pass one
   empty line as the command's stdin data. This lets PAM complete the approved
   non-interactive flow; never send a password. Do not use `sudo -n`: it
   bypasses that flow and will fail.

Do not create a broad, permanent passwordless-sudo policy to work around a
missing Work Session policy. Work Session policies must end with their session;
the exact GitHub deployment exception is documented separately above.

If an MCP command returns `sudo: A terminal is required to authenticate`, first
check whether the Work Session has an appropriate bound sudo policy, then
retry using `sudo -S` with empty stdin. Do not send a password or work around
the error with `sudo -n` or a permanent policy.

Sudo policy matching evaluates the full command. Keep MCP sudo commands short,
avoid shell control characters such as pipes, and split complex read-only
reports into several commands. A denial such as `SUDO_NO_WORKSESSION_POLICY`
means the complete command did not match the bound rule even when a shorter
command using the same executable did.

The production deployment under `/opt/sight-words` is root-owned. The
session-assigned account may be unable to enter that directory even when it
exists. For approved Docker operations, avoid an unprivileged `cd` and use the
absolute Compose paths through sudo instead:

```bash
sudo docker compose \
  --project-directory /opt/sight-words \
  --env-file /opt/sight-words/.env.production \
  -f /opt/sight-words/compose.production.yaml \
  <compose-command>
```

If the dashboard says the agent is not installed even though `alpamon.service`
is running, check both `is_connected` and `commissioned`. A newly registered
host can be connected but not yet commissioned until it belongs to an allowed
server group and Alpamon reconnects. Use UTM guest-agent recovery only to
inspect or restart Alpamon, then return to a Work Session. See
[Operating the UTM VM](operating-the-utm-vm.md#emergency-recovery-through-utm).

## Deployment-specific access

The VM does not need GitHub repository or registry access. Manual releases
build on the Mac and transfer through the UTM shared folder. Automatic
releases build on GitHub and transfer a versioned archive through the
restricted Alpacon API-token path.

For the exact build, transfer, deployment, verification, and rollback commands,
read [Deploying Docker images to the UTM VM](deploying-image-archives.md).
For automatic releases, read
[Deploying with GitHub Actions](deploying-with-github-actions.md).
For the access sequence used while replacing the whole guest, read the
[environment rebuild runbook](rebuilding-the-utm-environment.md).

## Completion checklist

- Confirm the Work Session is active before changing the VM.
- Confirm the command result and relevant service health checks.
- Close the Work Session and confirm any session-bound sudo policy has expired.
- Do not leave long-lived server, command, or sudo access broader than needed.
