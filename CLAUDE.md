# Sight Words agent guidance

## Production and VM work

Before making a deployment or VM change, read the deployment guidance in
[AGENTS.md](AGENTS.md) and the operational runbooks it lists.

For an Alpacon Work Session that needs privileged commands, follow
[Requesting agent Work Sessions with sudo patterns](docs/using-alpacon.md#requesting-agent-work-sessions-with-sudo-patterns).
The request must use actual, session-scoped `--sudo` patterns containing raw
commands without a `sudo` wrapper; naming commands in a description does not
authorize them. Confirm the session is active and policies are bound before
execution, then close it when the work is complete.
