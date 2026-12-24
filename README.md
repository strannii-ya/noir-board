# Noir Board

Turn an Obsidian Canvas into a pixel art detective board. Your cards stay where you put them. Notes look like newspaper clippings, folded paper or sticky notes, images get photo borders, and pins and threads follow the cards as you move them.

![Case 17 in Amber, with a brass lamp above a corkboard and red threads linking the clues](./docs/case-17.jpg)

*Preview of the included fictional Case 17 board, rendered with the plugin's drawing code. The exact layout depends on your viewport, fonts and Obsidian theme.*

## First case

Enable the **Canvas** core plugin and **Noir Board**, then open a canvas.

### Phones and tablets

Tap the **ceiling lamp** in the upper left to open the board menu. Pick **Amber**, **Midnight** or **Monochrome** to pin that palette to this canvas. **Use vault default** lets the canvas follow your global theme again.

The same menu lets you turn the light on or off across the vault, shuffle the papers on this board or **Return to standard Canvas**. Tap the ceiling lamp again to bring the board back. Selecting a card fades the hanging lamp so you can read underneath it. Pan, pinch and edit with the usual Canvas gestures.

### Desktop

1. Select the **ceiling lamp** in the Canvas controls to switch this board between Noir Board and the standard view.
2. Select the **light bulb** to turn the light off or back on across the vault. The fixture stays in place. The paper and photos dim with the room. Select a card for full brightness. Your brightness setting is remembered.
3. Select the **palette** to choose a theme just for the current canvas. Pick **Amber** on one canvas and **Monochrome** on another. Both choices survive a restart and follow renames made in Obsidian.
4. Drag a card to move its threads. Select a card to straighten it or double-click to edit as usual.

Photos keep their original proportions. If a photo and its frame have different shapes, the photo paper shows around the image. Paper clips sit on the right margin.

### Sample board

To try the sample, copy the whole [Noir Board - Case 17](./demo/Noir%20Board%20-%20Case%2017) folder into the root of your vault, keeping its name. Open **Case 17.canvas** and zoom to fit. The two illustrations are local files in that folder.

## Make it yours

Open **Settings → Noir Board**. The controls are available in English and Russian.

- **Default board theme** applies wherever the palette is set to **Use vault default**. An explicit theme stays fixed even if it matches the current default. Amber uses warm light and faded paper. Midnight has blue glass and cool ink. Monochrome leaves red pins and thread against silver paper.
- **Lamp light** and **Lamp brightness** adjust lighting across this vault. Paper tilt, dust and smoke also apply to all styled canvases.
- **Lamp flicker** briefly dims the bulb and its pool of light twice. The rhythm varies each time, with 6½ to 7½ minutes between episodes while the board is visible. Turn it off for steady light. It works independently of smoke and respects your system’s reduced motion setting.
- **Passing headlights** sends a sweep of light across the board every 5–7 minutes of visible time. The plugin chooses between light through blinds and a wider reflection through clear glass. Both work with the lamp off. Reduced motion disables the effect.
- **Pixel smoke** adds a soft plume shortly after opening a board and roughly every 2 minutes and 20 seconds after that. **Dust motes** drift independently. With reduced motion enabled in your system, the smoke disappears and dust stays still.
- **Tilt the paper** controls rotation. Card styles stay consistent between sessions. Changing the theme leaves the paper mix intact.
- **Style all canvases** sets the default for this vault. Turn it off to opt in on individual boards. **Reset individual themes** returns all canvases to the vault default while preserving each board's paper mix and on/off choice. **Reset** under **All per-canvas settings** also clears shuffles and on/off overrides.

| Midnight | Monochrome |
| --- | --- |
| ![Night-blue board with pale cyan light](./docs/midnight.jpg) | ![Silver board with red pins and threads](./docs/monochrome.jpg) |

With a canvas active, open the command palette and search for **Noir Board**. You can toggle the detective board for this canvas, shuffle its paper styles, choose or cycle the theme for this canvas, or toggle the lamp. Only the appearance toggle is available when styling is off.

## Installation

Requires **Obsidian 1.15.1 or later**. On a phone or tablet, the easiest way to install is to search for **Noir Board** in **Settings → Community plugins → Browse**. Choose **Install**, then **Enable**. For an existing installation, check for updates to community plugins.

For manual installation where you have access to the vault's configuration folder, follow these steps.

1. Download `main.js`, `styles.css` and `manifest.json` from the [latest release](https://github.com/strannii-ya/noir-board/releases/latest).
2. In your vault's configuration folder, create `plugins/noir-board/` and put those three files directly inside. The default path is `.obsidian/plugins/noir-board/`.
3. Restart Obsidian and enable **Noir Board** under **Settings → Community plugins**.

For a manual update, disable the plugin, replace the same three files and enable it again. Leave `data.json` in place to keep your settings.

## Privacy and compatibility

Noir Board is free and works offline. It has no telemetry, ads, account requirement, network calls or external files to install. It draws its own textures and sprites locally. The plugin does not change note text, attachments or Canvas files. Normal edits you make in Canvas are still saved by Obsidian.

The only plugin data saved is your preferences, including relative paths of canvases with overrides and shuffle seeds, in the plugin's `data.json`. Treat that file as private if you share a vault.

Mobile support starts with **1.3.0**. We tested the mobile layout and touch interactions in Chromium and WebKit using simulated phone and tablet screens with a Canvas test fixture. We haven't tested on physical devices yet. On mobile, Noir Board uses fewer dust particles and waits for the viewport to settle after a rotation or keyboard resize.

Canvas rendering relies on internal Obsidian elements that may change in a future release. Other themes and Canvas extensions may affect the result. Short or backward links and loops keep native routing. On devices without CSS support for SVG path geometry, threads follow the original Canvas curves to keep the touch targets aligned. Recognized custom shapes and routes are left to their own renderer. Monochrome desaturates card contents, including images. Switch back to the standard view when color matters. Disabling the plugin removes its visual layers.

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
