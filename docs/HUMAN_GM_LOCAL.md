# Private local human-GM proof

This is a separate experimental operator interface, not the ChatGPT DM mode. It uses the same engine and private save on the same computer. A human GM and two authenticated actor seats can read different views and commit permitted turns against a single revision-checked campaign.

**Engine scope:** the private Waypost can seat two independently created SRD level-one PCs. The older demo can still seat a PC and an assigned companion. The ChatGPT DM entry point still requires one PC. This is not remote multiplayer, browser accounts, public hosting, invitation delivery, or a finished tabletop client. GM/operator access is local and trusted; keep the save and role credentials outside source control.

## Quick start: run and reopen your own encounter

This is for one GM and two players using separate browser profiles on the **same computer**. Run the commands from the repository root with Node.js 20 or later.

1. Run `node human-gm/author-encounter.mjs`. Open the printed local address, fill in the encounter, choose **Download encounter JSON**, then stop the editor with Ctrl+C.
2. Create and review two separate characters using the [guided creator](CHAT_PLAY.md). Finalise each character and stop before taking any adventure turns. Use a private folder outside the checkout for the encounter, character saves, table save and credentials.
3. Set the five paths below to your actual files. Use new filenames for the table and seat files. The first command checks your inputs without writing a save; only continue if each command succeeds.

   ```sh
   (
   set -eu
   ENCOUNTER="/path/to/private/encounter.json"
   FIRST="/path/to/private/first-character.json"
   SECOND="/path/to/private/second-character.json"
   TABLE="/path/to/private/table.json"
   SEATS="/path/to/private/seats.json"

   node human-gm/prepare-party.mjs --check "$TABLE" "$FIRST" "$SECOND" --encounter "$ENCOUNTER"
   node human-gm/prepare-party.mjs "$TABLE" "$FIRST" "$SECOND" --encounter "$ENCOUNTER"
   node human-gm/local-cli.mjs --generate-seats "$TABLE" "$SEATS"
   node human-gm/local-cli.mjs "$TABLE" "$SEATS"
   )
   ```

