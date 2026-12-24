"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

// Exercise the shipped code without opening a vault or exposing Node APIs to it.
const sandbox = {
  module: { exports: {} },
  require(name) {
    assert.equal(name, "obsidian");
    return {
      Plugin: class {},
      PluginSettingTab: class {
        update() {}
      },
      Setting: class {},
      Notice: class {},
      getLanguage: () => "en",
      setIcon() {},
    };
  },
};
const source = readFileSync(join(__dirname, "..", "main.js"), "utf8");
const {
  Scene,
  hashCode,
  point,
  paintBoard,
  drawSmoke,
  readSettings,
  NoirSettings,
  strings,
} = vm.runInNewContext(
  source +
    "\n;({ Scene, hashCode, point, paintBoard, drawSmoke, readSettings, NoirSettings, strings })",
  sandbox,
  { filename: "main.js" },
);

const themes = ["amber", "midnight", "monochrome"];

test("settings accept only known themes and boolean lamp values", () => {
  for (const theme of themes) {
    for (const lamp of [true, false]) {
      const settings = readSettings({ theme, lamp });
      assert.equal(settings.theme, theme);
      assert.equal(settings.lamp, lamp);
    }
  }
  for (const value of [
    undefined,
    null,
    0,
    "false",
    "__proto__",
    ["midnight"],
  ]) {
    const settings = readSettings({ theme: value, lamp: value });
    assert.equal(settings.theme, "amber");
    assert.equal(settings.lamp, true);
  }
});

test("pre-theme preferences retain light, paper and per-canvas overrides", () => {
  const path = "Cases/Порт.canvas";
  const board = Object.freeze({ seed: 19, enabled: true });
  const legacy = Object.freeze({
    all: false,
    lamp: false,
    tilt: false,
    dust: false,
    brightness: 70,
    boards: Object.freeze({ [path]: board }),
  });
  const settings = readSettings(legacy);
  assert.equal(settings.theme, "amber");
  for (const key of ["all", "lamp", "tilt", "dust", "brightness"]) {
    assert.equal(settings[key], legacy[key]);
  }
  assert.deepEqual({ ...settings.boards[path] }, board);
  assert.notEqual(settings.boards[path], board);
});

test("the settings panel can switch palettes without resetting the lamp", async () => {
  const updates = [];
  const plugin = {
    settings: readSettings({ lamp: false }),
    strings: strings.en,
    async update() {
      updates.push([this.settings.theme, this.settings.lamp]);
    },
  };
  const panel = new NoirSettings({}, plugin);
  const controls = panel.getSettingDefinitions().map((entry) => entry.control);
  const theme = controls.find((control) => control?.key === "theme");
  const lamp = controls.find((control) => control?.key === "lamp");
  const brightness = controls.find((control) => control?.key === "brightness");
  assert.equal(theme.type, "dropdown");
  assert.deepEqual(Object.keys(theme.options), themes);
  assert.deepEqual(Object.keys(strings.ru.themes), themes);
  assert.equal(theme.defaultValue, "amber");
  assert.equal(lamp.type, "toggle");
  await panel.setControlValue("theme", "midnight");
  assert.equal(brightness.disabled(), true);
  await panel.setControlValue("theme", "invalid");
  await panel.setControlValue("lamp", "false");
  await panel.setControlValue("lamp", true);
  assert.equal(brightness.disabled(), false);
  await panel.setControlValue("theme", "monochrome");
  assert.deepEqual(updates, [
    ["midnight", false],
    ["midnight", true],
    ["monochrome", true],
  ]);
});

test("the cycle command wraps around and leaves the lamp and seed intact", async () => {
  const commands = new Map();
  const path = "Cases/Дело.canvas";
  const view = { file: { path }, getViewType: () => "canvas" };
  const plugin = Object.assign(new sandbox.module.exports(), {
    app: {
      workspace: {
        on() {},
        onLayoutReady() {},
        getActiveViewOfType: () => view,
      },
      vault: { on() {} },
    },
    loadData: async () => ({ lamp: false, boards: { [path]: { seed: 3 } } }),
    registerEvent() {},
    addSettingTab() {},
    addCommand(command) {
      commands.set(command.id, command.checkCallback);
    },
    update() {},
  });
  await plugin.onload();
  const cycle = commands.get("cycle");
  assert.equal(cycle(true), true);
  assert.equal(plugin.settings.theme, "amber");
  for (const theme of ["midnight", "monochrome", "amber"]) {
    assert.equal(cycle(false), true);
    assert.equal(plugin.settings.theme, theme);
    assert.equal(plugin.settings.lamp, false);
    assert.equal(plugin.settings.boards[path].seed, 3);
  }
  plugin.settings.boards[path].enabled = false;
  assert.equal(cycle(false), false);
  assert.equal(plugin.settings.theme, "amber");
});

test("card styles stay reproducible across reloads and use the shuffle seed", () => {
  // Changing this mapping would also restyle previously saved boards.
  const key = "fedcba9876543210";
  assert.equal(hashCode(key + "|0"), 1328625408);
  assert.equal(hashCode(key + "|1"), 4290361600);
  assert.equal(hashCode("дело|0"), 883230712);
  assert.equal(hashCode(key + "|0"), 1328625408);
});

