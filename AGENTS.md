# Deployment guidance

Read these documents before making any deployment or VM change:

- [Environment rebuild runbook](docs/rebuilding-the-utm-environment.md)
- [Image archive deployment workflow](docs/deploying-image-archives.md)
- [GitHub Actions deployment workflow](docs/deploying-with-github-actions.md)
- [Alpacon Application IAM for GitHub Actions](docs/configuring-alpacon-application-iam-for-github-actions.md)
- [Using Alpacon](docs/using-alpacon.md)
- [Operating the UTM VM](docs/operating-the-utm-vm.md)

Key rules:

- Automatic production releases may build `linux/arm64` archives on a
  GitHub-hosted runner and transfer them through the restricted Alpacon
  workflow.
- Application authentication and completed uploads do not prove deployment.
  Keep the production gate disabled until the root-owned file trigger completes
  and routed health reports the exact release commit.
- Manual and recovery releases build on the Mac for `linux/arm64`, transfer
  versioned archives through the UTM shared folder, and load them on the VM.
  Never build the application on the Ubuntu VM.
- Use a clean Git commit hash as every application image tag.
- Keep production secrets and PostgreSQL data on the VM; never put either in an
  image archive or commit them to the repository.
- Use a short, approved Alpacon Work Session for every human, Codex, or ad-hoc
  VM change and close it when the task is complete. The restricted GitHub
  upload-only API-token and root-owned systemd trigger are the only unattended
  exception.
- Before requesting a Work Session with sudo, read
  [Requesting agent Work Sessions with sudo patterns](docs/using-alpacon.md#requesting-agent-work-sessions-with-sudo-patterns).
  Bind each raw privileged command through the actual `--sudo` option; a
  description does not grant sudo access, and policy entries must not include a
  `sudo` wrapper.
- Do not close the running UTM console with its red window button: UTM warns
  that doing so kills the VM. Minimize or hide it instead, and use Alpacon for
  routine guest administration.
- Keep macOS-specific runtime configuration out of the VM and repository
  secrets. The UTM startup and backup locations are documented in the UTM
  operations guide.
- Treat a rebuild as data recovery, not merely container startup. Before
  restoring, identify the exact image archive, validated PostgreSQL backup,
  production Compose file, and expected database state.
- Use `scripts/setup-replacement-vm.sh` for a replacement guest. Preview
  mutating stages with `--dry-run`, verify the image SHA-256, and never run the
  database stage without the deliberately selected backup and
  `--confirm-restore`.
- MCP-created agent Work Sessions and CLI-created user Work Sessions are not
  interchangeable. Use a short user session plus `alpacon exec --env` when a
  human must provide a secret without exposing it in command history.