4. Open [the local table](http://127.0.0.1:8788) in three separate browser profiles. The GM enters `gmToken` from the private seat file. Give each player only the token for their own seat: `pc` is the first character, `pc-two` is the second. Enter tokens in the join form, not the address bar.

**Private file setup.** New reviewed tables and generated credentials must
live outside the source checkout, in a local directory you own that other
users cannot write to. For example, on Unix-like systems create one with
`mkdir -m 700 /path/to/private`. Table and seat files are created with
owner-only permissions (`0600`). The setup check and creation both refuse
existing saves, lock files, or leftover backup/recovery files at that
filename, including links. The CLI reads only a bounded regular owner-only
credential file, not a symlink or hard link. For bound reviewed tables the
server checks the private table and any backup again before every read and
action; an unsafe backup can no longer overwrite an unrelated file. A
refusal leaves the existing files unchanged. Correct the path or permissions
privately and restart. Do not move a live table's files while playing.
Older unbound demo saves retain their previous compatibility; this is a
guard against accidental local disclosure or overwrite, not remote security
or encryption.

**Stop and return later.** Wait for the current action to save, note the location and revision shown at the table, then press Ctrl+C in the server terminal. Keep both the table save and its seat file. To reopen, substitute the **same** paths and run:

```sh
TABLE="/path/to/private/table.json"
SEATS="/path/to/private/seats.json"
node human-gm/local-cli.mjs --check "$TABLE" "$SEATS" &&
  node human-gm/local-cli.mjs "$TABLE" "$SEATS"
```

Rejoin with the same three tokens and check the location and revision match. Don't run preparation or seat generation again, even if a browser asks you to re-enter a token. Don't tunnel the local address or share the seat file. See [Start the local server](#start-the-local-server) for seat mismatch troubleshooting.

## Play with two independently created PCs

1. Create each character in its own private guided SRD save using `node chat-cli.mjs new-campaign PRIVATE_SAVE` and the review and approval flow in [CHAT_PLAY.md](CHAT_PLAY.md). Stop immediately after finalising each character. Do not use an existing adventure save to transfer progress.
2. On the GM’s computer, run `node human-gm/prepare-party.mjs NEW_PRIVATE_TABLE FIRST_FINALIZED_SAVE SECOND_FINALIZED_SAVE`. This creates a new fictional Waypost table, never overwrites your files, and rebuilds the selected characters through the same reviewed creator; no source notes, adventure events or old inventory gains are transferred.
3. Generate a private credentials file for that table:

   ```sh
   node human-gm/local-cli.mjs --generate-seats NEW_PRIVATE_TABLE NEW_PRIVATE_CREDENTIALS_FILE
   ```

   Choose a fresh filename in a private folder outside the checkout. The command assigns the first character to `pc` and the second to `pc-two`, writes three different random credentials (file mode `0600` on Unix-like systems), and prints none of them. It will not replace an existing file, change the save or start a server. It only accepts a private table prepared from two reviewed PCs; the older companion demo uses manual setup below. Use the same save and credentials files to restart the table. Newly prepared tables have a unique random identity; generated credentials are bound to that identity, so even another table with the same two character IDs cannot be opened with the wrong seat file. Checks are enforced on every read and action, including after an accidental replacement of the save while the server is running. Older tables without a table identity retain their existing compatibility and require manual pairing; this is not an encryption or authentication upgrade for legacy files.

### Check the setup before making a save

Put `--check` before the new table path. For example, to check your authored encounter:

```sh
node human-gm/prepare-party.mjs --check NEW_PRIVATE_TABLE FIRST_FINALIZED_SAVE SECOND_FINALIZED_SAVE --encounter MY_ENCOUNTER.json
```

The check uses the same encounter validation, reviewed-character replay and
engine setup as creation. It also checks that the destination folder exists
and that the filename is free. It does not create a save or lock, start the
server, or need seat credentials. Remove `--check` to create the table.
Creation validates again and takes the normal lock; another process can
still take the filename between the two commands.

## Play the local Waypost through to the end

Start the encounter with both PCs and the Scrap Sentinel. Leave **Reveal Scrap Sentinel to players** unticked to try a delayed reveal. On the same computer, join as GM and as both players in three separate browser profiles. Start the encounter and confirm each player sees only their own token and has no attack target. In the GM window, press **Reveal Scrap Sentinel to players** under Turn controls. Both players get a short notice and see the Sentinel token; the active player can now target it without the reveal costing their Action. Restart the server with the same files and rejoin to check that the encounter remains revealed. You can still tick the checkbox before starting to reveal it immediately. After it is down, the GM chooses **Record victory**, **Return to the warden**, **Hand over the lantern**, and **Save completed session**. These controls appear only when their corresponding step is available. Every successful action already persists locally; the final checkpoint records the completed outcome. Close and restart with the same private table and credential files, then have each browser seat join again.

## Run the opponent’s turn

On the GM-controlled actor’s turn, the Turn controls now list legal attacks against opposing encounter participants, including named weapon alternatives when present. Each button names the attack and target. Targets out of range or behind total cover are not offered. Choosing one applies the engine’s real roll, damage and action expenditure; the GM sees the result and the target’s player sees their updated HP. The preview does not roll dice or change the save. The GM cannot use these controls to take either player’s turn. Other advanced actions are still outside this local prototype.

## Start the local server

1. Use the new private two-character table above, or a private copy of fictional `campaign/companion-demo.json` for the original PC and companion demo (`pc` and `clockwork-demo`). Do not use the same file concurrently with the chat DM.
2. Use the generated private credentials file for a reviewed two-PC table. For the older companion demo or an explicitly configured table, create a private credentials file readable only by the operator. Required keys are `gmToken` and `seats`; seats must have distinct `actor` and `token` values. Generate each token independently with Node’s `randomBytes(32).toString('hex')`. Never put these credentials in URLs, logs, public examples, GitHub or player-facing narration.
3. When reopening a table, optionally run `node human-gm/local-cli.mjs --check PRIVATE_SAVE PRIVATE_CREDENTIALS_FILE` first. This checks that the existing save loads and both configured seats match it, using the same checks as startup. It prints no credentials or campaign details, changes neither file and starts no listener. It does not check port availability or future write access. Then run `node human-gm/local-cli.mjs PRIVATE_SAVE PRIVATE_CREDENTIALS_FILE`. It listens only on `127.0.0.1:8788` by default. Do not expose/tunnel that port. Open that exact address in Chromium or another browser. Use separate local browser profiles for GM and seats where appropriate. Give each player only their credential. Type or paste the credential into the form, never into the address bar. Credentials stay in page memory; leaving or reloading requires entering them again.
   If the check names a seat number, it means that entry's position in the private `seats` array, starting at 1. For a seat mismatch, confirm that the save and credentials belong to the same table, then check that each entry uses an eligible actor's ID from that save, not its display name. Correct the private credentials or select the right save and run `--check` again. Do not edit the campaign save just to make the check pass. Neither the check nor its errors print IDs or token values.


The page refreshes the shared revision automatically. The GM chooses the encounter participants; each player sees and acts for their own actor only. The scene grid shows only authorised marker positions. It does not publish the dungeon layout or other players’ tokens to a player seat. In the authored two-PC Waypost only, the GM may explicitly reveal its sentinel when starting or during its active encounter; that is the only player attack target exposed. You can act while an automatic refresh is in progress. If the table has already changed, the action is refused and the seat refreshes without resubmitting.

Local calls use an `Authorization: Bearer TOKEN` header, not session cookies. `GET /view` returns full authoritative state to the GM; **never send that raw response to a player**. A player seat sees its own token, public location, campaign revision, combat round, and only its own action, movement or reaction. It does not receive the other seat’s stats, hidden features, notes, raw events or global map projection.

`POST /act` accepts application/json and a unique action ID, the observed `expectedRevision` and the requested `type`. The GM can start an encounter with an explicit `participants` list, then direct its NPC only. In the first proof, players choose only `dodge`, `end-turn` or `decline-reaction` on their own current actor. An unapproved target or hidden map query is not an action. GM-controlled active NPCs can also move or attack. The engine applies the command, the interface stores and verifies the shared private revision, and it returns only the caller’s authorised projection. On conflict, refresh; do not replay the old command.

`node human-gm/local-table-test.mjs` performs actual independent local HTTP requests with ephemeral fictional credentials and saves. It checks role separation, shared-turn progression, wrong actor denial, stale and replayed requests, privacy of hidden map content and private notes, and persisted revision agreement. `node human-gm/browser-test.mjs` requires the repository’s pinned Playwright Chromium. It exercises the real page with three isolated browser contexts. `node human-gm/two-pc-test.mjs` replays independent Fighter and Rogue creations, checks both initiative turns, and closes and restarts the local server against the same save. `node human-gm/waypost-browser-test.mjs` runs the real two-PC Waypost UI through a player attack, victory, travel, report, checkpoint and cold browser/server restart. A general target publisher, authoring, terrain and interactive tactical maps, remote security and campaigns beyond this authored scenario remain separate work.

The player seat also offers **Dash** and **Disengage** on your turn while your action is ready. Dash adds your current speed to the movement you have left. Disengage lets you move without provoking opportunity attacks for this turn; the seat shows when it is active. Both spend the normal action, not a bonus action. Reaction decisions and turn ownership still gate what you can do. `node human-gm/player-movement-actions-test.mjs` verifies actual local player requests, the opportunity-attack comparison and cold reconnect. Set `DMGPT_PLAYER_MOVEMENT_BROWSER=1` to test the same flow through three isolated Chromium seats.

During combat, a prone player can Stand for half their speed when enough movement remains. Fighters can use Second Wind, and a player carrying a healing potion can drink it. The two recovery abilities spend a bonus action, show only your own remaining uses or potions, and report actual HP restored after the engine commits the action. These are self-only controls, not general item transfer, allied healing or adjudication. The engine denies unavailable or spent actions. `node human-gm/player-recovery-test.mjs` tests private role enforcement, movement and bonus-action accounting, actual dice/resource changes, and cold reconnect. Set `DMGPT_RECOVERY_BROWSER=1` for three Chromium seats.

When movement creates a pending opportunity attack, the assigned reactor can accept or decline it. Players can attack an explicitly revealed opponent; a hidden opponent does not become known through the reaction controls. The GM can resolve an enemy’s opportunity attack against a player. The engine selects the eligible melee attack and pending mover; roll and damage feedback goes to the acting seat, valid attacks spend the reaction and movement resumes if the mover can still act. No client-supplied target or modifiers, and no other seat’s private details. `node human-gm/reaction-attack-test.mjs` checks the actual local HTTP flow; set `DMGPT_REACTION_BROWSER=1` for three Chromium seats.

### Reading the table

The scene map shows numbered tokens and a text list with their column and row. The GM sees active-scene actors, difficult ground (dotted squares), solid wall squares, and wall edges (solid when closed, dashed when open). The GM-only list names each feature and its coordinates; a player sees their own token and the Waypost opponent only while the GM has explicitly revealed it in a live encounter. The player map does not draw terrain, hidden features, or the other seat’s token. The grid is for orientation, not an editor or a movement control.

Each window shows its seat and current turn. Use Tab to reach controls and Enter or Space to activate a button. If the action you used disappears after it is saved, focus moves to the Turn controls heading instead of resetting to the top of the page. On a narrow screen turn controls appear above the map. Sharing the map view does not change the requirement to run all browser seats on the same local computer.

During the revealed Waypost encounter, the active player can choose a **Move north/east/south/west** button with touch or Tab then Enter. The scene map follows the token after the engine saves the step; the turn panel shows remaining movement. Each step uses the existing terrain, movement cost and reaction rules, not the main Action. Unavailable directions are omitted. The GM can step the active opponent, not a player’s token. This is one-square tactical movement, not drag-to-path, exploration, a terrain reveal, or a live visibility editor.

### Choose a different original scenario

Append `quarry` to the preparation command to open **The Bell at Slate Quarry** with the same two reviewed seats and a new private save path. Start the Slate Construct encounter, reveal it when ready, then return the bell to the Quarry Office. Omit the selector or pass `waypost` for the original table. These are two bundled examples using the same local encounter pattern, not arbitrary campaign import or authoring.

### Reopen an encounter draft

Choose an encounter JSON file in the authoring page. A valid file shows a preview of every field. Select **Replace editor fields with this preview** to load it, or **Discard preview** to leave your draft alone. An invalid file does not change the draft. Edit the fields and use **Download encounter JSON** to save a new copy. This does not overwrite the selected file, start a table or change an existing session. To play the new version, prepare a new private table with the downloaded copy.

### Use your own scenario labels

On the GM computer, run `node human-gm/author-encounter.mjs` and open the printed local address. Start from the example or fill in the fields yourself. Invalid entries block **Download encounter JSON**. The editor does not read character saves, start a table or collect seat credentials. Stop it with Ctrl+C after downloading the file.

**Bring in painted terrain from Waymark:** In Waymark, set the map to 10 columns by 8 rows, paint tiles, then choose **Import & export → Save editable JSON**. In the encounter editor, open **Import from Waymark** and select that file. Choose one painted material for difficult ground or solid wall, or one different material for each. If the file also contains drawn walls, rooms, paths or props, the preview lists their counts. Tick **Use painted tiles only and leave those layers out** if you want to continue. Drawn walls are edges, not blocked squares; they use a separate preview and action. The original Waymark file stays unchanged. Check the coordinates before selecting **Replace opening terrain**. All other tiles become open ground, and the encounter's words and stats stay as they were. **Undo terrain edit** restores the previous terrain.

Use a tile-only map or export a copy without paths, rooms, drawn walls or props; those elements are rejected rather than turned into collision by guesswork. The import does not transfer visuals or lighting. The same 16-square cap, protected starting locations and connected route check apply. The JSON is read in the browser, not uploaded.

If you prefer to edit JSON directly, copy `human-gm/examples/glasshouse.json` to a private file and edit its eleven text fields and two numbers, then run:

```sh
node human-gm/prepare-party.mjs NEW_PRIVATE_TABLE FIRST_FINALIZED_SAVE SECOND_FINALIZED_SAVE --encounter MY_ENCOUNTER.json
```

This uses the same two-scene encounter rules and layout as Quarry, with your own names, premise, objective, route and ending. It does not import maps, custom abilities, scripting, additional enemies or saves. Set enemy HP to 1–30 and AC to 8–18. All label, HP and AC fields are required; unknown fields are rejected. Paint up to 16 opening terrain squares. Choose **Difficult ground**, **Solid wall**, or **Erase terrain**, then tap a square. With a keyboard, Tab to the grid, use the arrow keys, and press Space or Enter. Alternatively, enter the column (1–10 from the left) and row (1–8 from the top), then choose **Apply terrain tool**. Painting an existing square replaces its terrain. Choose **Straight row or column** and activate both endpoints to paint or erase a full line in one edit. **Cancel line** discards the first endpoint; **Undo terrain edit** restores the grid before the last completed edit. A line through a start or past the 16-square cap makes no changes. The three starting squares are unavailable. Difficult ground costs 10 ft to enter instead of 5 ft; walls block movement and sight. Leave all open squares connected and a route to the opponent, without relying on walking through its square. You can edit a disconnected draft but can’t export it until the route is fixed. Downloaded terrain is stored as a list in map order, with one type per square; the import preview shows each entry. Older files with one difficult square, one wall, or no terrain still open. The opening grid size, starts and return scene are still fixed. The table still does not disclose terrain layouts to player seats. Keep most labels to 60 characters and premise/summary/ending to 180; input is plain UTF-8 JSON up to 8 KiB. Start with the example and use the same private local server steps above.

### Walls between squares in encounter JSON

Advanced local setup: add optional `"movementEdges": [{"x":4,"y":5,"axis":"east"}]` to an encounter JSON file and pass it to the existing `--encounter FILE` setup command. Coordinates are **zero-based**. East blocks movement between column 5 and 6 of row 6; south would block between row 6 and 7 of column 5. Each entry is one internal edge, not a blocked square, and applies in both directions. At most 16 unique boundaries are supported. Leave all walkable cells connected and a route to the opponent, or setup will reject the file.

These boundaries also block sight and targeting when the line between the centres of the two squares crosses a wall, including at an angle. A line that passes exactly through a grid corner is blocked only when walls close both sides of that corner. Brushing one exposed wall end does not block the shot. A blocked attack is denied before a roll or spending the Action. Wall heights and partial cover from these edges are not modelled; move around the wall to get a clear shot. This does not change the GM’s explicit opponent reveal, publish wall locations to either player, or add a fog-of-war system. In Waymark, enable **Snap to grid**, draw straight walls on internal grid lines, and save editable JSON. In **Import from Waymark**, review **Drawn movement walls**, then select **Replace opening movement walls**. This replaces all movement walls, not terrain, and does not change the original file. Each segment becomes one wall per crossed square edge, up to 16 unique edges. Off-grid, diagonal, perimeter and oversized wall layers are not imported or rounded. Paths, rooms and props do not transfer.

In the encounter editor, use **Walls between squares** to tap a short line between squares and place a wall. Tap the thick line again to remove it. For keyboard entry, choose a column, row and side, then select **Add wall between squares**. You can also remove any wall with its labelled button in the list. These edits only change the draft, not an existing table. Reopening encounter JSON previews its edges before replacing the draft, and downloading makes a new copy. The existing 16-wall limit and route validation still apply.

On your turn, arrows on your local player map mark one-square steps the rules allow right now. Tap an arrow or use its keyboard-accessible Move button. The arrows use the same current choices as the buttons and do not reveal why a square is unavailable.

To place several walls at once, enable **Place a straight run of walls** and choose two internal edges on the same grid line. The whole run counts as one edit, and **Undo wall edit** restores the previous walls. Turn the option off to cancel a pending run. To cut an opening before the session, enable **Erase walls along the run** and pick two edges on the same line. You can undo the whole cut at once. This edits the map; it does not create a door that can be opened or closed during play.

**Open one wall edge during a session:** The GM seat lists **Open wall at
column …, row …** for the active battlefield’s authored wall edges. Open
one edge to let players move and see through it. Choose **Close wall** to
restore the boundary. This does not spend anyone’s turn or movement, and
saving and reopening the table keeps that opening. The player seats cannot
toggle it and still do not receive the wall layout. This is one temporary
opening per battlefield, not an interactable, locked or animated door.

On an eligible actor’s turn, **Dodge** spends the main action and displays the player’s own “Dodging until your next turn” status, including after saving and reopening. The engine applies disadvantage to attacks from attackers that character can see, and advantage on their Dexterity saving throws. A blinded dodger does not cancel the attacker’s advantage, and losing mobility or becoming incapacitated ends the benefit rather than restoring it automatically when the condition is removed. Starting the next turn or closing the encounter also clears Dodge. The GM may choose Dodge for an eligible GM-controlled actor; another player does not receive their Dodge flag or the hidden attacker’s private attack receipt. The save and condition rules are engine-tested, while actual Dodge and weapon attacks are available in the three-seat browser. This slice does not expose a general trap or saving-throw prompt in the local browser.

Players can select their own legal weapon attacks against the explicitly revealed opponent. Out-of-range or totally covered targets, hidden opponents, and other players are not selectable. The server validates the chosen weapon against the reviewed character sheet and resolves all modifiers and dice authoritatively; hit/miss, damage and roll total appear only in the initiating seat’s immediate response. The attack spends the real action and persists across reconnects.

The local player seat also offers a reviewed, limited spellcasting workflow. Known Fire Bolt and Magic Missile appear only against the explicitly revealed opponent when legally in range and not behind total cover. Magic Missile assigns every dart to that one target. Known Cure Wounds and Healing Word may target the caster; the corresponding action or bonus action, available spell level and remaining slots are checked by the same engine that applies the effect. The player receives a private damage or healing receipt; the other player seat does not get the caster’s spell list or receipt. Except for paired Bless below, multi-target spell assignment and spell mechanics not yet supported by the engine are not exposed in this slice.

The GM can select **Share party healing targets** during an encounter with both reviewed player characters. This enables Cure Wounds and Healing Word on the other participating allied player when the authoritative distance, visibility and resource rules permit it. A player sees only their legal target’s name, not their sheet, position or total HP; the caster receives the actual healing amount privately and the healed player sees their own updated HP. The GM can stop sharing at any time outside a pending reaction. Sharing remains in effect through server recovery and ends when a new encounter starts. It does not enable friendly-fire or hostile healing, expose another character’s spell list, or grant either player control over the other.

The local player seat supports **Bless** on self, the explicitly shared allied player, or both reviewed player characters at once. When both are legal, a separate **Self + [ally name]** choice appears. Each selected character must independently satisfy the same active-scene, visibility, cover and 30-foot range checks. The paired choice spends just one action and one spell slot; it does not prompt the GM or caster to resolve the buff twice. It consumes the reviewed spell slot and action and applies the engine’s existing d4 attack/save bonus. Casting again replaces concentration; the caster sees their concentration and expiry round, while a recipient sees only their own Blessed status. An own-turn **End concentration** control spends no action. Direct attacks on the caster resolve concentration checks automatically; the caster sees their last total, DC and maintained/lost result without the attacker’s identity. The underlying engine also ends concentration on incapacitation and at its tenth-round expiry; the local table clears it at encounter closure because it does not yet track out-of-combat spell time. Revoking party sharing removes the paired choice for future casts but does not cancel an already-active Bless. Replacing paired concentration with a single-target cast ends the effect for any excluded recipient. The paired caster receives only a private target-count confirmation, not another actor’s HP or concentration state. The ally sees only their own Blessed status. The local table still has exactly two reviewed player seats: arbitrary third targets, companion or hostile targets, multi-target Magic Missile, other concentration spells and private concentration receipts for damage sources not yet exposed as direct attacks are not implemented in this slice.

### Reviewed combat Help

In the reviewed two-player encounter, a player can use **Help against [foe]** when the GM has revealed the opponent, it is within 5 ft and visible, and another eligible player is participating. This spends only the main action. The next attack roll by the other player against that foe gains advantage; disadvantage cancels it normally. A miss still consumes Help, and unused Help expires at the start of the helper’s next turn or when combat closes. It applies to supported weapon attacks and Fire Bolt attack rolls, not automatic damage or saving-throw spells. The helper sees only their own active status; the other seat receives no helper identity or private sheet. Role, target, revision, duration and roll are checked on the server. This bounded combat choice is not a general skill-check Help prompt, GM-controlled creature Help or companion-specific rule.

### Reviewed short and long rests

Outside combat, the GM may choose **Open safe short rest** or **Open safe long rest** after deciding that the party is in a suitable location and has enough time. Nothing heals automatically when a window opens. Each eligible player can accept once. A short rest allows spending zero or more of your remaining Hit Dice; the engine rolls them and applies your Constitution modifier, restores the supported Second Wind recovery and records the spent dice. A long rest restores your HP, Hit Dice, spell slots and supported class resources under the existing engine rules. Another seat does not receive your dice, resources, HP or acceptance status. The GM may inspect the full save and can close the window even if a player hasn't accepted. The window and independent acceptance records survive a cold restart; a new encounter or scene progression requires closing the current window first. The GM selects eligibility, including time and frequency; this prototype does not automate a clock, exhaustion, safety, interrupted rest, companion recovery or every class-specific rest feature.

### Downed characters and death saves

When an attack reduces your character to zero HP, the player seat shows their own death-save counters. The engine rolls a death save automatically when the shared combat advances to that character's turn; there is no second roll button. Only that player and the GM see the result, and the roll and counters persist when the server reopens. Downed players cannot move, attack, cast or spend resources, but may end their turn. Three successes stabilize at zero HP, and a stable or dead character no longer rolls at turn entry. A natural 1 adds two failures; a natural 20 restores 1 HP and normal movement availability for that turn. Existing healing spells can restore a living downed ally after the GM explicitly shares party healing targets and the caster meets all spell requirements. Healing restores HP and clears death-save counters; prone stays until the character legally stands. A dead character cannot be healed by these spells. This is the engine's current automatic death-save slice, not a full implementation of every death-save modifier, out-of-combat recovery, resurrection or creature-specific death rules.

### First Aid (reviewed local party combat)
The GM can share party healing targets to allow an adjacent player to attempt First Aid on a living, unstable ally at 0 HP. The action uses Wisdom (Medicine) against DC 10; the engine reads the character’s Medicine proficiency and applies poison disadvantage. Success clears death-save counters and stabilizes without restoring HP; failure still spends the action. No inventory item or spell slot is consumed. The target must be on the same map within 5 feet and accessible under the reviewed line-of-sight/cover rules. Only the acting player receives their check result and the other player sees their own status; sharing does not publish private HP, counters, or character sheets. Other stabilization items, bonuses, special reach, noncombat recovery and automatic one-hour recovery remain outside this slice. Rule reference: [2024 Free Rules, Playing the Game, Stabilizing a Character](https://www.dndbeyond.com/sources/dnd/br-2024/playing-the-game).

### Healer kit (reviewed local party combat)
A separately purchased or starting Healer’s Kit starts with ten charges per kit. The same GM party-healing share and reachable living unstable ally gate the kit choice. Spending one action and one charge stabilizes the ally at 0 HP without a Medicine roll; the private actor receipt and status show remaining uses. The kit count decreases only when a kit is exhausted. Partial charges survive reconnect and are not replenished by a rest. Previously reviewed saves with no charge record have never used this action and start with full kits. Reviewed new grants add ten uses per kit; generic transfers and adjudication item changes involving a charge-tracked stack are refused rather than silently refilled. Handling partial-kit trades, other healing items, and broader special abilities is not included. Rule reference: [2024 Free Rules, Equipment, Healer’s Kit](https://www.dndbeyond.com/sources/dnd/br-2024/equipment).

### Administering a healing potion (reviewed local party combat)
A player can use one ordinary healing potion on a living ally within 5 feet after the GM shares party healing targets. The engine consumes one potion and the current turn’s bonus action, rolls 2d4 + 2 and caps the restoration at the recipient’s maximum HP. A living downed or stabilized ally can recover and clear death-save counters; prone remains. The administering player receives the amount restored and their own remaining potion count, not the ally’s total HP, inventory or death counters. The recipient sees their own updated status. The existing self-use control and allied use both recognize the ordinary potion purchased during guided creation and the older demo inventory identifier. No spell slot or main action is spent. Greater potions, enemy targets, unusual reach and special item effects are outside this reviewed slice. Rule reference: [2024 Free Rules, Equipment, Potion of Healing](https://www.dndbeyond.com/sources/dnd/br-2024/equipment).

### GM condition rulings (reviewed local combat)
During an active encounter, the GM can apply or remove Poisoned, Prone, Blinded or Restrained on a living participant with a private reason. The form shows only currently valid changes, excludes condition-immune applications and is unavailable during pending reactions. It does not spend any participant action or roll dice. The existing engine handles attack/check disadvantage and prone movement/standing; the affected player sees their own condition, not the GM reason, another player’s condition or hidden opponent details. The GM is responsible for deciding when an adjudicated condition starts and ends; there is no automatic source duration or overlapping-condition tracker in this slice. Other conditions, resurrection, automatic hazard saves and combat-tracker-wide rules remain outside the form. Rule reference: [2024 Free Rules, Rules Glossary](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary).

### Voluntary prone, crawling and standing
During a reviewed local encounter, the current player or GM-controlled creature can voluntarily drop prone when its speed is not zero. This costs neither an action nor movement, even if it has used its turn’s movement or action. While prone, the existing step engine adds the crawling cost (a normal five-foot square costs ten feet); difficult terrain, walls and opportunity reactions still use the native movement rules. Standing costs half the creature’s current speed and is available only if enough movement remains. A prone creature’s attack has disadvantage, and its posture persists until it stands or the GM removes the condition. The acting seat receives its own status/choices; players receive no hidden opponent posture data. This does not add Grapple, Shove or special creature movement. Rule reference: [2024 Free Rules, Playing the Game](https://www.dndbeyond.com/sources/dnd/br-2024/playing-the-game).

### Reviewed blindness
The GM may record or remove Blinded with a private reason. Ordinary vision-dependent actors cannot make opportunity attacks they cannot see, and a blinded nearby opponent does not impose the normal close-range ranged attack penalty. Attack disadvantage against a visible-position target and advantage against a blinded target cancel when both apply. Healing Word and Magic Missile require sight; Fire Bolt remains an attack against a previously shared target, and touch healing remains available. This is not a per-seat simulated vision mask, special senses engine, blindness-duration system or automatic sight-only ability check. The GM still adjudicates those details. The separate three-seat browser regression verifies the actual commands and cold recovery.

### Ordinary unarmed damage
For a reviewed level-one Fighter, Rogue, Wizard or Cleric, the player may choose an ordinary unarmed blow against the shared living hostile creature within five feet. It spends the main action, uses Strength and proficiency for the attack, and on a hit deals fixed bludgeoning damage from Strength (no damage dice to double on a critical hit). Normal attack advantage/disadvantage, cover, resistance and immunity apply. The selected/equipped weapon and weapon mastery are unchanged. The player gets their own attack result, not the opponent's remaining HP; the other player receives no private receipt. Monk Martial Arts, Tavern Brawler, unarmed fighting style, special unarmed profiles, reaction attacks, grapple and unusual multiattack/deflection combinations need separate review. The following prone and push options are separate from this damage option. [2024 Free Rules: Unarmed Strike](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary).

### Reviewed shove and opponent size
The GM must explicitly review the original local encounter opponent’s size, with a private reason; pre-existing saves with no reviewed size stay unknown. The record can be changed or cleared when no decision is pending. The one-square grid currently supports only known Tiny, Small and Medium creatures for this action, and the target must be no more than one size larger than the acting player. The larger sizes can be recorded, but their footprints are not yet supported for shoving. The reviewed ordinary player can choose **Shove prone** against the revealed living opponent within 5 feet on the same elevation with an unobstructed line, provided it is not already prone or immune. The attack action is spent; no attack roll, damage, slot or reaction is spent. The turn waits for the GM-controlled defender to choose Strength or Dexterity. The engine sets the DC from the actor’s Strength and proficiency and resolves the chosen saving throw, including its existing saving throw modifiers. Failure applies prone and success leaves posture unchanged. The initiator sees the outcome only, not the defender’s roll or private size-review reason; the other player receives no outcome. Pending saves and results persist across a server restart. Large creature footprints, special unarmed traits, voluntary failed saves, player-controlled defenders, reactions and Grapple require separate review. [2024 Free Rules: Unarmed Strike and Saving Throws](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary).

**Shove away** uses the same size review, action, and defender save, but can also target a prone opponent. On a failed save the target moves one square (5 feet) directly away, without spending either creature’s movement or triggering opportunity attacks. A wall, blocked edge or corner, occupied landing square, map edge, or elevation change prevents the push; no alternate destination is chosen. The initiator sees “no room to push” without an explanation of hidden obstacles or creatures. Pending pushes survive reconnects, and older pending prone shoves retain their original meaning. Falling, hazards, and multi-square footprints are outside this workflow.

### Reviewed restraint ruling
The human GM may record or remove **restrained** on a living encounter participant, with a private reason, subject to immunity and pending-decision checks. Restrained creatures have zero speed, cannot take movement steps, lose an active Dodge, make attack rolls at disadvantage, grant attackers advantage, and make Dexterity saving throws at disadvantage. The ruling itself spends no action, reaction or dice. A removal does not erase other conditions; this bounded movement engine restores the ordinary movement budget at the next turn, not partway through an already-zeroed turn. Causes, overlapping effects, duration, and escape decisions remain the GM’s responsibility; this is not automatic Grapple or spell adjudication.

### Reviewed Paralysis

During an encounter the GM may privately record or remove **paralyzed** on a reviewed living participant. The engine blocks movement and actions, ends Dodge and concentration, grants attackers advantage, makes nearby hits (within 5 feet) critical, and resolves Strength and Dexterity saves as automatic failures without rolling. The affected player still has an End turn control; an independent condition such as Prone survives removing Paralysis. Removal does not reset spent actions or recreate a lost movement budget partway through a turn. A reason is visible only to the GM. This workflow does not automate the cause, duration, repeat saves, or a pre-encounter initiative ruling.

### Reviewed Stunned condition

The GM can manually apply or remove Stunned on a reviewed living participant during an encounter. Under revised rules, it prevents actions, bonus actions and reactions, ends Dodge and concentration, gives attackers advantage, and automatically fails Strength and Dexterity saving throws. It does **not** reduce speed or make nearby hits automatically critical. A stunned participant can move on their turn using their available movement and normal terrain costs, including standing from prone; movement can provoke and resume after an opportunity reaction. Restrained, paralyzed and unconscious conditions still prevent movement as applicable. This is a manual ruling, not automated causes or durations; speech and pre-encounter initiative adjudication are outside this workflow.


### Reviewed Incapacitated condition

The GM can privately apply and remove standalone Incapacitated on a reviewed living creature on the current map, before or during combat. Before combat the editor offers Incapacitated and Deafened, and it is unavailable during an open reviewed rest. It prevents actions, bonus actions and reactions, and ends Dodge and concentration. Movement, standing and dropping prone remain available within ordinary speed, terrain and opportunity-reaction rules. Incapacitated alone does not grant attackers advantage or automatically fail Strength or Dexterity saves; separately applied conditions still take effect. Starting a new encounter with Incapacitated (including Stunned, Paralyzed, or Unconscious if already recorded) rolls initiative with disadvantage; the private GM state records both dice and the lower die is used with the ordinary initiative modifier. Applying or removing conditions after initiative does not re-roll it. No automatic cause, duration, speech restriction or general advantage/disadvantage adjudication is included.

### Reviewed GM-directed saving throw

During an active encounter the GM can choose a reviewed living participant, one of the six saving throw abilities, DC 1–40, a private reason and optional additional advantage/disadvantage. The engine rolls and applies the existing modifiers, conditions, Bless and Dodge normally. Its recorded result is private to the GM and remains available after reconnect; the GM adjudicates any consequences separately. No action, movement, hit points, resources or reaction is consumed, and the tool is unavailable during unresolved reactions. It does not automate save origins, line-of-effect, damage, rest or out-of-combat checks.

### Reviewed GM-directed ability check

Before or during an encounter, choose a reviewed living creature on the current map, an ability, DC 1–40, adjudicated proficiency (none, proficient, expertise), additional roll advantage/disadvantage and a private reason. Select Hearing or Sight only if the task actually requires that sense. The engine automatically fails a hearing-required check for a Deafened creature or a sight-required check for a Blinded creature, without spending a die. Otherwise the normal ability/proficiency calculation and Poisoned disadvantage apply. Deafened does not by itself restrict motion, attacks or saves. The GM may manually apply/remove Deafened before or during combat; the reason and check result are private and survive reconnect. This tool does not automatically apply conditions, XP, damage or other consequences, adjudicate skill proficiency, or simulate sound/visibility masks. No check during unresolved reactions or an open rest.


When the GM wants to check whether a creature notices something without rolling, choose **Passive Perception (no roll)** in the same form. Wisdom is fixed. The engine uses 10 + Wisdom modifier + the GM-selected Perception proficiency (none, proficiency or expertise), with +5 or −5 for the final advantage or disadvantage and 0 if they cancel. Required hearing/sight and existing Poisoned or visible-source Frightened rules still apply. The score and DC result are private and survive reconnect. This does not detect, reveal or change anything in the scene automatically.

### Reviewed Frightened (revealed opponent only)

**Share a check outcome.** After a normal rolled GM ability check for a living player, the GM may choose **Share last check outcome with [name]** immediately. The player receives just the ability and success/failure in their seat; neither the DC, dice, proficiency, modifiers, private reason nor another actor's result is sent. Passive Perception and NPC checks remain private. Sharing costs no dice or combat resources, cannot be repeated, and is unavailable after an intervening action or pending decision. The shared outcome persists on reconnect in the same scene/encounter; it disappears on combat start/end or scene change. The player cannot publish or alter the receipt.

**Let the player roll a reviewed saving throw.** In an active reviewed encounter, select a living player in the GM saving-throw form, enter the ability, DC, mode and private reason, and choose **Ask player to roll** instead of rolling it yourself. Only that player's seat receives the ability and a **Roll** button. The other player sees only that a reviewed decision is pending; the GM can cancel without rolling. The table pauses until the assigned player rolls or the GM cancels. The engine uses the existing saving-throw calculation, conditions, Bless and Dodge, with no new damage, action costs or automatic consequences. The rolling player sees their own dice and total (or that no dice were rolled), never the DC, GM reason or success/failure. The GM sees the full adjudication. Reopening the same table keeps the pending request and the owning seat's last recorded roll; other players never receive it. The ordinary direct GM saving throw remains available for NPCs and players.

The GM may apply or remove Frightened on a living player in the reviewed encounter after explicitly revealing the original opponent. This ruling records that opponent as the single fear source. Attacks and ability checks have disadvantage while the source is in line of sight (unless blinded); voluntary movement cannot approach the source, even when out of sight. Equal-distance and retreating steps, normal action economy and saving throws are otherwise unaffected. Forced movement does not use this restriction. A source no longer alive and revealed is inert, and the condition is cleared when this encounter ends. Only the affected player sees their own condition, not the GM reason or source record. Other creatures, hidden sources, automatic causes and durations remain manual rulings.
