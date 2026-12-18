# Local CLI save recovery

The CLI writes a private campaign save atomically under a per-save lock. Each successful `apply` copies the previous save to `<save>.bak` before replacing the live JSON. Only the most recent previous revision is retained. `new` refuses to overwrite an existing save.

Use `node cli.mjs validate campaign.json` to validate the current file. If a save is corrupt or the previous revision is needed, run `node cli.mjs restore campaign.json`. Restoration validates the backup before changing the live save, copies the existing live file to `<save>.pre-restore` for inspection, and installs the backup. The previous revision number and transaction history are restored as stored; later transactions must be reviewed and replayed manually.

Keep periodic copies outside the save directory for longer recovery history. Lock files guard CLI writers on the same filesystem; they are not authentication or a distributed concurrency service. A process terminated abruptly can leave a `.lock` file that needs inspection before removal. This does not replace the private cross-session persistence and fresh-chat resume gates.

Run `node save-store-test.mjs` for local recovery regression checks.
