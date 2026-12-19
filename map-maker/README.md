# Waymark · D&D battle map maker

Standalone, two-dimensional map editor in DungeonMaster-GPT. No account, API, campaign state or third-party art. Serve this directory over HTTP locally for development or HTTPS for deployment. Open `index.html` directly to use the editor without a server; service-worker caching needs HTTP(S).

- **Terrain:** ten textured surfaces; drag a one-, three- or five-square brush.
- **Path:** drag a dirt trail, cobblestone path or boardwalk. Choose a width.
- **Room:** drag between opposite corners. Use a square drag for a circular room, or set Rectangle; choose timber, stone or earth floors, walls and an optional entrance.
- **Assets:** 30 original overhead trees, terrain objects, props and modular building pieces. Tap to place. The Select tool moves, rotates, rescales or deletes placed art.
- **Settings:** 6–80 squares per axis; daylight, dusk, moonlight and fog; adjustable tone; grid preview, zoom, and pan.
- **Saving:** edits are stored locally on this device, not in your account. Export editable JSON to move a map between devices or keep a backup. Resize can crop outer content; undo restores it. Load The Willow Ford from Import & export to try a complete example.

## D&D Beyond Maps

For a player-facing map, use **Export PNG** with **Bake grid into PNG** off. The status reports final pixel dimensions, map dimensions, and pixels per square. Large exports cap their longest edge at 4096 px and reduce the square size uniformly. In [D&D Beyond Maps](https://www.dndbeyond.com/posts/1570-d-d-beyond-maps-how-to-start-playing-today), open **Open Map Browser**, select **My Uploaded Maps**, choose **Upload Map**, then use the grid alignment step after **Next**. Match the grid to the exported number of columns and rows. This imports a map image, not walls, lighting settings, tokens or encounter data. D&D Beyond account/upload prerequisites apply. A live upload was not tested.

## Keyboard

Tab to the map canvas. Arrow keys move the cursor and Space or Enter applies the active tool. For rooms and paths, mark the start, move to the end and press Enter again (Escape clears the start). All controls are available with Tab; export works with native WebView save handoff when present.
