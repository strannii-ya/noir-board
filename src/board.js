const SMOKE_INTERVAL_MS = 140_000;
const FLICKER_INTERVAL_MS = 3 * SMOKE_INTERVAL_MS;
const varyMs = (mean, spread) =>
  mean + Math.round((2 * Math.random() - 1) * spread);
// Sample once per episode so the filament, beam and dust stay in sync.
// Each pair gives elapsed milliseconds and the fraction of light lost.
const flickerPattern = function () {
  const first = varyMs(84, 14);
  const second = first + varyMs(108, 20);
  const warm = second + varyMs(162, 26);
  return [
    [0, 0],
    [18, 0.94],
    [first, 0.94],
    [first + 24, 0.13],
    [second, 0.13],
    [second + 16, 1],
    [warm, 1],
    [warm + 36, 0.38],
    [warm + 96, 0.14],
    [warm + varyMs(186, 19), 0],
  ];
};
const TYPES = [
  "memo",
  "news",
  "ruled",
  "slip",
  "mint",
  "memo",
  "news",
  "ruled",
  "slip",
  "rose",
];
const ANCHOR = {
  left: [0, 0.5, -1, 0],
  right: [1, 0.5, 1, 0],
  top: [0.5, 0, 0, -1],
  bottom: [0.5, 1, 0, 1],
};
const point = function (end) {
  const n = end?.node,
    a = ANCHOR[end?.side];
  if (!n || !a) return null;
  const x = n.x + n.width * a[0],
    y = n.y + n.height * a[1];
  if (Number.isFinite(x) && Number.isFinite(y)) return [x, y, a[2], a[3]];
  return null;
};
const resetNode = function (el) {
  for (const key of ["nbPaper", "nbFasten", "nbTiny", "nbLinked"])
    delete el.dataset[key];
  for (const key of [
    "--nb-tilt",
    "--nb-offset",
    "--nb-tape-tilt",
    "--nb-fleck",
  ])
    el.style.removeProperty(key);
};
const removeWire = function (wire) {
  wire.group.style.removeProperty("--nb-strand");
  delete wire.group.dataset.nbWire;
  delete wire.group.dataset.nbColored;
  if (wire.ends) {
    delete wire.ends.dataset.nbEnds;
    delete wire.ends.dataset.nbColored;
  }
  wire.fibre.remove();
  for (const item of wire.parts) item.remove();
  if (wire.label) resetLabel(wire.label);
};
const resetLabel = function (el) {
  el.style.removeProperty("--nb-lx");
  el.style.removeProperty("--nb-ly");
};
const place = function (el, x, y, angle = 0) {
  setVar(
    el,
    "--nb-position",
    "translate(" + x + "px, " + y + "px) rotate(" + angle + "rad)",
  );
};
// Leave foreign geometry, dash patterns and arrowheads under their owner's control.
const customPath =
  '[data-path]:not([data-path="solid"],[data-path="default"]),' +
  '[data-arrow]:not([data-arrow="triangle"],[data-arrow="default"]),' +
  '[data-pathfinding-method]:not([data-pathfinding-method="default"]),[marker-start],[marker-end]';
