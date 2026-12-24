const DEFAULTS = {
  all: true,
  theme: "amber",
  tilt: true,
  lamp: true,
  flicker: true,
  headlights: true,
  dust: true,
  smoke: true,
  brightness: 88,
};
const strings = {
  en: {
    all: "Style all canvases",
    allHint:
      "Use the lamp button to override this setting for the current canvas.",
    theme: "Default board theme",
    themeHint:
      "Use the palette button on a canvas to choose a different theme for it.",
    touchThemeHint: "Tap the ceiling lamp on a canvas to choose its own theme.",
    chooseTheme: "Choose a theme for this canvas",
    inherit: "Use vault default",
    themes: { amber: "Amber", midnight: "Midnight", monochrome: "Monochrome" },
    cycle: "Switch to the next theme for this canvas",
    lamp: "Lamp light",
    lampHint:
      "Turn off the light on all boards. The hanging shade stays in place.",
    lightOn: "Turn on the light on all boards",
    lightOff: "Turn off the light on all boards",
    brightness: "Lamp brightness",
    flicker: "Lamp flicker",
    flickerHint:
      "Roughly every seven minutes, the light dips twice in an uneven rhythm. Reduced motion keeps it steady.",
    headlights: "Passing headlights",
    headlightsHint:
      "Every 5–7 minutes, headlights sweep across the board through blinds or a window. Reduced motion turns this off.",
    smoke: "Pixel smoke",
    smokeHint:
      "Occasional wisps rise from below the board. Reduced motion hides them.",
    dust: "Dust motes",
    dustHint: "Motes stay still when your system prefers reduced motion.",
    tilt: "Tilt the paper",
    tiltHint: "Selecting or editing a card straightens it.",
    individual: "Individual themes",
    individualHint:
      "Return every canvas to the vault default. Keep paper styles and on/off choices.",
    resetThemes: "Reset individual themes",
    resetTitle: "All per-canvas settings",
    resetHint:
      "Clear all individual overrides and restore the original mix of paper styles.",
    reset: "Reset",
    toggle: "Toggle the detective board for this canvas",
    shuffle: "Shuffle paper styles",
    light: "Toggle the lamp",
    saveError: "Could not save your preferences.",
    loadError:
      "Could not read settings. Your saved preferences have been preserved.",
    renderError:
      "The Canvas layout is not supported. The original view is still available.",
    button: "Noir Board appearance",
    enable: "Enable Noir Board",
    disable: "Return to standard Canvas",
  },
  ru: {
    all: "Оформлять все доски",
    allHint: "Кнопкой с лампой можно сделать исключение для открытой доски.",
    theme: "Тема по умолчанию",
    themeHint:
      "Кнопка с палитрой на доске позволяет выбрать для неё отдельную тему.",
    touchThemeHint:
      "Чтобы выбрать тему одной доски, нажмите на лампу в левом верхнем углу.",
    chooseTheme: "Выбрать тему для этой доски",
    inherit: "Как в настройках",
    themes: { amber: "Янтарь", midnight: "Полночь", monochrome: "Монохром" },
    cycle: "Переключить тему доски",
    lamp: "Свет лампы",
    lampHint: "Свет можно погасить на всех досках. Плафон останется на месте.",
    lightOn: "Включить свет на всех досках",
    lightOff: "Погасить свет на всех досках",
    brightness: "Яркость лампы",
    flicker: "Мерцание лампы",
    flickerHint:
      "Примерно раз в семь минут лампа дважды моргает в разном ритме. При уменьшении движения свет остаётся ровным.",
    headlights: "Свет проезжающих машин",
    headlightsHint:
      "Раз в 5–7 минут по доске скользит свет фар через жалюзи или окно. При уменьшении движения эффект отключён.",
    smoke: "Пиксельный дым",
    smokeHint:
      "Иногда снизу поднимается клуб дыма. При уменьшении движения дым скрыт.",
    dust: "Пылинки в воздухе",
    dustHint:
      "Анимация останавливается, если в системе включено уменьшение движения.",
    tilt: "Наклонять бумагу",
    tiltHint: "Карточка выпрямляется при выборе и редактировании.",
    individual: "Индивидуальные темы",
    individualHint:
      "Вернуть общую тему на всех досках. Распределение бумаги и исключения сохранятся.",
    resetThemes: "Сбросить индивидуальные темы",
    resetTitle: "Все настройки отдельных досок",
    resetHint:
      "Вернуть общее оформление и исходное распределение бумаги на всех досках.",
    reset: "Сбросить",
    toggle: "Переключить оформление этой доски",
    shuffle: "Перемешать стили карточек",
    light: "Включить или выключить лампу",
    saveError: "Не удалось сохранить настройки.",
    loadError:
      "Не удалось прочитать настройки. Сохранённые параметры остались без изменений.",
    renderError:
      "Эта версия Canvas не поддерживается. Обычная доска по-прежнему доступна.",
    button: "Оформление Noir Board",
    enable: "Включить Noir Board",
    disable: "Вернуть обычный Canvas",
  },
};
const themes = Object.keys(strings.en.themes);
const switches = [
  "all",
  "lamp",
  "flicker",
  "headlights",
  "dust",
  "smoke",
  "tilt",
];
const readSettings = function (saved) {
  const settings = { ...DEFAULTS, boards: Object.create(null) };
  for (const field of switches) {
    if (typeof saved?.[field] === "boolean") settings[field] = saved[field];
  }
  if (themes.includes(saved?.theme)) settings.theme = saved.theme;
  if (Number.isFinite(saved?.brightness))
    settings.brightness = clamp(saved.brightness, 25, 125);
  for (const [path, val] of Object.entries(saved?.boards ?? {})) {
    if (!path.endsWith(".canvas") || !val || typeof val !== "object") continue;
    const record = {};
    if (themes.includes(val.theme)) record.theme = val.theme;
    if (typeof val.enabled === "boolean") record.enabled = val.enabled;
    if (Number.isSafeInteger(val.seed) && val.seed > 0) record.seed = val.seed;
    if (Object.keys(record).length) settings.boards[path] = record;
  }
  return settings;
};
class NoirSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  getSettingDefinitions() {
    const t = this.plugin.strings;
    const toggle = (key) => ({
      name: t[key],
      desc: t[key + "Hint"],
      control: { type: "toggle", key, defaultValue: DEFAULTS[key] },
    });
    return [
      toggle("all"),
      {
        name: t.theme,
        desc: isMobileView(this.containerEl?.ownerDocument)
          ? t.touchThemeHint
          : t.themeHint,
        control: {
          type: "dropdown",
          key: "theme",
          options: t.themes,
          defaultValue: DEFAULTS.theme,
        },
      },
      toggle("lamp"),
      {
        name: t.brightness,
        control: {
          type: "slider",
          key: "brightness",
          min: 25,
          max: 125,
          step: 1,
          disabled: () => !this.plugin.settings.lamp,
          defaultValue: DEFAULTS.brightness,
          displayFormat: (v) => v + "%",
        },
      },
      toggle("flicker"),
      toggle("headlights"),
      toggle("dust"),
      toggle("smoke"),
      toggle("tilt"),
      {
        name: t.individual,
        desc: t.individualHint,
        render: (setting) => {
          setting.addButton((button) => {
            const refresh = () =>
              button.setDisabled(
                !Object.values(this.plugin.settings.boards).some(
                  (board) => board.theme,
                ),
              );
            button.setButtonText(t.resetThemes).onClick(async () => {
              await this.plugin.resetBoardThemes();
              refresh();
            });
            refresh();
          });
        },
      },
      {
        name: t.resetTitle,
        desc: t.resetHint,
        render: (setting) => {
          setting.addButton((b) =>
            b.setButtonText(t.reset).onClick(async () => {
              this.plugin.settings.boards = Object.create(null);
              await this.plugin.update();
              this.update();
            }),
          );
        },
      },
    ];
  }
  async setControlValue(key, value) {
    if (key === "theme") {
      if (!themes.includes(value)) return;
      this.plugin.settings.theme = value;
      await this.plugin.update();
      return;
    }
    if (key === "brightness") {
      this.plugin.adjustLight(clamp(Number(value) || 88, 25, 125));
      return;
    }
    if (!switches.includes(key) || typeof value !== "boolean") return;
    this.plugin.settings[key] = value;
    if (key === "lamp") this.update();
    await this.plugin.update();
  }
}
class NoirBoard extends ObsidianPlugin {
  async onload() {
    this.alive = true;
    this.views = new Map();
    this.timer = null;
    this.slider = null;
    this.strings = /^ru(?:-|$)/i.test(getLanguage()) ? strings.ru : strings.en;
    let saved;
    try {
      saved = await this.loadData();
    } catch {
      new Notice("Noir Board — " + this.strings.loadError);
      return;
    }
    if (!this.alive) return;
    this.settings = readSettings(saved);
    this.addSettingTab(new NoirSettings(this.app, this));
    const ws = this.app.workspace;
    const command = (id, act, requireScene = false) =>
      this.addCommand({
        id,
        name: this.strings[id],
        checkCallback: (checking) => {
          const view = ws.getActiveViewOfType(FileView);
          if (
            view?.getViewType() !== "canvas" ||
            !view.file ||
            (requireScene && !this.enabled(view.file.path))
          )
            return false;
          if (!checking) act(view);
          return true;
        },
      });
    command("toggle", (v) => this.toggle(v));
    command("light", () => this.toggleLight(), true);
    command("shuffle", (v) => this.shuffle(v), true);
    command(
      "cycle",
      (v) => {
        const path = v.file.path;
        const index = themes.indexOf(this.themeFor(path));
        this.setBoardTheme(path, themes[(index + 1) % themes.length]);
      },
      true,
    );
    command("chooseTheme", (v) => this.chooseTheme(v), true);
    for (const ev of [
      "layout-change",
      "css-change",
      "active-leaf-change",
      "file-open",
      "window-open",
      "window-close",
    ])
      this.registerEvent(ws.on(ev, () => this.queue()));
    const doc = ws.containerEl?.ownerDocument;
    if (doc)
      this.registerDomEvent(doc, "visibilitychange", () => {
        if (!this.alive || !isMobileView(doc)) return;
        if (doc.hidden) {
          // A phone can suspend the webview before the slider debounce runs.
          if (this.slider !== null) {
            window.clearTimeout(this.slider);
            this.slider = null;
            void this.persist();
          }
        } else this.refresh(true);
      });
    const move = (oldPath, path) => {
      const map = this.settings.boards;
      let changed = false;
      for (const key of Object.keys(map))
        if (key === oldPath || key.startsWith(oldPath + "/")) {
          const next = path && path + key.slice(oldPath.length);
          if (next === key) continue;
          if (next?.endsWith(".canvas")) map[next] = map[key];
          delete map[key];
          changed = true;
        }
      if (changed) void this.persist();
      if (changed || oldPath.endsWith(".canvas") || path?.endsWith(".canvas"))
        this.queue();
    };
    this.registerEvent(
      this.app.vault.on("rename", (file, old) => move(old, file.path)),
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => move(file.path, null)),
    );
    ws.onLayoutReady(() => this.queue());
  }
  record(path) {
    return this.settings.boards[path] ?? (this.settings.boards[path] = {});
  }
  enabled(path) {
    return this.settings.boards[path]?.enabled ?? this.settings.all;
  }
  themeFor(path) {
    return this.settings.boards[path]?.theme ?? this.settings.theme;
  }
  setBoardTheme(path, theme) {
    if (
      !path?.endsWith(".canvas") ||
      (theme !== null && !themes.includes(theme))
    )
      return;
    if ((this.settings.boards[path]?.theme ?? null) === theme) return;
    // Explicit selections stay pinned even if they match the current default.
    const record = this.record(path);
    if (theme === null) delete record.theme;
    else record.theme = theme;
    if (!Object.keys(record).length) delete this.settings.boards[path];
    void this.update();
  }
  resetBoardThemes() {
    const boards = this.settings.boards;
    let changed = false;
    for (const [path, record] of Object.entries(boards)) {
      if (!record.theme) continue;
      delete record.theme;
      if (!Object.keys(record).length) delete boards[path];
      changed = true;
    }
    if (changed) return this.update();
  }
  shuffle(view) {
    const item = this.record(view.file.path);
    item.seed = ((item.seed || 0) + 1) >>> 0;
    void this.update();
  }
  chooseTheme(view, withControls = false) {
    const item = this.views.get(view);
    const path = view.file?.path;
    if (!item?.scene || !path || !this.alive) return;
    const t = this.strings;
    const current = this.settings.boards[path]?.theme ?? null;
    const menu = new Menu();
    item.menu?.hide();
    item.menu = menu;
    item.palette.setAttribute("aria-expanded", "true");
    menu.onHide(() => {
      if (item.menu !== menu) return;
      item.menu = null;
      item.palette.setAttribute("aria-expanded", "false");
    });
    const add = (name, action, icon, checked) =>
      menu.addItem((entry) => {
        entry.setTitle(name);
        if (icon) entry.setIcon(icon);
        if (checked !== undefined) entry.setChecked(checked);
        entry.onClick(() => {
          if (
            this.alive &&
            view.file?.path === path &&
            this.views.get(view) === item &&
            item.scene &&
            this.enabled(path)
          )
            action();
        });
      });
    const addTheme = (theme, name) =>
      add(name, () => this.setBoardTheme(path, theme), null, current === theme);
    if (withControls) {
      const lit = this.settings.lamp;
      add(
        lit ? t.lightOff : t.lightOn,
        () => this.toggleLight(),
        lit ? "lightbulb-off" : "lightbulb",
      );
      menu.addSeparator();
    }
    addTheme(null, t.inherit + " (" + t.themes[this.settings.theme] + ")");
    if (!withControls) menu.addSeparator();
    for (const theme of themes) addTheme(theme, t.themes[theme]);
    if (withControls) {
      menu.addSeparator();
      add(t.shuffle, () => this.shuffle(view), "shuffle");
      add(t.disable, () => this.toggle(view), "lamp-ceiling");
    }
    const rect = item.palette.getBoundingClientRect();
    menu.showAtPosition(
      { x: rect.left, y: rect.top, width: rect.width },
      item.palette.ownerDocument,
    );
  }
  toggleLight() {
    this.settings.lamp = !this.settings.lamp;
    void this.update();
  }
  toggle(view) {
    const path = view.file?.path;
    if (!path) return;
    const value = !this.enabled(path);
    const item = this.record(path);
    if (value === this.settings.all) delete item.enabled;
    else item.enabled = value;
    if (!Object.keys(item).length) delete this.settings.boards[path];
    void this.update();
  }
  persist() {
    this.pending = (this.pending || Promise.resolve())
      .then(() => this.saveData(this.settings))
      .catch(() => {
        new Notice("Noir Board — " + this.strings.saveError);
      });
    return this.pending;
  }
  adjustLight(value) {
    this.settings.brightness = value;
    if (this.slider !== null) window.clearTimeout(this.slider);
    this.slider = window.setTimeout(() => {
      this.slider = null;
      void this.update();
    }, 140);
  }
  update() {
    if (this.slider !== null) {
      window.clearTimeout(this.slider);
      this.slider = null;
    }
    this.refresh(true);
    return this.persist();
  }
  queue() {
    if (!this.alive || this.timer !== null) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.refresh(false);
    }, 42);
  }
  release(view, item) {
    item.menu?.hide();
    item.button.remove();
    item.wrap.classList.remove("nb-touch");
    this.views.delete(view);
    item.scene?.destroy();
  }
  refresh(force) {
    if (!this.alive) return;
    const leaves = this.app.workspace.getLeavesOfType("canvas");
    const active = new Set(leaves.map((l) => l.view));
    for (const [view, item] of this.views)
      if (
        !active.has(view) ||
        item.wrap !== view.canvas?.wrapperEl ||
        item.canvas !== view.canvas ||
        item.surface !== view.canvas?.canvasEl ||
        item.win !== item.wrap.ownerDocument.defaultView ||
        item.mobile !== isMobileView(item.wrap.ownerDocument) ||
        !item.wrap.contains(item.button) ||
        !view.file
      )
        this.release(view, item);
    for (const view of active) {
      try {
        this.refreshView(view, force);
      } catch {
        const item = this.views.get(view);
        if (item) this.release(view, item);
        if (!this.warned) {
          this.warned = true;
          new Notice("Noir Board — " + this.strings.renderError);
        }
      }
    }
  }
  refreshView(view, force) {
    const c = view.canvas,
      w = c?.wrapperEl,
      path = view.file?.path;
    if (!w || !path || !c.nodes?.values || !c.canvasEl) return;
    let item = this.views.get(view);
    if (!item) {
      // On phones the native control strip may be missing or already full.
      const mobile = isMobileView(w.ownerDocument);
      const panel = mobile ? w : w.querySelector(":scope > .canvas-controls");
      if (!panel) return;
      const button = w.ownerDocument.createElement("div");
      button.className = mobile
        ? "nb-command nb-mobile"
        : "canvas-control-group nb-command";
      const addControl = (label, action) => {
        const el = button.appendChild(w.ownerDocument.createElement("button"));
        el.className = "canvas-control-item";
        el.type = "button";
        el.setAttribute("aria-label", label);
        if (!mobile) el.setAttribute("data-tooltip-position", "left");
        const stop = (event) => event.stopPropagation();
        el.addEventListener("pointerdown", stop);
        if (mobile) {
          el.addEventListener("touchstart", stop, { passive: true });
          el.addEventListener("mousedown", stop);
          el.addEventListener("dblclick", stop);
        }
        el.addEventListener("click", (event) => {
          event.stopPropagation();
          if (
            this.alive &&
            this.views.get(view) === item &&
            view.file?.path === item.path
          )
            action();
        });
        return el;
      };
      const control = addControl(this.strings.button, () => {
        if (mobile && item.scene) this.chooseTheme(view, true);
        else this.toggle(view);
      });
      setIcon(control, "lamp-ceiling");
      const light = mobile
        ? null
        : addControl(this.strings.lamp, () => this.toggleLight());
      const palette = mobile
        ? control
        : addControl(this.strings.chooseTheme, () => this.chooseTheme(view));
      if (!mobile) setIcon(palette, "palette");
      palette.setAttribute("aria-haspopup", "menu");
      palette.setAttribute("aria-expanded", "false");
      panel.prepend(button);
      w.classList.toggle("nb-touch", mobile);
      item = {
        mobile,
        wrap: w,
        button,
        control,
        light,
        palette,
        scene: null,
        win: w.ownerDocument.defaultView,
        canvas: c,
        surface: c.canvasEl,
      };
      this.views.set(view, item);
    }
    const on = this.enabled(path),
      seed = this.settings.boards[path]?.seed || 0;
    const theme = this.themeFor(path);
    if (!on || item.path !== path) item.menu?.hide();
    if (item.mobile) {
      item.control.setAttribute(
        "aria-label",
        on
          ? this.strings.button + " · " + this.strings.themes[theme]
          : this.strings.enable,
      );
      item.control.setAttribute("aria-haspopup", on ? "menu" : "false");
      if (!on) item.control.removeAttribute("aria-expanded");
      else if (!item.menu) item.control.setAttribute("aria-expanded", "false");
    } else {
      item.control.title = on ? this.strings.disable : this.strings.enable;
      item.control.setAttribute("aria-pressed", String(on));
      item.palette.hidden = !on;
      item.palette.title =
        this.strings.chooseTheme + " · " + this.strings.themes[theme];
      item.palette.setAttribute("aria-label", item.palette.title);
      item.light.hidden = !on;
    }
    if (
      on &&
      item.light &&
      item.light.getAttribute("aria-pressed") !== String(this.settings.lamp)
    ) {
      const lit = this.settings.lamp;
      setIcon(item.light, lit ? "lightbulb" : "lightbulb-off");
      item.light.title = lit ? this.strings.lightOff : this.strings.lightOn;
      item.light.setAttribute("aria-pressed", String(lit));
    }
    if (!on) {
      item.scene?.destroy();
      item.scene = null;
    } else if (
      !item.scene ||
      force ||
      item.scene.seed !== seed ||
      item.path !== path ||
      item.scene.settings.theme !== theme
    ) {
      // Keep every pane independent, including two views of the same canvas.
      const options = { ...this.settings, theme };
      if (!item.scene) item.scene = new Scene(c, options, seed);
      else item.scene.apply(options, seed);
    } else item.scene.schedule();
    item.path = path;
  }
  onunload() {
    this.alive = false;
    window.clearTimeout(this.timer);
    if (this.slider !== null) {
      window.clearTimeout(this.slider);
      void this.persist();
    }
    for (const [view, item] of this.views) this.release(view, item);
  }
}
module.exports = NoirBoard;
