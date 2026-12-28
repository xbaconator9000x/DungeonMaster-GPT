# Start DungeonMaster GPT in chat

You play your character by typing ordinary messages. DungeonMaster GPT uses the included original adventure, **A Light at the Waypost**, to guide you through a level-one SRD character and a short campaign. You do not need to run commands, fill in JSON, or open the game board.

**First, choose a private, tool-enabled conversation.** The DM needs an actual command runner with Node.js 20+, the current repository checkout, and permission to read and write a private save directory **outside** the checkout. Not every ChatGPT chat or Project has these capabilities. Merely pasting the prompt, adding a GitHub link, or uploading source as knowledge does not install a tool. If the DM cannot confirm all three, use a tool-enabled session or play without the engine; it must not claim anything was saved.

## New game: paste this into your DM chat

> Run DungeonMaster GPT as my DM using the checked-out `xbaconator9000x/DungeonMaster-GPT` repository. Before opening an adventure, actually verify that you can run Node.js 20+, read the checkout and use a private writable save directory outside it. If you cannot, tell me what is missing and don't claim engine-backed play.
>
> Read `docs/DM_PROTOCOL.md` and `docs/CHAT_PLAY.md`. Start a **new** private Waypost campaign with the documented `new-campaign` entry point, not the demo that skips creation. Don't overwrite an existing save. Ask me for the character choices one stage at a time. Show my reviewed character sheet in chat and wait for my approval to start play as that character.
>
> I will type naturally. Use the tool to preview and save only my actual actions, ask when an intent is unclear, and check the saved result before narrating. Ask for explicit approval before applying a new ruling or editing a sheet. Show me the player-facing recap in chat when useful. Don't show the raw save, authorisation receipts, private notes or hidden encounters.