const customNode = function (el) {
  return (
    el &&
    ((el.dataset.shape &&
      !["rectangle", "default"].includes(el.dataset.shape)) ||
      (el.dataset.border && !["solid", "default"].includes(el.dataset.border)))
  );
};
const customEdge = function (e, group, display) {
  const extra = e.unknownData;
  const { pathfindingMethod, path, arrow } = extra?.styleAttributes || {};
  if (
    extra?.fromFloating ||
    extra?.toFloating ||
    (pathfindingMethod && pathfindingMethod !== "default") ||
    (path && !["default", "solid"].includes(path)) ||
    (arrow && !["default", "triangle"].includes(arrow))
  )
    return true;
  if (customNode(e.from.node.nodeEl) || customNode(e.to.node.nodeEl))
    return true;
  for (const end of [e.from, e.to]) {
    if (end.end && end.end !== "arrow" && end.end !== "none") return true;
  }
  const ends = e.lineEndGroupEl;
  return !!(
    display.style.d ||
    group.matches(customPath) ||
    group.querySelector(customPath) ||
    ends?.matches(customPath) ||
    ends?.querySelector(customPath)
  );
};
class Scene {
  constructor(canvas, settings, seed) {
    this.canvas = canvas;
    this.wrap = canvas.wrapperEl;
    this.surface = canvas.canvasEl || this.wrap.querySelector(".canvas");
    this.doc = this.wrap.ownerDocument;
    this.win = this.doc.defaultView;
    this.mobile = isMobileView(this.doc);
    this.cssPaths = !!this.win.CSS?.supports?.("d", 'path("M0 0 L1 1")');
    this.resizeTimer = null;
    this.flickerTimer = null;
    this.flickerRemaining = null;
    this.flickerAnimations = [];
    this.headlights = new PassingHeadlights(this);
    this.papers = new Map();
    this.wires = new Map();
    this.links = new Map();
    this.moves = new Set();
    this.markers = new WeakMap();
    this.frame = 0;
    this.closed = false;
    try {
      this.mount(settings, seed);
    } catch (error) {
      this.destroy();
      throw error;
    }
  }
  mount(settings, seed) {
    const bg = (this.bg = make(this.wrap, "div", "nb-set"));
    this.wrap.insertBefore(bg, this.wrap.firstChild);
    this.cork = make(bg, "canvas", "nb-cork");
    this.shadow = make(bg, "div", "nb-shadow");
    this.ambient = make(bg, "div", "nb-ambient");
    this.foreground = make(this.wrap, "div", "nb-foreground");
    this.dust = make(this.foreground, "div", "nb-dust");
    this.smoke = make(this.foreground, "div", "nb-smoke");
    setVar(this.smoke, "--nb-plume-interval", SMOKE_INTERVAL_MS + "ms");
    this.lamp = make(this.foreground, "div", "nb-lamp");
    this.fixture = make(this.lamp, "canvas", "nb-fixture");
    this.unlit = make(this.lamp, "canvas", "nb-unlit");
    // Keep the text accessible if a card is later panned underneath the fixture.
    this.pointer = (event) => {
      if (!this.lampWidth || event.pointerType === "touch") return;
      const rect = this.wrap.getBoundingClientRect();
      const near =
        Math.abs(
          ((event.clientX - rect.left) * this.wrap.clientWidth) / rect.width -
            this.lampX,
        ) <
          this.lampWidth * 0.64 &&
        ((event.clientY - rect.top) * this.wrap.clientHeight) / rect.height <
          this.lampWidth * 0.56;
      this.lamp.classList.toggle(
        "nb-clear",
        near &&
          !!event.target?.closest?.(
            ".canvas-node,.canvas-path-label-wrapper,.canvas-menu,.canvas-node-interaction-layer",
          ),
      );
    };
    this.leave = () => this.lamp.classList.remove("nb-clear");
    this.wrap.addEventListener("pointermove", this.pointer, { passive: true });
    this.wrap.addEventListener("pointerleave", this.leave);
    this.focus = () => this.checkFocus();
    this.surface.addEventListener("focusin", this.focus);
    this.surface.addEventListener("focusout", this.focus);
    this.pins = make(this.surface, "div", "nb-pins");
    this.wrap.classList.add("nb-on");
    for (const [k, v] of Object.entries(sprites(this.doc)))
      setVar(this.wrap, "--nb-" + k, v);
    this.observer = new this.win.MutationObserver((changes) =>
      this.changed(changes),
    );
    this.observer.observe(this.surface, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "d",
        "style",
        "class",
        "points",
        "transform",
        "contenteditable",
        "data-shape",
        "data-border",
        "data-path",
        "data-arrow",
        "data-pathfinding-method",
        "marker-start",
        "marker-end",
      ],
    });
    this.visibility = () => {
      this.updateFlicker();
      this.headlights.update();
      if (this.mobile && !this.doc.hidden) this.schedule(true);
    };
    this.doc.addEventListener("visibilitychange", this.visibility);
    this.motion = this.win.matchMedia?.("(prefers-reduced-motion: reduce)");
    this.onMotionChange = () => {
      this.updateSmoke();
      this.updateFlicker();
      this.headlights.update();
    };
    this.motion?.addEventListener?.("change", this.onMotionChange);
    this.resize = new this.win.ResizeObserver(() => {
      this.updateFlicker();
      this.headlights.update();
      this.onResize();
    });
    this.resize.observe(this.wrap);
    this.apply(settings, seed);
  }
  onResize() {
    if (this.closed) return;
    if (!this.mobile || !this.lastSize) {
      this.schedule(true);
      return;
    }
    // The soft keyboard and screen rotation can cause a resize every frame.
    // Stretch the existing texture until the viewport settles.
    if (this.resizeTimer !== null) {
      this.win.clearTimeout(this.resizeTimer);
      this.resizeTimer = null;
    }
    const w = this.wrap.clientWidth,
      h = this.wrap.clientHeight;
    if (!w || !h || this.lastSize === w + "x" + h) return;
    this.resizeTimer = this.win.setTimeout(() => {
      this.resizeTimer = null;
      this.schedule(true);
    }, 120);
  }
  apply(settings, seed) {
    if (this.closed) return;
    const paperChanged = !this.settings || this.seed !== seed;
    this.settings = settings;
    this.seed = seed;
    setData(this.wrap, "nbTheme", settings.theme);
    this.wrap.classList.toggle("nb-level", !settings.tilt);
    this.wrap.classList.toggle("nb-darkroom", !settings.lamp);
    this.wrap.classList.toggle("nb-static", !settings.dust);
    setVar(this.wrap, "--nb-bright", String(settings.brightness / 100));
    this.updateSmoke();
    this.updateFlicker();
    this.headlights.update();
    if (paperChanged) this.sync();
    this.draw();
  }
  updateSmoke() {
    if (this.closed) return;
    const enabled = this.settings.smoke && !this.motion?.matches;
    if (this.smokeEnabled === enabled) return;
    this.smokeEnabled = enabled;
    this.smoke.replaceChildren();
    if (enabled)
      for (let i = 0; i < 2; i++)
        drawSmoke(make(this.smoke, "canvas", "nb-wisp"), i);
  }
  flickerEnabled() {
    return (
      !this.closed &&
      this.settings.lamp &&
      this.settings.flicker &&
      !this.motion?.matches
    );
  }
  canFlicker() {
    return (
      this.flickerEnabled() &&
      !this.doc.hidden &&
      this.wrap.clientWidth > 0 &&
      this.wrap.clientHeight > 0
    );
  }
  updateFlicker() {
    if (!this.canFlicker()) {
      // Pause the countdown while the tab or app is hidden. Never queue missed dips.
      if (this.flickerTimer !== null) {
        this.win.clearTimeout(this.flickerTimer);
        this.flickerTimer = null;
        const remaining = this.flickerDue - this.win.performance.now();
        this.flickerRemaining = remaining > 0 ? remaining : null;
      }
      if (!this.flickerEnabled()) this.flickerRemaining = null;
      for (const animation of this.flickerAnimations) animation.cancel();
      this.flickerAnimations = [];
      return;
    }
    if (this.flickerTimer !== null) return;
    const delay = this.flickerRemaining ?? varyMs(FLICKER_INTERVAL_MS, 30_000);
    this.flickerRemaining = null;
    this.flickerDue = this.win.performance.now() + delay;
    this.flickerTimer = this.win.setTimeout(() => {
      this.flickerTimer = null;
      this.updateFlicker();
      this.flicker();
    }, delay);
  }
  flicker() {
    if (
      !this.canFlicker() ||
      this.flickerAnimations.length ||
      this.wrap.classList.contains("is-screenshotting") ||
      !this.unlit.animate
    )
      return;
    // Animate only the light layers. The paper, cork texture and controls stay put.
    const pattern = flickerPattern();
    const duration = pattern[pattern.length - 1][0];
    const fade = (element, depth) =>
      element.animate(
        pattern.map(([time, loss]) => ({
          offset: time / duration,
          opacity: depth > 0 ? loss * depth : 1 + loss * depth,
          easing: "steps(3, end)",
        })),
        duration,
      );
    this.flickerAnimations = [
      fade(this.unlit, 1),
      fade(this.shadow, 1),
      fade(this.ambient, -1),
      fade(this.dust, -0.76),
    ];
    this.flickerAnimations[0].onfinish = () => {
      this.flickerAnimations = [];
    };
  }
  changed(changes) {
    if (this.closed) return;
    if (this.headlights?.pass) this.headlights.pass.dirty = true;
    // Canvas attaches newly visible cards inside its own animation frame.
    // Waiting for our next frame would paint them once with the default skin.
    // Reconcile the whole batch once, even if a later refresh is already queued.
    if (
      !this.doc.hidden &&
      changes.some(
        (change) =>
          change.target === this.surface &&
          change.type === "childList" &&
          Array.from(change.addedNodes).some((el) =>
            el.matches?.(
              ".canvas-node:not(.canvas-node-group, [data-nb-paper])",
            ),
          ),
      )
    ) {
      this.sync();
      return;
    }
    if (this.full) return;
    for (const { target: t, type, attributeName: key } of changes) {
      // Reconcile structural changes, including virtualized nodes and SVG marker swaps.
      if (type === "childList") {
        if (
          t === this.surface ||
          t.matches?.(
            ".canvas-node,.canvas-node-container,svg.canvas-edges,svg.canvas-edges *",
          )
        ) {
          this.schedule();
          return;
        }
        continue;
      }
      if (
        t.matches(".canvas-path-label,.canvas-group-label") &&
        (key === "class" || key === "contenteditable")
      ) {
        this.checkFocus();
      }
      if (t.matches(".canvas-node")) {
        const info = this.links.get(t);
        if (
          key !== "style" ||
          !info ||
          info.tiny !== (info.node.width < 125 || info.node.height < 78)
        ) {
          this.schedule();
          return;
        }
        for (const wire of info.wires) this.moves.add(wire);
      } else if (key === "d" && t.matches(".canvas-display-path")) {
        const wire = this.wires.get(t.parentElement);
        if (!wire) {
          this.schedule();
          return;
        }
        this.moves.add(wire);
      } else if (
        (key === "style" && t.matches(".canvas-path-label-wrapper")) ||
        ((key === "transform" || key === "points") &&
          t.matches("svg.canvas-edges *"))
      ) {
        const wire = this.markers.get(
          t.closest(".canvas-path-label-wrapper,[data-nb-ends]"),
        );
        if (!wire) {
          this.schedule();
          return;
        }
        this.moves.add(wire);
      } else if (
        t.matches(
          ".canvas-path-label-wrapper,.canvas-node-content,.canvas-display-path,.canvas-path-end",
        ) ||
        (key !== "style" && key !== "d" && t.matches("svg.canvas-edges *"))
      ) {
        this.schedule();
        return;
      }
    }
    if (this.moves.size) this.schedule(false, true);
  }
  schedule(draw = false, movesOnly = false) {
    this.redraw = this.redraw || draw;
    this.full = this.full || !movesOnly;
    if (this.closed || this.frame || (this.mobile && this.doc.hidden)) return;
    // Obsidian may keep a window in the background with requestAnimationFrame paused.
    this.background = this.doc.hidden;
    const run = () => {
      this.frame = 0;
      if (this.closed) return;
      if (this.redraw) {
        this.redraw = false;
        this.draw();
      }
      if (this.full) this.sync();
      else this.updateMoves();
    };
    this.frame = this.background
      ? this.win.setTimeout(run, 60)
      : this.win.requestAnimationFrame(run);
  }
  findLight(w, h, width) {
    // Pick a gap on first layout. The lamp stays still while Canvas is panned.
    const r = this.wrap.getBoundingClientRect();
    if (!r.width || !r.height) return w / 2;
    const rects = [];
    for (const node of this.wrap.querySelectorAll(
      ".canvas-node:not(.canvas-node-group) > .canvas-node-container,.canvas-group-label",
    )) {
      const b = node.getBoundingClientRect();
      const top = ((b.top - r.top) * h) / r.height,
        bottom = ((b.bottom - r.top) * h) / r.height;
      if (bottom < 0 || top > width * 0.42) continue;
      rects.push([
        ((b.left - r.left) * w) / r.width - 10,
        ((b.right - r.left) * w) / r.width + 10,
        Math.min(width * 0.42, bottom) - Math.max(0, top),
      ]);
    }
    let best = w / 2,
      min = Infinity;
    for (let i = -16; i <= 16; i++) {
      const x = w * (0.5 + i * 0.013);
      const cost =
        rects.reduce(
          (sum, [l, r, height]) =>
            sum +
            Math.max(
              0,
              Math.min(x + width / 2, r) - Math.max(x - width / 2, l),
            ) *
              height,
          0,
        ) +
        Math.abs(i) * width * 0.36;
      if (cost < min) {
        min = cost;
        best = x;
      }
    }
    return Math.round(best);
  }
  draw() {
    const w = this.wrap.clientWidth,
      h = this.wrap.clientHeight;
    if (!w || !h) return;
    const size = w + "x" + h,
      resized = this.lastSize !== size;
    if (resized) {
      this.lampWidth = Math.max(
        1,
        Math.round(
          this.mobile
            ? Math.min(w * 0.3, h * 0.31, 192)
            : clamp(Math.min(w * 0.22, h * 0.37), Math.min(w * 0.38, 128), 316),
        ),
      );
      this.lampX = this.findLight(w, h, this.lampWidth);
      setVar(this.wrap, "--nb-light-x", this.lampX + "px");
      setVar(this.wrap, "--nb-light-width", this.lampWidth + "px");
      setVar(
        this.wrap,
        "--nb-bulb",
        Math.round((this.lampWidth * 40) / 132) + "px",
      );
    }
    const light = this.settings.lamp ? this.settings.brightness / 100 : 0;
    const theme = this.settings.theme;
    if (
      this.theme !== theme ||
      !!this.light !== !!light ||
      this.light === undefined
    ) {
      drawLamp(this.fixture, theme, this.settings.lamp);
      drawLamp(this.unlit, theme, false);
    }
    if (resized || this.light !== light || this.theme !== theme) {
      paintBoard(
        this.cork,
        w,
        h,
        (this.lampWidth * 40) / 132,
        light,
        this.lampX,
        theme,
      );
      this.theme = theme;
      this.lastSize = size;
      this.light = light;
    }
    if (!resized && this.dustEnabled === this.settings.dust) return;
    this.dustEnabled = this.settings.dust;
    this.dust.replaceChildren();
    if (!this.settings.dust) return;
    const rand = randomStream(1583);
    const layers = this.mobile ? 4 : 8;
    const count = Math.floor(
      this.mobile
        ? clamp((w * h) / 15000, 16, 52)
        : clamp((w * h) / 11200, 26, 176),
    );
    for (let i = 0; i < layers; i++) {
      const layer = make(this.dust, "i", "nb-motes");
      const inBeam = i < layers * 0.75;
      const dots = [];
      for (let j = i; j < count; j += layers) {
        const y = 0.07 + rand() * 0.9;
        const x = inBeam
          ? this.lampX / w + (rand() - 0.5) * (0.19 + y * 0.92)
          : rand();
        const level = (0.41 + rand() * 0.59) * (inBeam ? 1 : 0.69);
        dots.push(
          Math.round(x * w) +
            "px " +
            Math.round(y * h) +
            "px 0 " +
            (rand() > 0.82 ? "1" : "0") +
            "px rgba(var(--nb-dust-rgb)," +
            level +
            ")",
        );
      }
      setVar(layer, "--nb-dots", dots.join(","));
      setVar(layer, "--nb-duration", 9 + rand() * 19 + "s");
      setVar(layer, "--nb-delay", -rand() * 24 + "s");
      setVar(layer, "--nb-dx", (rand() - 0.5) * 78 + "px");
      setVar(layer, "--nb-dy", -20 - rand() * 64 + "px");
    }
  }
  // During a drag, only the moved card's incident edges need work.
  // Any endpoint reassignment invalidates our adjacency information.
  updateMoves() {
    for (const wire of this.moves) {
      const { edge: e, group } = wire;
      const a = point(e.from),
        b = point(e.to);
      if (
        !a ||
        !b ||
        e.from.node !== wire.fromNode ||
        e.to.node !== wire.toNode ||
        e.from.side !== wire.fromSide ||
        e.to.side !== wire.toSide ||
        e.lineGroupEl !== group ||
        e.lineEndGroupEl !== wire.ends ||
        e.labelElement?.wrapperEl !== wire.label ||
        wire.path.parentNode !== group ||
        !this.surface.contains(group) ||
        customEdge(e, group, wire.path)
      ) {
        this.sync();
        return;
      }
      this.wire(e, group, a, b, wire.path);
    }
    this.moves.clear();
  }
  checkFocus() {
    // Touch users cannot hover to see a selected card behind the fixture.
    const selection = this.mobile ? ", .canvas-node.is-selected" : "";
    this.lamp.classList.toggle(
      "nb-editing",
      !!this.surface.querySelector(
        '.canvas-node.is-editing, .canvas-node.is-focused, .canvas-node:focus-within, .canvas-path-label.is-editing, .canvas-group-label[contenteditable="true"]' +
          selection,
      ),
    );
  }
  sync() {
    if (this.closed) return;
    this.checkFocus();
    this.full = false;
    this.moves.clear();
    this.links.clear();
    this.markers = new WeakMap();
    const c = this.canvas;
    const seenNodes = new Set(),
      activeWires = new Set(),
      topLinks = new Set();
    const track = (node) => {
      let info = this.links.get(node.nodeEl);
      if (!info) {
        info = { node, tiny: node.width < 125 || node.height < 78, wires: [] };
        this.links.set(node.nodeEl, info);
      }
      return info;
    };
    if (c.edges?.values)
      for (const e of c.edges.values()) {
        const group = e.lineGroupEl,
          a = point(e.from),
          b = point(e.to);
        if (!group || !this.surface.contains(group) || !a || !b) continue;
        const path = group.querySelector(":scope > .canvas-display-path");
        if (
          !path ||
          !group.querySelector(":scope > .canvas-interaction-path") ||
          (c.edgeEndContainerEl && !e.lineEndGroupEl) ||
          customEdge(e, group, path)
        )
          continue;
        const wire = this.wire(e, group, a, b, path);
        track(e.from.node).wires.push(wire);
        track(e.to.node).wires.push(wire);
        if (wire.ends) this.markers.set(wire.ends, wire);
        if (wire.label) this.markers.set(wire.label, wire);
        activeWires.add(group);
        if (e.from.side === "top") topLinks.add(e.from.node);
        if (e.to.side === "top") topLinks.add(e.to.node);
      }
    for (const [group, wire] of this.wires)
      if (!activeWires.has(group)) {
        removeWire(wire);
        this.wires.delete(group);
      }
    if (c.nodes?.values)
      for (const n of c.nodes.values()) {
        const el = n.nodeEl;
        if (
          !el ||
          !this.surface.contains(el) ||
          el.classList.contains("canvas-node-group") ||
          customNode(el)
        )
          continue;
        seenNodes.add(el);
        const photo =
          /^(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(
            n.file?.extension || "",
          ) ||
          !!el.querySelector(
            ":scope > .canvas-node-container > .canvas-node-content.image-embed",
          );
        const tiny = track(n).tiny;
        const key = [n.id, this.seed, photo, tiny, topLinks.has(n)].join("/");
        if (this.papers.get(el) === key) continue;
        const code = hashCode(n.id + "|" + this.seed);
        const kind = photo ? "photo" : TYPES[code % TYPES.length];
        const tilt =
          (0.45 + ((code >>> 6) % 185) / 100) * (code & 1024 ? -1 : 1);
        const pin =
          kind === "photo"
            ? "red"
            : kind === "news"
              ? "tape"
              : kind === "slip"
                ? "clip"
                : kind === "ruled"
                  ? "blue"
                  : code & 64
                    ? "gold"
                    : "red";
        this.papers.set(el, key);
        setData(el, "nbPaper", kind);
        setData(el, "nbFasten", pin);
        setData(el, "nbTiny", tiny ? "yes" : "no");
        setData(
          el,
          "nbLinked",
          topLinks.has(n) && pin !== "clip" ? "yes" : "no",
        );
        setVar(el, "--nb-tilt", tilt.toFixed(2) + "deg");
        setVar(el, "--nb-offset", 42 + ((code >>> 16) % 18) + "%");
        setVar(el, "--nb-tape-tilt", ((code >>> 11) % 13) - 6 + "deg");
        setVar(
          el,
          "--nb-fleck",
          -(code % 113) + "px " + (-(code >>> 8) % 97) + "px",
        );
      }
    for (const el of this.papers.keys())
      if (!seenNodes.has(el)) {
        resetNode(el);
        this.papers.delete(el);
      }
  }
  wire(e, group, a, b, path) {
    let wire = this.wires.get(group);
    if (!wire) {
      const fibre = this.doc.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      fibre.setAttribute("class", "nb-fibre");
      fibre.setAttribute("aria-hidden", "true");
      const parts = ["nb-tack", "nb-tack", "nb-direction", "nb-direction"].map(
        (cls) => make(this.pins, "i", cls),
      );
      wire = { group, fibre, ends: e.lineEndGroupEl, parts, label: null };
      this.wires.set(group, wire);
    }
    if (wire.ends !== e.lineEndGroupEl) {
      if (wire.ends) {
        delete wire.ends.dataset.nbEnds;
        delete wire.ends.dataset.nbColored;
      }
      wire.ends = e.lineEndGroupEl;
    }
    wire.edge = e;
    wire.path = path;
    wire.fromNode = e.from.node;
    wire.toNode = e.to.node;
    wire.fromSide = e.from.side;
    wire.toSide = e.to.side;
    if (wire.fibre.parentNode !== group) group.appendChild(wire.fibre);
    const [x, y, ux, uy] = a,
      [X, Y, vx, vy] = b;
    const dx = X - x,
      dy = Y - y,
      d = Math.hypot(dx, dy),
      angle = Math.atan2(dy, dx);
    const [left, right, start, end] = wire.parts;
    const reverse = dx * ux + dy * uy < -0.01 || dx * vx + dy * vy > 0.01;
    // Without CSS path geometry keep the native hit target, label and arrowheads.
    const straight =
      this.cssPaths && d > 48 && !reverse && e.from.node !== e.to.node;
    const hasStart = e.from.end === "arrow",
      hasEnd = (e.to.end ?? "arrow") === "arrow";
    const colored =
      e.color || group.classList.contains("is-themed") ? "yes" : "no";
    const sag = straight ? Math.min(d * 0.033, 10) : 0;
    const cx = (x + X) / 2,
      cy = (y + Y) / 2;
    // Keep self-loops and edges that leave the back of a card on Canvas's native route.
    // Override only the CSS geometry, including the transparent path used for hit testing.
    if (straight) {
      setVar(
        group,
        "--nb-strand",
        'path("M ' +
          x +
          " " +
          y +
          " Q " +
          cx +
          " " +
          (cy + sag) +
          " " +
          X +
          " " +
          Y +
          '")',
      );
    } else {
      const route = path.getAttribute("d");
      if (route && wire.fibre.getAttribute("d") !== route)
        wire.fibre.setAttribute("d", route);
      if (!route && wire.fibre.hasAttribute("d"))
        wire.fibre.removeAttribute("d");
      if (group.style.getPropertyValue("--nb-strand"))
        group.style.removeProperty("--nb-strand");
    }
    setData(group, "nbWire", straight ? "taut" : "native");
    setData(group, "nbColored", colored);
    if (wire.ends) {
      setData(wire.ends, "nbEnds", straight ? "pins" : "native");
      setData(wire.ends, "nbColored", colored);
    }
    // Compare source numbers, not browser-rounded CSS transform strings.
    const geometry = [
      x,
      y,
      ux,
      uy,
      X,
      Y,
      vx,
      vy,
      straight,
      hasStart,
      hasEnd,
    ].join("/");
    if (wire.geometry !== geometry) {
      place(left, x - ux * 4, y - uy * 4);
      place(right, X - vx * 4, Y - vy * 4);
      const k = Math.min(0.27, 24 / Math.max(1, d));
      const offset = 2 * k * (1 - k) * sag;
      if (straight && hasStart)
        place(start, x + k * dx, y + k * dy + offset, angle + Math.PI);
      if (straight && hasEnd)
        place(end, X - k * dx, Y - k * dy + offset, angle);
      const hideStart = !(straight && hasStart),
        hideEnd = !(straight && hasEnd);
      if (start.hidden !== hideStart) start.hidden = hideStart;
      if (end.hidden !== hideEnd) end.hidden = hideEnd;
      // Avoid covering a native arrowhead with a tack on very short links.
      if (left.hidden !== (!straight && hasStart))
        left.hidden = !straight && hasStart;
      if (right.hidden !== (!straight && hasEnd))
        right.hidden = !straight && hasEnd;
      wire.geometry = geometry;
    }
    const label = e.labelElement?.wrapperEl;
    if (wire.label !== label) {
      if (wire.label) resetLabel(wire.label);
      wire.label = label;
    }
    if (label) {
      const match = label.style.transform.match(
        /translate(?:3d)?\(\s*([-+\d.e]+)px,\s*([-+\d.e]+)px/,
      );
      if (straight && match) {
        setVar(label, "--nb-lx", cx - Number(match[1]) + "px");
        setVar(label, "--nb-ly", cy + sag / 2 - Number(match[2]) + "px");
      } else if (label.style.getPropertyValue("--nb-lx")) resetLabel(label);
    }
    return wire;
  }
  destroy() {
    if (this.closed) return;
    this.closed = true;
    this.headlights.update();
    this.updateFlicker();
    this.observer?.disconnect();
    this.resize?.disconnect();
    if (this.resizeTimer !== null) this.win.clearTimeout(this.resizeTimer);
    if (this.visibility)
      this.doc.removeEventListener("visibilitychange", this.visibility);
    this.motion?.removeEventListener?.("change", this.onMotionChange);
    if (this.focus) {
      this.surface.removeEventListener("focusin", this.focus);
      this.surface.removeEventListener("focusout", this.focus);
    }
    if (this.pointer)
      this.wrap.removeEventListener("pointermove", this.pointer);
    if (this.leave) this.wrap.removeEventListener("pointerleave", this.leave);
    if (this.frame) {
      if (this.background) this.win.clearTimeout(this.frame);
      else this.win.cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    for (const el of this.papers.keys()) resetNode(el);
    for (const wire of this.wires.values()) removeWire(wire);
    this.papers.clear();
    this.wires.clear();
    this.links.clear();
    this.moves.clear();
    this.markers = new WeakMap();
    this.bg?.remove();
    this.foreground?.remove();
    this.pins?.remove();
    delete this.wrap.dataset.nbTheme;
    this.wrap.classList.remove("nb-on", "nb-level", "nb-darkroom", "nb-static");
    for (const k of [
      "paper",
      "red",
      "gold",
      "blue",
      "clip",
      "bright",
      "light-x",
      "light-width",
      "bulb",
    ])
      this.wrap.style.removeProperty("--nb-" + k);
  }
}
