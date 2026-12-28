# Shared local campaign and DM adjudication

Serve the repository root from the same origin (`python -m http.server 8000`), then open `/web/board.html` and `/web/pets.html`. The board and companion sheet now read the same active browser campaign. The companion sheet can import a private JSON save, and asks before replacing an active campaign. The board's Save button starts sharing its current demo when no shared campaign exists; Load reads the active shared campaign. After a shared save is loaded, engine transactions from either page write their new revision to browser storage. Download a private JSON copy from either the main board or the companion sheet for backup. On the main board, **Restore private JSON** opens one of those copies after a confirmation. If the local save cannot be read, the board opens the fictional demo without overwriting it. Restoring a valid backup preserves unreadable bytes in a separate local recovery slot before replacement. The board requires a mapped scene with a player-controlled actor; it is not a viewer for every CLI campaign. Saves on different browsers or devices are **not synchronized**.

The browser checks the last loaded revision before writing, so a tab with an older revision asks you to reload. `localStorage` does not provide an atomic compare-and-swap across simultaneous tabs, and a browser profile can be cleared. For long-term or multi-user persistence, a private server with transactional revisions, authentication and backups is still required. The local DM switch and the approval checkboxes are explicit acknowledgements, not identity checks or access controls. A browser save contains DM-only state and is visible to other scripts on the same origin; run this prototype only on a trusted local origin.

## Wrap up and resume a session

When the board returns to Exploration, open **Session checkpoint**. Write what happened and what to do next, then choose **Save checkpoint**. If you fought since the last checkpoint, the board marks the latest resolved encounter as won or ended. This is a separate transaction: it neither ends combat nor claims XP or loot. Reopen the board or restore a downloaded private JSON file to see the latest checkpoint and resume the same campaign state. The CLI `hud` projection exposes the same checkpoint for a DM handoff.

## Try an original two-scene adventure

On a fresh board, choose **Play the waypost adventure**. Fight the scrap sentinel, then travel to the warden’s shelter using the destination control. You can stop in either scene after combat, save or download a checkpoint and return later. **Report back to the warden** completes this fictional objective only once. The demo does not overwrite an existing browser campaign; to preserve it separately without replacing your active slot, download its JSON.

Travel is available for visible links with explicit arrival tiles in the authored map, and only outside combat. Other maps do not offer travel automatically. The new control calls the existing engine map-entry transaction; it does not infer travel times or destinations.

## Interpreting unusual requests

The companion sheet's **DM interpretation and sheet edits** form accepts free-text player intent, DM reasoning and a source section or campaign-specific ruling. A ruling can allow, deny, or set conditions without changing a sheet. A reviewed `adjudicate` command can change item quantities, bounded sheet values and ability modifiers, spells, attack profiles, manual features, custom actions, and companion upgrades. Both player and DM approval are required for sheet edits. Every accepted command is revision checked, validated as a whole, and recorded in the campaign event log; the adjudication ledger records its reason and affected actor.

For example, the DM can grant recovered robot legs to the owner, record their use, then give the Steel Defender a manual upgrade and a custom action. These are separate reviewed transactions. The engine does not infer that a monster yielded parts, assign a published crafting rule, or automatically execute a custom action; its cost and effect must be adjudicated when used. During combat, sheet edits are blocked to keep the active turn consistent. Published source content belongs in the private Testing Environment repository; this public repository stores only code and original examples.

Run `node adjudication-test.mjs` and `node campaign-store-test.mjs` for the transaction and same-browser storage checks. Browser interaction and physical touch QA remain separate gates.
