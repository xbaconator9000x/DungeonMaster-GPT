# Reusable player dice tray

Open `web/dice-tray.html` once in a browser and keep it available alongside the campaign. No service, credentials or network needed. Select check/attack/save (normal, advantage or disadvantage, optional Guidance, modifier) or custom dice (d4–d100 and quantity), then roll. The result stays locked until New roll. Copy the JSON to the DM chat. The DM associates the raw dice with the actual pending request and applies the authoritative modifier; never accept the client's total as the ruling. Local roll state is retained across reloads where browser storage is available.

The experimental chat gateway supports revision-bound player-submitted **exploration skill checks**; no automatic roll on receipt, no DC in the public projection, no extra dice and no replay. Player-supplied dice are table-trust, not remotely attested randomness. A successfully submitted roll is final; do not reroll without the DM's explicit new check. Attack, initiative, damage and save rolls remain general tray functions until their engine intake is implemented and verified.

Logic regression runs in `npm test`. Browser test: `DMGPT_CHROMIUM=/path/to/chrome node dice-tray-browser-test.cjs` (or Playwright-managed Chromium).
