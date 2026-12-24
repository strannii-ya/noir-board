"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

// Exercise the shipped code without opening a vault or exposing Node APIs to it.
const platform = { isMobile: false, isMobileApp: false };
const sandbox = {
  module: { exports: {} },
  require(name) {
    assert.equal(name, "obsidian");
    return {
      Platform: platform,
      Menu: class {
        entries = [];
        addItem(configure) {
          const entry = {
            setTitle(title) {
              this.title = title;
              return this;
            },
            setIcon(name) {
              this.icon = name;
              return this;
            },
            setChecked(value) {
              this.checked = value;
              return this;
            },
            onClick(callback) {
              this.select = callback;
              return this;
            },
          };
          configure(entry);
          this.entries.push(entry);
          return this;
        }
        onHide(fn) {
          this.hidden = fn;
        }
        hide() {
          this.hidden();
        }
        addSeparator() {
          return this;
        }
        showAtPosition(position, doc) {
          this.doc = doc;
        }
      },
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
  PassingHeadlights,
  HeadlightProjection,
  isMobileView,
  hashCode,
  point,
  paintBoard,
  drawSmoke,
  readSettings,
  NoirSettings,
  strings,
} = vm.runInNewContext(
  source +
    "\n;({ Scene, PassingHeadlights, HeadlightProjection, isMobileView, hashCode, point, paintBoard, drawSmoke, readSettings, NoirSettings, strings })",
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

test("board themes are validated independently of the global theme", () => {
  const path = "Cases/Порт.canvas";
  for (const theme of themes) {
    const saved = readSettings({
      theme: "unknown",
      boards: { [path]: { theme } },
    });
    assert.equal(saved.theme, "amber");
    assert.equal(saved.boards[path].theme, theme);
  }
  for (const theme of [null, 0, "unknown", "__proto__", ["amber"]]) {
    const saved = readSettings({
      theme: "midnight",
      boards: {
        [path]: { theme, seed: 8, enabled: false },
        "Empty.canvas": { theme },
        "Note.md": { theme: "amber" },
      },
    });
    assert.equal(saved.theme, "midnight");
    assert.deepEqual(Object.keys(saved.boards), [path]);
    assert.deepEqual({ ...saved.boards[path] }, { seed: 8, enabled: false });
  }
});

async function loadBoardPlugin(saved, path) {
  const commands = new Map();
  const events = new Map();
  const view = { file: { path }, getViewType: () => "canvas" };
  let stored;
  const plugin = Object.assign(new sandbox.module.exports(), {
    app: {
      workspace: {
        on() {},
        onLayoutReady() {},
        getActiveViewOfType: () => view,
        getLeavesOfType: () => [],
      },
      vault: {
        on(event, handler) {
          events.set(event, handler);
        },
      },
    },
    loadData: async () => saved,
    async saveData(data) {
      stored = JSON.parse(JSON.stringify(data));
    },
    queue() {},
    registerEvent() {},
    addSettingTab() {},
    addCommand(command) {
      commands.set(command.id, command.checkCallback);
    },
  });
  await plugin.onload();
  async function persisted() {
    await plugin.pending;
    return stored;
  }
  return { plugin, commands, events, view, persisted };
}

test("cycling changes only the active board and preserves lamp and seed", async () => {
  const path = "Cases/Дело.canvas";
  const other = "Archive/Дело.canvas";
  const { plugin, commands, view } = await loadBoardPlugin(
    { lamp: false, boards: { [path]: { seed: 3 } } },
    path,
  );
  const cycle = commands.get("cycle");
  assert.equal(cycle(true), true);
  assert.equal(plugin.settings.boards[path].theme, undefined);
  for (const theme of ["midnight", "monochrome", "amber"]) {
    assert.equal(cycle(false), true);
    assert.equal(plugin.themeFor(path), theme);
    assert.equal(plugin.themeFor(other), "amber");
    assert.equal(plugin.settings.theme, "amber");
    assert.equal(plugin.settings.lamp, false);
    assert.equal(plugin.settings.boards[path].seed, 3);
  }
  view.file.path = other;
  assert.equal(cycle(false), true);
  assert.equal(plugin.themeFor(other), "midnight");
  assert.equal(plugin.themeFor(path), "amber");
  plugin.settings.boards[other].enabled = false;
  assert.equal(cycle(false), false);
  assert.equal(plugin.themeFor(other), "midnight");
});

test("an explicit default survives a global change and a reload until reset", async () => {
  const path = "Pier.canvas";
  const other = "City.canvas";
  const record = { enabled: false, seed: 27 };
  const { plugin, persisted } = await loadBoardPlugin(
    { boards: { [path]: record } },
    path,
  );
  await plugin.setBoardTheme(path, "amber");
  assert.equal((await persisted()).boards[path].theme, "amber");
  const panel = new NoirSettings(plugin.app, plugin);
  await panel.setControlValue("theme", "midnight");
  assert.equal(plugin.themeFor(path), "amber");
  assert.equal(plugin.themeFor(other), "midnight");
  const reloaded = await loadBoardPlugin(await persisted(), path);
  assert.equal(reloaded.plugin.themeFor(path), "amber");
  await reloaded.plugin.setBoardTheme(path, null);
  assert.equal(reloaded.plugin.themeFor(path), "midnight");
  assert.deepEqual((await reloaded.persisted()).boards[path], record);
  await reloaded.plugin.setBoardTheme(other, "monochrome");
  await reloaded.plugin.setBoardTheme(other, null);
  assert.equal((await reloaded.persisted()).boards[other], undefined);
});

test("bulk theme reset preserves other settings and does nothing on a second pass", async (t) => {
  const { plugin, persisted } = await loadBoardPlugin(
    {
      theme: "midnight",
      all: false,
      lamp: false,
      brightness: 43,
      smoke: false,
      dust: false,
      tilt: false,
      boards: {
        "Pier.canvas": { theme: "amber", enabled: true, seed: 32 },
        "City.canvas": { theme: "monochrome" },
        "Archive.canvas": { theme: "midnight", enabled: false },
        "Notes.canvas": { seed: 7 },
      },
    },
    "Pier.canvas",
  );
  const expected = JSON.parse(JSON.stringify(plugin.settings));
  expected.boards = {
    "Pier.canvas": { enabled: true, seed: 32 },
    "Archive.canvas": { enabled: false },
    "Notes.canvas": { seed: 7 },
  };
  const update = t.mock.method(plugin, "update");
  await plugin.resetBoardThemes();
  assert.equal(update.mock.callCount(), 1);
  assert.deepEqual(await persisted(), expected);
  assert.equal(plugin.themeFor("Pier.canvas"), "midnight");
  assert.equal(plugin.themeFor("City.canvas"), "midnight");
  assert.equal(plugin.settings.boards["City.canvas"], undefined);

  await plugin.resetBoardThemes();
  assert.equal(update.mock.callCount(), 1);
  assert.deepEqual(JSON.parse(JSON.stringify(plugin.settings)), expected);
  assert.deepEqual(await persisted(), expected);
});

test("file and folder changes move or remove only the relevant board preferences", async () => {
  const path = "Cases/Порт.canvas";
  const sibling = "Cases-2/Порт.canvas";
  const moved = "Cases/Пирс.canvas";
  const archived = "Archive/Пирс.canvas";
  const record = { seed: 4, enabled: false, theme: "monochrome" };
  const untouched = { theme: "midnight" };
  const { plugin, events, persisted } = await loadBoardPlugin(
    { boards: { [path]: record, [sibling]: untouched } },
    path,
  );
  events.get("rename")({ path: moved }, path);
  assert.equal(plugin.themeFor(path), "amber");
  assert.deepEqual((await persisted()).boards[moved], record);
  events.get("rename")({ path: "Archive" }, "Cases");
  assert.deepEqual((await persisted()).boards, {
    [archived]: record,
    [sibling]: untouched,
  });
  events.get("delete")({ path: "Archive" });
  assert.equal(plugin.themeFor(archived), "amber");
  assert.deepEqual((await persisted()).boards, { [sibling]: untouched });
  events.get("delete")({ path: sibling });
  assert.deepEqual((await persisted()).boards, {});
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

test("a zoom restores newly visible cards before paint, once per batch", () => {
  const calls = [];
  const scene = Object.assign(Object.create(Scene.prototype), {
    doc: { hidden: false },
    surface: { matches: () => false },
    moves: new Set(),
    sync() {
      calls.push("sync");
      this.full = false;
    },
    schedule() {
      calls.push("frame");
    },
  });
  const add = (matches) => ({
    type: "childList",
    target: scene.surface,
    addedNodes: [{ matches: () => matches }],
  });
  const zoom = {
    type: "attributes",
    attributeName: "style",
    target: scene.surface,
  };
  scene.changed([zoom, zoom]);
  assert.deepEqual(calls, []);
  scene.full = true;
  scene.changed([zoom, add(false), add(true), add(true)]);
  assert.deepEqual(calls, ["sync"]);
  scene.changed([add(false)]);
  scene.doc.hidden = true;
  scene.changed([add(true)]);
  scene.closed = true;
  scene.doc.hidden = false;
  scene.changed([add(true)]);
  assert.deepEqual(calls, ["sync", "frame", "frame"]);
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

test("the palette pins a theme, follows the default and ignores stale menu clicks", async () => {
  const path = "Evidence.canvas";
  const { plugin, view, commands } = await loadBoardPlugin(
    { theme: "midnight" },
    path,
  );
  const doc = {};
  const attrs = new Map();
  const item = {
    scene: {},
    palette: {
      ownerDocument: doc,
      setAttribute: (name, value) => attrs.set(name, value),
      getBoundingClientRect: () => ({ left: 500, top: 24, width: 28 }),
    },
  };
  plugin.views.set(view, item);
  plugin.refresh = () => {};
  const open = commands.get("chooseTheme");
  assert.equal(open(false), true);
  assert.equal(attrs.get("aria-expanded"), "true");
  assert.equal(item.menu.doc, doc);
  assert.deepEqual(
    item.menu.entries.map((e) => e.title),
    ["Use vault default (Midnight)", "Amber", "Midnight", "Monochrome"],
  );
  assert.deepEqual(
    item.menu.entries.map((e) => e.checked),
    [true, false, false, false],
  );
  item.menu.entries[3].select();
  item.menu.hide();
  assert.equal(attrs.get("aria-expanded"), "false");
  assert.equal(plugin.themeFor(path), "monochrome");
  open(false);
  assert.ok(item.menu.entries[3].checked);
  item.menu.entries[0].select();
  assert.equal(plugin.themeFor(path), "midnight");
  open(false);
  view.file.path = "Another.canvas";
  item.menu.entries[1].select();
  assert.equal(plugin.themeFor(path), "midnight");
  assert.equal(plugin.themeFor(view.file.path), "midnight");
  await plugin.pending;
});

test("the release is installable on mobile and needs only the host API", () => {
  const manifest = JSON.parse(
    readFileSync(join(__dirname, "..", "manifest.json"), "utf8"),
  );
  assert.equal(manifest.isDesktopOnly, false);
  assert.doesNotMatch(source, /\b(?:process|Buffer|__dirname|__filename)\b/);
  assert.deepEqual(
    [...source.matchAll(/\brequire\(["']([^"']+)["']\)/g)].map((m) => m[1]),
    ["obsidian"],
  );
});

test("mobile controls follow the host UI, including emulation", () => {
  const doc = {
    body: { classList: { contains: (key) => key === "is-mobile" } },
  };
  assert.equal(isMobileView(doc), true);
  assert.equal(isMobileView({}), false);
  try {
    platform.isMobile = true;
    assert.equal(isMobileView({}), true);
    const panel = new NoirSettings(
      {},
      { strings: strings.ru, settings: readSettings({}) },
    );
    assert.equal(
      panel.getSettingDefinitions().find((d) => d.control?.key === "theme")
        .desc,
      strings.ru.touchThemeHint,
    );
    platform.isMobile = false;
    platform.isMobileApp = true;
    assert.equal(isMobileView({}), true);
  } finally {
    platform.isMobile = platform.isMobileApp = false;
  }
  assert.equal(isMobileView({}), false);
});

test("the mobile lamp menu keeps board choices separate from global light", async () => {
  const path = "Phone.canvas";
  const { plugin, view, persisted } = await loadBoardPlugin(
    { boards: { "Other.canvas": { theme: "amber" } }, theme: "midnight" },
    path,
  );
  const item = {
    scene: {},
    palette: {
      setAttribute() {},
      ownerDocument: {},
      getBoundingClientRect: () => ({ left: 12, top: 8, width: 46 }),
    },
  };
  plugin.views.set(view, item);
  plugin.refresh = () => {};
  const choose = (title) => {
    plugin.chooseTheme(view, true);
    const menu = item.menu;
    const entry = menu.entries.find((e) => e.title === title);
    assert.ok(entry, title);
    menu.hide();
    entry.select();
  };
  choose("Monochrome");
  choose("Shuffle paper styles");
  choose("Turn off the light on all boards");
  let saved = await persisted();
  assert.equal(saved.lamp, false);
  assert.equal(saved.theme, "midnight");
  assert.deepEqual(saved.boards[path], { theme: "monochrome", seed: 1 });
  assert.deepEqual(saved.boards["Other.canvas"], { theme: "amber" });
  choose("Use vault default (Midnight)");
  choose("Return to standard Canvas");
  saved = await persisted();
  assert.deepEqual(saved.boards[path], { seed: 1, enabled: false });
  assert.equal(plugin.themeFor(path), "midnight");
});

test("mobile keyboard resizes produce one redraw once the screen settles", () => {
  const jobs = new Map(),
    redraw = [];
  let id = 0;
  const scene = Object.assign(Object.create(Scene.prototype), {
    mobile: true,
    lastSize: "390x840",
    resizeTimer: null,
    win: {
      setTimeout(fn) {
        jobs.set(++id, fn);
        return id;
      },
      clearTimeout(key) {
        jobs.delete(key);
      },
    },
    wrap: { clientWidth: 390, clientHeight: 840 },
    schedule(draw) {
      redraw.push(draw);
    },
  });
  for (const height of [770, 603, 472, 420]) {
    scene.wrap.clientHeight = height;
    scene.onResize();
  }
  assert.equal(jobs.size, 1);
  assert.equal(redraw.length, 0);
  [...jobs.values()][0]();
  assert.deepEqual(redraw, [true]);
  assert.equal(scene.resizeTimer, null);
  jobs.clear();
  scene.wrap.clientHeight = 510;
  scene.onResize();
  scene.wrap.clientHeight = 840;
  scene.onResize();
  assert.equal(jobs.size, 0);
});

test("hidden mobile views defer all pending work until the next visible frame", () => {
  const calls = [];
  const scene = Object.assign(Object.create(Scene.prototype), {
    mobile: true,
    doc: { hidden: true },
    win: { requestAnimationFrame: (fn) => calls.push(fn) },
    draw() {
      calls.push("draw");
    },
    sync() {
      calls.push("sync");
    },
  });
  scene.schedule(true);
  scene.schedule();
  assert.equal(calls.length, 0);
  scene.doc.hidden = false;
  scene.schedule(false, true);
  assert.equal(calls.length, 1);
  calls.shift()();
  assert.deepEqual(calls, ["draw", "sync"]);
});

test("flicker is a separate, persistent opt-out in both languages", async () => {
  for (const language of [strings.ru, strings.en]) {
    const plugin = {
      settings: readSettings({ smoke: false }),
      strings: language,
      async update() {
        this.settings = readSettings(this.settings);
      },
    };
    const panel = new NoirSettings({}, plugin);
    const option = panel
      .getSettingDefinitions()
      .find((item) => item.control?.key === "flicker");
    assert.ok(option.name && option.desc);
    assert.equal(option.control.type, "toggle");
    assert.equal(option.control.defaultValue, true);
    assert.equal(plugin.settings.flicker, true);
    await panel.setControlValue("flicker", false);
    await panel.setControlValue("flicker", "true");
    assert.equal(plugin.settings.flicker, false);
    assert.equal(plugin.settings.lamp, true);
    assert.equal(plugin.settings.smoke, false);
  }
});

function mockLightRandom(t, random = () => 0.5) {
  t.mock.method(vm.runInNewContext("Math", sandbox), "random", random);
}

function lightFixture() {
  let now = 0,
    id = 0;
  const timers = new Map();
  const layer = () => ({
    animate(frames, duration) {
      return {
        frames,
        duration,
        cancel() {
          this.cancelled = true;
        },
      };
    },
  });
  const scene = Object.assign(Object.create(Scene.prototype), {
    settings: readSettings({ smoke: false, brightness: 67 }),
    flickerAnimations: [],
    flickerTimer: null,
    flickerRemaining: null,
    doc: { hidden: false },
    motion: { matches: false },
    wrap: {
      clientWidth: 320,
      clientHeight: 250,
      classList: { contains: () => false },
    },
    unlit: layer(),
    shadow: layer(),
    ambient: layer(),
    dust: layer(),
    win: {
      performance: { now: () => now },
      setTimeout(run, delay) {
        timers.set(++id, { run, at: now + delay });
        return id;
      },
      clearTimeout(key) {
        timers.delete(key);
      },
    },
  });
  scene.updateFlicker();
  return {
    scene,
    timers,
    advance(ms) {
      const end = now + ms;
      for (const [key, job] of timers) {
        if (job.at > end) break;
        now = job.at;
        timers.delete(key);
        job.run();
      }
      now = end;
    },
  };
}

test("the midpoint is three smoke intervals, independent of smoke and theme", (t) => {
  mockLightRandom(t);
  const { scene, timers, advance } = lightFixture();
  advance(140000);
  scene.settings.theme = "monochrome";
  scene.updateFlicker();
  assert.equal(timers.size, 1);
  advance(279999);
  assert.equal(scene.flickerAnimations.length, 0);
  advance(1);
  const [bulb, shadow, halo, dust] = scene.flickerAnimations;
  assert.equal(bulb.duration, 540);
  assert.deepEqual(bulb.frames, shadow.frames);
  let dark = false,
    dips = 0;
  for (const [i, frame] of bulb.frames.entries()) {
    if (!dark && frame.opacity > 0.9) dips++;
    dark = frame.opacity > 0.9;
    assert.equal(halo.frames[i].opacity + frame.opacity, 1);
    assert.ok(dust.frames[i].opacity >= 0.24 && dust.frames[i].opacity <= 1);
  }
  assert.equal(dips, 2);
  assert.equal(bulb.frames[0].opacity, 0);
  assert.equal(bulb.frames.at(-1).opacity, 0);
  assert.equal(scene.settings.brightness, 67);
  assert.equal(scene.settings.lamp, true);
  bulb.onfinish();
  advance(419999);
  assert.equal(scene.flickerAnimations.length, 0);
  advance(1);
  assert.equal(scene.flickerAnimations.length, 4);
  assert.equal(timers.size, 1);
});

test("successive flickers vary both the delay and the two dips within bounds", (t) => {
  let draw = 0;
  mockLightRandom(t, () => draw);
  const { scene, advance } = lightFixture();
  function checkPulse(delay, times) {
    advance(delay - 1);
    assert.equal(scene.flickerAnimations.length, 0);
    advance(1);
    assert.equal(scene.flickerAnimations.length, 4);
    for (const { frames, duration } of scene.flickerAnimations) {
      assert.equal(duration, times.at(-1));
      assert.deepEqual(
        Array.from(frames, ({ offset }) => Math.round(offset * duration)),
        times,
      );
    }
    scene.flickerAnimations[0].onfinish();
  }
  draw = 1 - Number.EPSILON;
  checkPulse(390000, [0, 18, 98, 122, 226, 242, 414, 450, 510, 619]);
  draw = 0;
  checkPulse(450000, [0, 18, 70, 94, 158, 174, 294, 330, 390, 461]);
});

test("hidden views pause the clock and never replay missed flickers", (t) => {
  mockLightRandom(t);
  const { scene, timers, advance } = lightFixture();
  advance(410000);
  scene.doc.hidden = true;
  scene.updateFlicker();
  assert.equal(timers.size, 0);
  advance(970000);
  scene.doc.hidden = false;
  scene.wrap.clientWidth = 0;
  scene.updateFlicker();
  assert.equal(timers.size, 0);
  scene.wrap.clientWidth = 320;
  scene.updateFlicker();
  advance(9999);
  assert.equal(scene.flickerAnimations.length, 0);
  advance(1);
  assert.equal(scene.flickerAnimations.length, 4);
});

test("a light switch, opt-out, reduced motion, hiding or teardown cancels the entire pulse", (t) => {
  mockLightRandom(t);
  for (const stop of [
    (scene) => (scene.settings.lamp = false),
    (scene) => (scene.settings.flicker = false),
    (scene) => (scene.motion.matches = true),
    (scene) => (scene.doc.hidden = true),
    (scene) => (scene.closed = true),
  ]) {
    const { scene, timers, advance } = lightFixture();
    advance(420000);
    const running = scene.flickerAnimations;
    assert.equal(running.length, 4);
    stop(scene);
    scene.updateFlicker();
    assert.ok(running.every((animation) => animation.cancelled));
    scene.flicker();
    assert.equal(scene.flickerAnimations.length, 0);
    assert.equal(timers.size, 0);
  }
});

test("one localized headlights toggle persists without touching lamp or board overrides", async () => {
  const path = "Harbour.canvas";
  const boards = { [path]: { theme: "monochrome", seed: 11 } };
  for (const language of [strings.ru, strings.en]) {
    const { plugin, persisted } = await loadBoardPlugin(
      { boards, lamp: false },
      path,
    );
    plugin.strings = language;
    const panel = new NoirSettings(plugin.app, plugin);
    const controls = panel
      .getSettingDefinitions()
      .filter((o) => o.control?.key === "headlights");
    assert.equal(controls.length, 1);
    const [option] = controls;
    assert.ok(option.name && option.desc);
    assert.equal(option.control.type, "toggle");
    assert.equal(option.control.defaultValue, true);
    assert.equal(plugin.settings.headlights, true);
    await panel.setControlValue("headlights", false);
    await panel.setControlValue("headlights", "true");
    const saved = await persisted();
    assert.equal(readSettings(saved).headlights, false);
    assert.equal(saved.lamp, false);
    assert.equal(saved.flicker, true);
    assert.deepEqual(saved.boards, boards);
  }
  assert.equal(readSettings({ headlights: "false" }).headlights, true);
});

function carFixture() {
  const fixture = lightFixture();
  const { scene } = fixture;
  scene.settings.lamp = false;
  scene.updateFlicker();
  const cars = new PassingHeadlights(scene);
  cars.update();
  return { ...fixture, cars };
}

test("headlights vary between 5 and 7 minutes and never repeat one mode three times", (t) => {
  let roll = 0;
  mockLightRandom(t, () => roll);
  const { cars, timers, advance } = carFixture();
  const passes = [];
  cars.play = () => passes.push(cars.chooseBlinds());
  cars.update();
  assert.equal(timers.size, 1);
  advance(299999);
  assert.deepEqual(passes, []);
  roll = 1 - Number.EPSILON;
  advance(1);
  assert.deepEqual(passes, [false]);
  advance(419999);
  assert.equal(passes.length, 1);
  advance(1);
  assert.deepEqual(passes, [false, false]);
  advance(420000);
  assert.deepEqual(passes, [false, false, true]);
  roll = 0;
  advance(420000 + 300000);
  assert.deepEqual(passes, [false, false, true, true, false]);
  assert.equal(timers.size, 1);
});

test("hidden boards keep the remaining delay and cancellation releases active layers", (t) => {
  mockLightRandom(t);
  const { cars, scene, timers, advance } = carFixture();
  advance(200000);
  scene.wrap.clientHeight = 0;
  cars.update();
  assert.equal(timers.size, 0);
  advance(600000);
  scene.wrap.clientHeight = 250;
  cars.update();
  let passes = 0;
  cars.play = () => passes++;
  advance(159999);
  assert.equal(passes, 0);
  advance(1);
  assert.equal(passes, 1);
  for (const stop of [
    (s) => (s.motion.matches = true),
    (s) => (s.doc.hidden = true),
    (s) => (s.settings.headlights = false),
    (s) => (s.closed = true),
  ]) {
    const fixture = carFixture();
    let removed = 0,
      canceled = 0;
    fixture.cars.pass = {
      remove() {
        removed++;
      },
    };
    fixture.cars.frame = 42;
    fixture.scene.win.cancelAnimationFrame = (id) => {
      assert.equal(id, 42);
      canceled++;
    };
    stop(fixture.scene);
    fixture.cars.update();
    fixture.cars.update();
    assert.equal(fixture.timers.size, 0);
    assert.equal(removed, 1);
    assert.equal(canceled, 1);
    assert.equal(fixture.cars.pass, null);
    assert.equal(fixture.cars.frame, null);
  }
});

test("window and blind projections move, fade completely and respect monochrome", () => {
  const width = 72,
    height = 42,
    n = width * height;
  const layer = () => ({ data: new Uint8ClampedArray(n * 4) });
  const ctx = () => ({ putImageData() {}, fillRect() {} });
  for (const blinds of [true, false]) {
    const settings = readSettings({ lamp: false, dust: false });
    const p = Object.assign(new HeadlightProjection({ settings }, blinds), {
      width,
      height,
      reverse: false,
      bias: 0,
      metal: [],
      stars: [],
      inner: ctx(),
      outer: ctx(),
      mist: layer(),
      lit: layer(),
      materials: layer().data,
      tone: new Float32Array(n),
      coverage: new Float32Array(n),
    });
    function sample(t) {
      p.render(t);
      let energy = 0,
        x = 0,
        color = 0;
      const a = p.mist.data;
      for (let i = 0; i < n; i++) {
        const alpha = a[4 * i + 3];
        energy += alpha;
        x += alpha * (i % width);
        color += alpha * (a[4 * i] - a[4 * i + 2]);
      }
      return { energy, x: x / Math.max(1, energy), color };
    }
    assert.equal(sample(0).energy, 0);
    const first = sample(0.33),
      last = sample(0.58);
    assert.ok(first.energy > 0 && last.energy > 0);
    assert.ok(Math.abs(last.x - first.x) > width / 6);
    assert.ok(blinds ? first.color < 0 : first.color > 0);
    settings.theme = "monochrome";
    assert.equal(sample(0.47).color, 0);
    assert.equal(sample(0.74).color, 0);
    assert.equal(sample(1).energy, 0);
    assert.equal(
      p.lit.data.some((v, i) => i % 4 === 3 && v),
      false,
    );
  }
});

test("exporting a board skips the pass and a drawing error cannot freeze its last frame", (t) => {
  mockLightRandom(t);
  const { scene, cars, timers } = carFixture();
  scene.wrap.classList.contains = (key) => key === "is-screenshotting";
  cars.play();
  assert.equal(cars.lastMode, null);
  assert.equal(cars.pass, null);
  scene.wrap.classList.contains = () => false;
  let next,
    removed = 0;
  scene.win.requestAnimationFrame = (fn) => {
    next = fn;
    return 7;
  };
  t.mock.method(HeadlightProjection.prototype, "mount", () => true);
  t.mock.method(HeadlightProjection.prototype, "stamp", () => {
    throw new Error("context lost");
  });
  t.mock.method(HeadlightProjection.prototype, "remove", () => {
    removed++;
  });
  const warn = t.mock.method(
    vm.runInNewContext("console", sandbox),
    "warn",
    () => {},
  );
  cars.play();
  next(1000);
  assert.equal(removed, 1);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(cars.frame, null);
  assert.equal(cars.pass, null);
  assert.equal(timers.size, 1);
});