test("thread anchors use each side's midpoint and outward normal", () => {
  const node = Object.freeze({ x: -120, y: -42, width: 201, height: 85 });
  const expected = {
    left: [-120, 0.5, -1, 0],
    right: [81, 0.5, 1, 0],
    top: [-19.5, -42, 0, -1],
    bottom: [-19.5, 43, 0, 1],
  };
  for (const [side, anchor] of Object.entries(expected)) {
    assert.deepEqual([...point({ node, side })], anchor);
  }
});

test("missing and invalid connections never produce broken SVG coordinates", () => {
  const node = { x: 0, y: 0, width: 100, height: 80 };
  for (const end of [
    undefined,
    {},
    { side: "top" },
    { node, side: "center" },
    { node: { ...node, x: NaN }, side: "left" },
    { node: { ...node, height: Infinity }, side: "bottom" },
  ])
    assert.equal(point(end), null);
});

function render(width, height, strength = 1, theme) {
  let pixels;
  const context = {
    createImageData(w, h) {
      // A real Canvas rejects zero dimensions, even during a split-pane resize.
      assert.ok(Number.isInteger(w) && w > 0 && w <= 1000);
      assert.ok(Number.isInteger(h) && h > 0 && h <= 620);
      assert.equal(w, canvas.width);
      assert.equal(h, canvas.height);
      return { data: new Uint8ClampedArray(4 * w * h) };
    },
    putImageData(image, x, y) {
      assert.equal(x, 0);
      assert.equal(y, 0);
      pixels = image.data;
    },
    save() {},
    restore() {},
    translate() {},
    scale() {},
    transform() {},
    fillRect() {},
  };
  const canvas = {
    getContext(type) {
      assert.equal(type, "2d");
      return context;
    },
  };
  paintBoard(canvas, width, height, 20, strength, width / 2, theme);
  assert.ok(pixels?.length > 0);
  for (let i = 3; i < pixels.length; i += 4) assert.equal(pixels[i], 255);
  return pixels;
}

test("each palette visibly changes the cork and amber remains the default", () => {
  const [amber, midnight, monochrome] = themes.map((theme) =>
    render(144, 120, 1, theme),
  );
  assert.deepEqual(render(144, 120), amber);
  assert.notDeepEqual(amber, midnight);
  assert.notDeepEqual(amber, monochrome);
  assert.notDeepEqual(midnight, monochrome);
  for (let i = 0; i < monochrome.length; i += 4) {
    assert.equal(monochrome[i], monochrome[i + 1]);
    assert.equal(monochrome[i], monochrome[i + 2]);
  }
});

test("cork remains drawable in a one-pixel split pane on either axis", () => {
  for (const [w, h] of [
    [1, 1],
    [1, 2160],
    [3840, 1],
    [2, 4096],
    [8192, 2],
  ]) {
    render(w, h);
  }
});

test("the cork texture is stable and switching on the lamp adds light", () => {
  const dim = render(320, 260, 0);
  const lit = render(320, 260, 1);
  assert.deepEqual(render(320, 260, 1), lit);
  const sum = (bytes) => bytes.reduce((total, byte) => total + byte, 0);
  assert.ok(sum(lit) > sum(dim));
});

test("moving cards coalesce into one frame and a resize triggers a full redraw", () => {
  const frames = [],
    calls = [];
  const scene = Object.assign(Object.create(Scene.prototype), {
    doc: { hidden: false },
    win: { requestAnimationFrame: (callback) => frames.push(callback) },
    draw() {
      calls.push("draw");
    },
    sync() {
      calls.push("sync");
      this.full = false;
    },
    updateMoves() {
      calls.push("move");
    },
  });
  scene.schedule(false, true);
  scene.schedule(false, true);
  assert.equal(frames.length, 1);
  frames.shift()();
  assert.deepEqual(calls, ["move"]);
  scene.schedule(false, true);
  scene.schedule(true);
  assert.equal(frames.length, 1);
  frames.shift()();
  assert.deepEqual(calls, ["move", "draw", "sync"]);
  scene.schedule(false, true);
  scene.closed = true;
  frames.shift()();
  assert.deepEqual(calls, ["move", "draw", "sync"]);
});

test("pixel smoke uses two distinct sprites with clear sides and a fading tip", () => {
  function draw(variant) {
    let pixels;
    const context = {
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (image) => {
        pixels = image.data;
      },
    };
    const canvas = { getContext: () => context };
    drawSmoke(canvas, variant);
    const { width: w, height: h } = canvas;
    assert.equal(w, 65);
    assert.equal(h, 130);
    const alpha = (x, y) => pixels[(y * w + x) * 4 + 3];
    for (let i = 0; i < w; i++) assert.equal(alpha(i, 0), 0);
    for (let j = 0; j < h; j++) {
      assert.equal(alpha(0, j), 0);
      assert.equal(alpha(w - 1, j), 0);
    }
    assert.ok(alpha(32, h - 1) > 100);
    const baseWidth = Array.from({ length: w }, (_, x) =>
      alpha(x, h - 1),
    ).filter((a) => a > 30).length;
    assert.ok(baseWidth >= 16);
    return pixels;
  }
  assert.notDeepEqual(draw(0), draw(1));
  assert.equal(readSettings({ smoke: false }).smoke, false);
  assert.equal(readSettings({ smoke: "off" }).smoke, true);
});
