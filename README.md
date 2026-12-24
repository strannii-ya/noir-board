# Noir Board

Turn an Obsidian Canvas into a pixel art detective board. Your cards stay where you put them. Notes look like newspaper clippings, folded paper or sticky notes, images get photo borders, and pins and threads follow the cards as you move them.

![Case 17 in Amber, with a brass lamp above a corkboard and red threads linking the clues](./docs/case-17.jpg)

*Preview of the included fictional Case 17 board, rendered with the plugin's drawing code. The exact layout depends on your viewport, fonts and Obsidian theme.*

## First case

1. Enable the **Canvas** core plugin and **Noir Board** on desktop.
2. Open a canvas. Select the **ceiling lamp** in the Canvas controls to switch this board between Noir Board and the standard view.
3. Select the **light bulb** to turn the light off or back on across the vault. The fixture stays in place. The paper and photos dim with the room. Select a card for full brightness. Your brightness setting is remembered.
4. Select the **palette** to choose a theme just for the current canvas. Pick **Amber** on one canvas and **Monochrome** on another. Both choices survive a restart and follow renames made in Obsidian.
5. Drag a card to move its threads. Select a card to straighten it or double-click to edit as usual.

To try the sample, copy the whole [Noir Board - Case 17](./demo/Noir%20Board%20-%20Case%2017) folder into the root of your vault, keeping its name. Open **Case 17.canvas** and zoom to fit. The two illustrations are local files in that folder.

## Make it yours

Open **Settings → Noir Board**. The controls are available in English and Russian.

- **Default board theme** applies wherever the palette is set to **Use vault default**. An explicit theme stays fixed even if it matches the current default. Amber uses warm light and faded paper. Midnight has blue glass and cool ink. Monochrome leaves red pins and thread against silver paper.
- **Lamp light** and **Lamp brightness** adjust lighting across this vault. Paper tilt, dust and smoke also apply to all styled canvases.
- **Pixel smoke** adds a soft plume shortly after opening a board and roughly every 2 minutes and 20 seconds after that. **Dust motes** drift independently. With reduced motion enabled in your system, the smoke disappears and dust stays still.
- **Tilt the paper** controls rotation. Card styles stay consistent between sessions. Changing the theme leaves the paper mix intact.
- **Style all canvases** sets the default for this vault. Turn it off to opt in on individual boards. **Reset individual themes** returns all canvases to the vault default while preserving each board's paper mix and on/off choice. **Reset** under **All per-canvas settings** also clears shuffles and on/off overrides.

| Midnight | Monochrome |
| --- | --- |
| ![Night-blue board with pale cyan light](./docs/midnight.jpg) | ![Silver board with red pins and threads](./docs/monochrome.jpg) |

With a canvas active, open the command palette and search for **Noir Board**. You can toggle the detective board for this canvas, shuffle its paper styles, choose or cycle the theme for this canvas, or toggle the lamp. Only the appearance toggle is available when styling is off.

## Manual installation

Requires **Obsidian desktop 1.15.1 or later**. Tested on macOS with 1.15.1.

1. Download `main.js`, `styles.css` and `manifest.json` from the [latest release](https://github.com/strannii-ya/noir-board/releases/latest).
2. In your vault's configuration folder, create `plugins/noir-board/` and put those three files directly inside. The default path is `.obsidian/plugins/noir-board/`.
3. Restart Obsidian and enable **Noir Board** under **Settings → Community plugins**.

For a manual update, disable the plugin, replace the same three files and enable it again. Leave `data.json` in place to keep your settings.

## Privacy and compatibility

Noir Board is free and works offline. It has no telemetry, ads, account requirement, network calls or external files to install. It draws its own textures and sprites locally. The plugin does not change note text, attachments or Canvas files. Normal edits you make in Canvas are still saved by Obsidian.

The only plugin data saved is your preferences, including relative paths of canvases with overrides and shuffle seeds, in the plugin's `data.json`. Treat that file as private if you share a vault.

Canvas rendering relies on internal Obsidian elements that may change in a future release. Other themes and Canvas extensions may affect the result. Short or backward links and loops keep native routing. Recognized custom shapes and routes are left to their own renderer. Monochrome desaturates card contents, including images. Switch back to the standard view when color matters. Disabling the plugin removes its visual layers.

To report a problem, [open an issue](https://github.com/strannii-ya/noir-board/issues) with your Obsidian version, OS, theme and steps to reproduce it on a small example. Please keep private notes out of bug reports.

## Build and test

Use Node.js 22 or newer. No packages need to be installed.

```sh
node scripts/build.mjs
node --test tests/*.test.cjs
```

The build checks the manifest, joins the JavaScript files in `src/` in dependency order, checks the syntax and writes a readable `main.js`. For a release, the tag must match the manifest version exactly. Attach the three installation files listed above.

Developed with AI assistance. All effects run locally without an AI service.

## License

[MIT](./LICENSE) © 2026 strannii-ya.
