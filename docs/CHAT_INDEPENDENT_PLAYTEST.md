# Independent chat-led acceptance (R48)

This record documents one actual fictional assistant-to-assistant playtest of
draft commit `e8b5682e7a411567520fa730070fe6f9b46f6457`. The independent
player sent ordinary messages and the DM operator used the real `chat-cli.mjs`
commands. The player did not enter command JSON. The DM waited for the
player's decisions and explicit review approval. This is evidence of the
operator workflow, not a deployed ChatGPT integration or end-user session.

## Verified journey

| Stage | Observed result |
| --- | --- |
| Guided creation | Level-one Wood Elf Rogue, Criminal; identity, scores, training, equipment through revision 5 review. |
| Explicit approval | Finalized only after the player confirmed the reviewed sheet; revision 6 at Old Waypost. |
| Investigation | Ordinary player request; bound d20 with +3, actual player-provided 14 produced 17 and success. |
| Pending handoff | Before applying that die, copied its immutable private bundle and restored the exact request into a fresh save path with the separately retained matching receipt. The player roll was committed in that restored session, revision 7. |
| Negotiation | Bound guided Persuasion, player-provided 18 plus the supported +4 gave 22 and success, revision 8. |
| Peaceful route | Player's authorised handover and travel, revisions 9 and 10, guardian alive. Warden's Shelter became available. |
| Quest completion | Player explicitly requested the report. Revision 11: lantern returned peacefully, +100 XP and +35 gp, ending with HP 10/10, 100 XP and 59 gp. |
| Final cold recovery | Copied final bundle into another independent fresh path, verified receipt, restored identical complete public view, no remaining lantern or pending roll, and rejected an attempted repeat report. Private check reasons were absent from the public view. |

The player-selected character concept included a missing companion; the DM's
improvised narration about that search was not an authored engine objective
and was not mechanically tracked. The actual quest completed was the authored
Waypost lantern quest. No private checkpoint, raw save, hidden DM reason,
commercial sourcebook, real campaign or credentials are included here.

## Reproduce the operator workflow

1. See [Chat quickstart](CHAT_QUICKSTART.md) for an approved private temporary
   save and immutable checkpoint directory; start a new campaign rather than
   editing a real campaign.
2. Use [Chat play](CHAT_PLAY.md#create-the-players-character-first) to gather
   choices in ordinary messages, preview the exact sheet at review, and obtain
   explicit confirmation before finalization.
3. Accept ordinary actions, preview the appropriate reviewed operation and
   present the returned roll request. For a pending roll, copy the private
   verified bundle and separately retained trusted receipt and use
   `restore-bundle` on an unused path. Check the restored revision and exact
   request before accepting the player's original die once.
4. Continue via the authored peaceful handover (requires a just-resolved
   successful guided Persuasion check), travel and report. Request and verify a
   fresh final restore using the final matching receipt. Compare the complete
   player view and HUD; confirm that the quest cannot be rewarded twice.
5. Record player-safe results and test limitations; never publish private
   campaign bundles. The automated companion regression is
   `node chat-private-bundle-test.mjs`.

## Follow-up gaps observed during R48 (historical)

- The reviewed sheet retained the chosen Expertise skills, but the actual
  Persuasion request used +4 (Charisma +2 and proficiency +2), not +6. The
  operator disclosed this manual-effect limitation rather than silently
  treating the extra proficiency bonus as automated. R49 subsequently implemented reviewed level-one Rogue Expertise on named checks, with a focused actual CLI regression and pending-roll upgrade guard. This does not retroactively change the R48 result.
- General Influence receipts are not sufficient proof for the authored
  peaceful handover gate, which currently expects the specific successful
  guided check (or the supported Tactical Mind follow-up). Use the documented
  route; don't claim generic Influence automatically grants quest objects.
- Cross-session transfer was a deliberate operator-controlled copy and fresh
  restore on this computer, not automatic cross-chat persistence. A real user
  ChatGPT transport and an independent human-GM/players pilot remain unverified.
