# Private local human-GM proof

This is a separate experimental operator interface, not the ChatGPT DM mode. It uses the same engine and private save on the same computer. A human GM and two authenticated actor seats can read different views and commit permitted turns against a single revision-checked campaign.

**Engine scope:** the two seats control the campaign PC and one separately assigned player-owned companion. The engine still requires one main PC. This is not support for two independently built PCs, remote multiplayer, browser accounts, public hosting, invitation delivery, or a finished tabletop client. GM/operator access is local and trusted; keep the save and role credentials outside source control.

## Start the proof

1. Use a private copy of the fictional `campaign/companion-demo.json`. It contains `pc` and `clockwork-demo`. Do not use the same file concurrently with the chat DM.
2. Create a private credentials file readable only by the operator. Required keys are `gmToken` and `seats`; seats must have distinct `actor` and `token` values. Generate each token independently with Node’s `randomBytes(32).toString('hex')`. Never put these credentials in URLs, logs, public examples, GitHub or player-facing narration.
3. Run `node human-gm/local-cli.mjs PRIVATE_SAVE PRIVATE_CREDENTIALS_FILE`. It listens only on `127.0.0.1:8788` by default. Do not expose/tunnel that port. Browser origins are deliberately rejected; the first interface is an operator or local test client, not a web UI.

Local calls use an `Authorization: Bearer TOKEN` header, not session cookies. `GET /view` returns full authoritative state to the GM; **never send that raw response to a player**. A player seat sees its own token, public location, campaign revision, combat round, and only its own action, movement or reaction. It does not receive the other seat’s stats, hidden features, notes, raw events or global map projection.

`POST /act` accepts application/json and a unique action ID, the observed `expectedRevision` and the requested `type`. The GM can start an encounter with an explicit `participants` list, then direct its NPC only. In the first proof, players choose only `dodge`, `end-turn` or `decline-reaction` on their own current actor. An unapproved target or hidden map query is not an action. GM-controlled active NPCs can also move or attack. The engine applies the command, the interface stores and verifies the shared private revision, and it returns only the caller’s authorised projection. On conflict, refresh; do not replay the old command.

`node human-gm/local-table-test.mjs` performs actual independent local HTTP requests with ephemeral fictional credentials and saves. It checks role separation, shared-turn progression, wrong actor denial, stale and replayed requests, privacy of hidden map content and private notes, and persisted revision agreement. Player target publication, actor-facing map visibility, browser entry and actual separately created multiple PCs are later milestones.
