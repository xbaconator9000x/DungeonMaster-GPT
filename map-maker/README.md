# Waymark · D&D battle map maker

Standalone, two-dimensional map editor in DungeonMaster-GPT. No account, API, campaign state or third-party art. Serve this directory over HTTP locally for development or HTTPS for deployment. Open `index.html` directly to use the editor without a server; service-worker caching needs HTTP(S).

**Start here:** [Open Waymark](https://dungeonmaster-map-maker.xbaconator9000x.chatgpt.site), then expand **How to use Waymark** for the in-editor guide. On GitHub, pick a lesson below.

- [Draw and build](#draw-and-build)
- [Make and paint a prop](#make-your-own-props)
- [Export for D&D Beyond](#dd-beyond-maps)
- [Keyboard controls](#keyboard)
- [Android build and install](../map-maker-android/README.md)

<details>
<summary>Try the sample map in four steps</summary>

1. Select **Load sample** to open The Willow Ford. Export an editable JSON backup first if you already have a map you want to keep.
2. Turn on **Snap**, choose **Path**, then draw a short path onto the end of an existing path. Turn on **Smooth edges** to compare the shapes.
3. Switch **Map style** between **Classic** and **Ink & wash**. This changes the look without changing which squares are painted.
4. Choose **Assets → Make a prop**, paint a mark, then select **Save to this map** and tap a square to place it.

</details>

## Screenshots

![Waymark editor with the Willow Ford sample map, terrain controls and grid](guide-images/waymark-desktop.webp)

<details>
<summary>See the quick guide and prop painter</summary>

![In-editor quick guide, with the river and path lesson expanded](guide-images/waymark-quick-guide.webp)
![The prop painter showing a brass altar with a painted red mark](guide-images/asset-maker-desktop.webp)

</details>

## Draw and build

- **Terrain:** ten textured surfaces; drag a one-, three- or five-square brush.
- **Path:** drag a dirt trail, cobblestone path or boardwalk. Choose a width. Turn **Snap** on to draw connected, square-cornered path tiles instead of freehand paths.
- **Room:** drag between opposite corners. Use a square drag for a circular room, or set Rectangle; choose timber, stone or earth floors, and fully enclosed walls. Place a Door from Assets near a wall to make a doorway. Removing the door restores the wall. Older files keep any saved entrance.
- **Wall:** drag a horizontal or vertical masonry or timber wall independently of rooms. Turn **Snap** on to align it with grid edges. Place a Door on a room or standalone wall to cut an opening, or erase the door to close it. Erase a wall segment itself to remove it.
- **Assets:** 30 starter props plus 356 original variants in 13 packs. Browse by pack, or search by item, family or material. Tap to place. The Select tool moves, rotates, rescales or deletes placed art. With **Snap** on, props land at tile centres and standalone doors land on the nearest tile edge. Doors next to rooms align with the drawn wall. Use **Select → Rotation** to turn a prop; a snapped door adjusts to the nearest edge on that axis. For a mounted door, drag it onto another side to change its axis, or flip it 180° on the same wall. Use **Stairs & ladders** for the ready-made straight up/down, turning, buried and ladder pieces.
- **Settings:** 6–80 squares per axis; daylight, dusk, moonlight and fog; adjustable tone; grid preview, pinch zoom, and pan. Use two fingers to zoom without editing the map.
- **Saving:** edits are stored locally on this device, not in your account. Export editable JSON to move a map between devices or keep a backup. Resize can crop outer content; undo restores it. Load The Willow Ford from Import & export to try a complete example.

## Asset suites

See the [complete catalogue with counts and variants](ASSET_CATALOG.md). Pack artwork is drawn locally from original canvas code, with no image downloads. The app includes all listed variants. You can mix assets across packs on the same map. Doors and gates are separate pieces; trap art does not implement game mechanics.

## D&D Beyond Maps

For a player-facing map, use **Export PNG** with **Bake grid into PNG** off. The status reports final pixel dimensions, map dimensions, and pixels per square. Large exports cap their longest edge at 4096 px and reduce the square size uniformly. In [D&D Beyond Maps](https://www.dndbeyond.com/posts/1570-d-d-beyond-maps-how-to-start-playing-today), open **Open Map Browser**, select **My Uploaded Maps**, choose **Upload Map**, then use the grid alignment step after **Next**. Match the grid to the exported number of columns and rows. This imports a map image, not walls, lighting settings, tokens or encounter data. D&D Beyond account/upload prerequisites apply. A live upload was not tested.

## Keyboard

Tab to the map canvas. Arrow keys move the cursor and Space or Enter applies the active tool. For rooms, paths and walls, mark the start, move to the end and press Enter again (Escape clears the start). All controls are available with Tab; export works with native WebView save handoff when present.

### Make your own props

Open **Assets → Make a prop**. Pick a top-down shape, a textured material (wood, stone, metal or cloth), colour, width and depth. Name it and select **Save to this map**, then tap a square to place it. Custom props can be rotated and scaled like stock assets. Choose an existing custom prop in the maker to edit it; changes apply to all its placements and can be undone.

Up to 32 designs travel with the editable Waymark map JSON. **Export prop PNG** saves the current preview as a standalone transparent 256 × 256 image. Custom props are artwork, not doors, walls, collision or lighting rules. The first version is a parametric maker, not a freehand editor or an image upload tool.

Use **Import & export → Export GM layout** when moving a design with custom props to the separate GM encounter importer. This omits custom prop art and keeps the compatible layout; keep the regular editable JSON as your full map backup. The GM importer still has its own map size and supported-layer limits.

Paint directly on the prop preview with a mouse or finger. **Brush colour** is independent of the base material colour. Use the eraser to restore the texture or **Undo stroke** to reverse a mark. Paint clips to the shape and travels with editable JSON, placed props, and transparent prop PNGs.

### Connected edges
Drag the **Terrain** brush to shape a river or a patch of ground. Waymark rounds inside and outside corners where two materials meet, and draws a shoreline along the water. For a tile-based path, turn on **Snap**, then drag as usual. Touching snapped strokes combine within each consecutive group of snapped paths so turns and junctions share one edge; switch Snap off for the original freehand path. Your editable map still stores the same tiles and paths, so old maps get the same drawing rules without a file conversion.

Enable **Smooth edges** to blend diagonally stepped terrain banks and snapped paths into continuous slopes and gentler curves. It affects the preview and PNG, not the painted squares or editable JSON. The browser remembers the display preference on this device. For completely freehand path strokes, switch **Snap** off.

Choose **Map style → Ink & wash** for tinted terrain, pastel paths and floors, inked walls and matching stock props, foliage and buildings. Water has pale aqua washes, current marks and a thin shoreline with a sandy fringe. **Smooth edges** is a separate option for long diagonals. The style is remembered on this device and used in the preview, stock thumbnails and PNG exports. Editable JSON, GM layouts and custom prop art stay the same.