Expect the first game question to be about class, species, background and name. For example: “I’d like to make a dwarf Barbarian. What backgrounds are available?” You can ask for the sheet or recap in ordinary words at any time. Some choices are legal to put on the sheet but still require a DM ruling to use. The optional [reusable dice tray](DICE_TRAY.md) can be opened once alongside your campaign; exploration skill checks, reviewed default weapon attacks, Fire Bolt, single-beam Eldritch Blast and DM-requested reviewed saving throws can accept player-supplied dice. The DM can explain the [experimental origin and house-rule options](CHAT_PLAY.md#optional-experimental-creation-and-exploration-rules) without inventing effects.

## Resume: paste this into a new trusted DM chat

Before leaving the old tool session, say: “Let’s stop here. Save a checkpoint and prepare a private handoff for my next DM session.” The handoff requires **both** the exact authoritative save file and its matching receipt. Arrange access through a private file transfer or an explicitly authorised private location available to the next DM. Don't post either file in a shared room or on GitHub. A receipt or a chat recap alone cannot restart play.

> Continue my existing DungeonMaster GPT campaign, **not** a new game. I am giving you authorised access to the exact private save and its matching handoff receipt. Read `docs/CHAT_PLAY.md`. Run the checked `resume` call using that receipt as `expect` before claiming anything loaded. If the file or receipt isn't accessible, or verification fails, stop and tell me what is missing; don't reset, repair or replace the save. On success, show the safe recap and ask what I do next. Keep both files and private campaign details out of player-facing messages.

If you need to switch sessions while waiting for a roll, tell your DM to preserve that exact roll using the [pending-roll handoff](CHAT_PLAY.md#pause-while-waiting-for-a-player-roll); the normal checkpoint command would replace it. This is a manual handoff, not automatic cloud sync. If a tool workspace is temporary, transfer an approved checkpoint before leaving it.

## Operator command reference

Run from the repository root. The examples below use a POSIX shell and an **existing** private writable directory set in `DUNGEONMASTER_PRIVATE_DIR` by the operator. Check that the path is genuinely private and outside the checkout; the shell test alone does not verify privacy. The person playing does not run these commands.

```sh
(
set -eu
node -e 'if (+process.versions.node.split(".")[0] < 20) process.exit(1)'
test -r chat-cli.mjs && test -r docs/DM_PROTOCOL.md && test -r docs/CHAT_PLAY.md
test -d "$DUNGEONMASTER_PRIVATE_DIR" && test -w "$DUNGEONMASTER_PRIVATE_DIR"

# New game only. This call refuses to overwrite an existing save.
SAVE="$DUNGEONMASTER_PRIVATE_DIR/waypost.json"
node chat-cli.mjs preflight "$SAVE" '{"mode":"new"}'
node chat-cli.mjs new-campaign "$SAVE"
node chat-cli.mjs resume "$SAVE"
node chat-cli.mjs recap "$SAVE"
)
```

The read-only `preflight` command checks Node, checkout readability, the actual private save directory and existing save/stage/backup/lock, and the optional checkpoint directory. On POSIX it requires operator-owned private writable directories (0700) and regular private writable campaign files. It does not create or alter a save, guarantee storage durability, verify a receipt, or prove automatic cross-chat access. Use mode `resume` for an existing save or `restore` for an unused destination before the corresponding verified operation. Stop if preflight fails; do not loosen permissions automatically or overwrite files.

During creation, use `node chat-cli.mjs sheet "$SAVE"` when the latest stage is **review**. For supported actions, actual permission and checkpoint commands, follow [Play in a chat](CHAT_PLAY.md#a-turn-in-plain-language). After the player has approved and the tool has saved a checkpoint, write the matching handoff receipt to a private file. Put the receipt path in `RECEIPT` **on both sessions**.

```sh
# Old tool session, immediately after an approved checkpoint:
RECEIPT="$DUNGEONMASTER_PRIVATE_DIR/waypost-handoff.json"
(umask 077; set -C; node chat-cli.mjs handoff "$SAVE" > "$RECEIPT")

# New tool session: SAVE and RECEIPT point to the authorised exact private copies.
VERIFY=$(node -e 'const fs=require("node:fs");process.stdout.write(JSON.stringify({expect:JSON.parse(fs.readFileSync(process.argv[1],"utf8"))}))' "$RECEIPT")
node chat-cli.mjs preflight "$SAVE" '{"mode":"resume"}' &&
node chat-cli.mjs resume "$SAVE" "$VERIFY" && node chat-cli.mjs recap "$SAVE"
```

If the checkpoint receipt command fails, the redirect can leave an empty file; don't hand off that file. The old session should use a fresh private receipt filename after recording a valid checkpoint. The new session must not use unchecked `resume` to work around a mismatch. This repo does not supply a hosted chat bot, account authentication, shared storage or a live connection to a regular ChatGPT conversation.

### Completing the original Waypost quest

Reporting at the shelter now atomically completes the authored quest and awards 35 gp and 100 XP in XP mode, regardless of combat or negotiated resolution. Milestone mode receives gold but no XP or automatic level. The engine chooses the reward, not player-supplied amounts, and a completed quest cannot pay twice. The commit outcome includes awarded and total gold/XP. Existing completed saves are not retroactively paid. Other adventures still require a separately reviewed reward rule.

## Protect a running chat from temporary workspace loss

A turn can be accepted locally, then the computer can disconnect before a
manual session checkpoint. Set an **existing private directory**, outside
the repository and accessible to your trusted future DM, before starting
the CLI:

```sh
export DMGPT_PRIVATE_CHECKPOINT_DIR="$DUNGEONMASTER_PRIVATE_DIR/checkpoints"
test -d "$DMGPT_PRIVATE_CHECKPOINT_DIR" && test -w "$DMGPT_PRIVATE_CHECKPOINT_DIR"
```

The CLI now automatically makes an immutable private JSON bundle after each
successful new-game, preview, commit or commit-roll. Each filename binds
revision and SHA-256 fingerprint. The operator-only `privateCheckpoint`
result includes `saved`, `file` and `receipt`. **Do not show that object,
the bundle, or the receipt to the player**. The bundle contains the entire
authoritative save and, if present, a validated pending command. It is
not encrypted and includes DM-only details. Store and transfer only through
a location explicitly authorised for this private campaign. A directory on
a temporary tool computer alone is not durable cloud storage.

After every successful action check `privateCheckpoint.saved`. Have the
trusted DM transfer the corresponding immutable file and its matching
receipt to the approved durable destination *before* another action or
dice request. Track the latest receipt separately, including the pending
request ID, not just the revision: two previews of the same turn can differ.
Do not assume a transfer succeeded; verify it. No automatic Library or
network transfer is built into this project. Manage old copies privately;
do not put checkpoint JSON into GitHub.

If backup fails, the original action may already be saved. **Do not
replay it.** Pause and export the existing authoritative state:

```sh
node chat-cli.mjs export-bundle "$SAVE" '{"directory":"/approved/private/checkpoints"}'
```

To resume in another trusted tool environment, use an **unused** destination
save path outside the checkout. Transfer the exact private bundle and the
latest matching receipt independently. Set the new private checkpoint
directory for subsequent actions. For example (operator commands only):

```sh
node chat-cli.mjs preflight "$NEW_SAVE" '{"mode":"restore"}' &&
node chat-cli.mjs restore-bundle "$NEW_SAVE" "$RESTORE_REQUEST"
```

`RESTORE_REQUEST` is JSON with `file` (local transferred bundle path) and
`expect` (the trusted latest receipt with type, campaignId, revision,
requestId, fingerprint). Restore refuses mismatched/tampered receipts or
bundles and refuses to overwrite an existing save, stage or backup.
Use the returned safe view; an outstanding player roll has the original
request and can be supplied once. Do not create another preview for a roll
already requested. For a non-roll preview, re-preview and obtain any required
player approval before committing. Character finalisation requires a distinct
explicit player approval **after** showing the review sheet. A request to
see the sheet is not approval to start.

These are exact integrity receipts, not signatures or encryption. They
cannot detect an intentionally substituted bundle *and* substituted trusted
receipt, or determine that a newer snapshot exists elsewhere. The operator
must retain the newest verified receipt, close the old active session,
and maintain only one active successor; do not play multiple forked copies.
The single-file export is atomically published; save and stage restoration
publishes the save last, so an interruption may leave an unusable orphan
stage rather than a falsely resumable pending roll. Use a new empty
destination and restore again, never overwrite such a partial file.

Paste into the DM session:

> Set up a private checkpoint directory before using the engine and enable
> DMGPT_PRIVATE_CHECKPOINT_DIR for each CLI call. After every accepted action
> or dice preview, verify its private checkpoint and transfer the exact
> bundle and receipt to our explicitly approved private storage. Stop if
> backup or transfer fails, and do not reapply an accepted action. Keep raw
> bundle data and receipts out of narration. When restoring, require the
> latest trusted receipt, a fresh private save path and checked restore-bundle.
> Continue the exact pending roll if present. Review my sheet before asking
> me for explicit approval to finalize. Never interpret a request to view
> the sheet as approval.
