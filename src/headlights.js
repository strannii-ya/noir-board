// One clock per open board. No light buffers or animation frames between cars.
class PassingHeadlights {
  constructor(scene) {
    this.scene = scene;
    this.timer = null;
    this.remaining = null;
    this.frame = null;
    this.pass = null;
    this.lastMode = null;
    this.repeat = 0;
  }
  enabled() {
    const s = this.scene;
    return !s.closed && s.settings.headlights && !s.motion?.matches;
  }
  visible() {
    const s = this.scene;
    return (
      this.enabled() &&
      !s.doc.hidden &&
      s.wrap.clientWidth > 0 &&
      s.wrap.clientHeight > 0
    );
  }
  update() {
    const { win } = this.scene;
    if (!this.visible()) {
      if (this.timer !== null) {
        win.clearTimeout(this.timer);
        this.timer = null;
        const left = this.due - win.performance.now();
        this.remaining = left > 0 ? left : null;
      }
      if (!this.enabled()) this.remaining = null;
      this.stop();
      return;
    }
    if (this.pass) {
      const { clientWidth, clientHeight } = this.scene.wrap;
      const upright = clientWidth / clientHeight < 0.92;
      // Avoid stretching the old projection across a rotated screen.
      if (upright !== this.pass.upright) this.stop();
      else this.pass.dirty = true;
    }
    if (this.timer !== null) return;
    const delay = this.remaining ?? varyMs(360_000, 60_000);
    this.remaining = null;
    this.due = win.performance.now() + delay;
    this.timer = win.setTimeout(() => {
      this.timer = null;
      this.update();
      this.play();
    }, delay);
  }
  chooseBlinds() {
    // Random choice, with at most two passes of one kind in a row.
    const mode = this.repeat >= 2 ? !this.lastMode : Math.random() < 0.5;
    this.repeat = mode === this.lastMode ? this.repeat + 1 : 1;
    this.lastMode = mode;
    return mode;
  }
  play(blinds) {
    const s = this.scene;
    if (
      !this.visible() ||
      this.pass ||
      s.wrap.classList.contains("is-screenshotting")
    )
      return;
    blinds ??= this.chooseBlinds();
    const pass = new HeadlightProjection(s, blinds);
    if (!pass.mount()) return;
    this.pass = pass;
    const start = s.win.performance.now();
    const length = varyMs(blinds ? 3920 : 4580, 320);
    const interval = 1000 / (s.mobile ? 24 : 34);
    let last = -Infinity;
    const draw = (now) => {
      if (this.pass !== pass) return;
      this.frame = null;
      const t = (now - start) / length;
      if (
        t >= 1 ||
        s.doc.hidden ||
        s.wrap.classList.contains("is-screenshotting")
      ) {
        this.stop();
        return;
      }
      if (now - last >= interval && t > 0) {
        try {
          if (pass.dirty || s.wrap.classList.contains("mod-animating"))
            pass.stamp();
          pass.render(t);
        } catch (error) {
          // A lost drawing context must not leave the last frame on the board.
          this.stop();
          console.warn("Noir Board — interrupted headlight animation", error);
          return;
        }
        last = now;
      }
      this.frame = s.win.requestAnimationFrame(draw);
    };
    this.frame = s.win.requestAnimationFrame(draw);
  }
  stop() {
    if (this.frame !== null) this.scene.win.cancelAnimationFrame(this.frame);
    this.frame = null;
    this.pass?.remove();
    this.pass = null;
  }
}

const headlightRamp = function (x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const headlightFalloff = function (radius) {
  const t = Math.max(0, 1 - radius * 0.36);
  return t * t * t;
};
const headlightSquare = (x) => x * x;
class HeadlightProjection {
  constructor(scene, blinds) {
    this.scene = scene;
    this.blinds = blinds;
    this.reverse = Math.random() < 0.3;
    this.bias = (Math.random() - 0.5) * 0.11;
    this.dirty = true;
  }
  mount() {
    const { doc, wrap, foreground, mobile } = this.scene;
    const w = wrap.clientWidth,
      h = wrap.clientHeight;
    this.upright = w / h < 0.92;
    // Keep the frame cost bounded even on Retina displays and tablets.
    const step = Math.max(
      3,
      w / 480,
      h / 444,
      Math.sqrt((w * h) / (mobile ? 64000 : 153600)),
    );
    const W = (this.width = Math.max(1, Math.round(w / step)));
    const H = (this.height = Math.max(1, Math.round(h / step)));
    const layer = (name) => {
      const el = doc.createElement("canvas");
      el.className = name;
      el.setAttribute("aria-hidden", "true");
      el.width = W;
      el.height = H;
      return el;
    };
    this.beam = layer("nb-headlights");
    this.glow = layer("nb-headlight-glow");
    this.mask = layer("nb-light-mask").getContext("2d", {
      willReadFrequently: true,
    });
    this.outer = this.beam.getContext("2d");
    this.inner = this.glow.getContext("2d");
    if (!this.mask || !this.inner || !this.outer) return false;
    this.mist = this.outer.createImageData(W, H);
    this.lit = this.inner.createImageData(W, H);
    this.tone = new Float32Array(W * H);
    this.coverage = new Float32Array(W * H);
    const ordered = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const gen = randomStream(29093);
    this.stars = Array.from(
      { length: Math.min(104, Math.floor((W * H) / 1150)) },
      () => [gen() * W, gen() * H, gen() * 6.28, gen()],
    );
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        this.tone[y * W + x] =
          (ordered[(y % 4) * 4 + (x % 4)] - 7.5) / 16 + (gen() - 0.5) * 0.19;
      }
    // Same stacking level as the foreground, but behind the lamp and smoke.
    wrap.insertBefore(this.glow, foreground);
    wrap.insertBefore(this.beam, foreground);
    return true;
  }
  remove() {
    this.glow.remove();
    this.beam.remove();
  }
  stamp() {
    // Project only geometry into a material mask. No note content or image
    // pixels are read. Reuse it until the board moves or its layout changes.
    const { scene: s, width: W, height: H, mask } = this;
    const view = s.wrap.getBoundingClientRect();
    const sx = W / Math.max(1, view.width),
      sy = H / Math.max(1, view.height);
    mask.clearRect(0, 0, W, H);
    const items = Array.from(s.papers.keys());
    items.sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex));
    for (const node of items) {
      const r = node.getBoundingClientRect();
      if (
        !r.width ||
        !r.height ||
        r.right < view.left ||
        r.left > view.right ||
        r.bottom < view.top ||
        r.top > view.bottom
      )
        continue;
      const w = r.width * sx,
        h = r.height * sy;
      mask.save();
      mask.translate(
        (r.left - view.left) * sx + w / 2,
        (r.top - view.top) * sy + h / 2,
      );
      if (
        s.settings.tilt &&
        !node.matches(
          '.is-selected,.is-editing,.is-focused,.is-dragging,[data-nb-tiny="yes"]',
        )
      ) {
        mask.rotate(
          ((parseFloat(node.style.getPropertyValue("--nb-tilt")) || 0) *
            Math.PI) /
            180,
        );
      }
      mask.fillStyle = node.dataset.nbPaper === "photo" ? "#00ff00" : "#ff0000";
      mask.fillRect(-w / 2, -h / 2, w, h);
      mask.restore();
    }
    this.materials = mask.getImageData(0, 0, W, H).data;
    this.metal = [];
    for (const wire of s.wires.values()) {
      for (let j = 0; j < 2; j++) {
        const pin = wire.parts[j];
        if (pin.hidden) continue;
        const r = pin.getBoundingClientRect();
        const x = Math.round((r.left - view.left) * sx);
        const y = Math.round((r.top - view.top) * sy) - 1;
        if (x >= 0 && y >= 0 && x < W && y < H) this.metal.push([x, y]);
      }
    }
    this.dirty = false;
  }
  render(t) {
    const {
      scene,
      width: W,
      height: H,
      blinds: blind,
      reverse,
      bias,
      outer,
      inner,
      mist,
      lit,
      tone,
      coverage,
      materials,
      metal,
      stars,
    } = this;
    const { settings } = scene;
    const upright = this.upright;
    const mono = settings.theme === "monochrome";
    const power = settings.lamp ? 1 : 1.13;
    const smooth = headlightRamp,
      bell = headlightFalloff,
      sq = headlightSquare;
    const sweep = blind ? t : Math.min(1, t / 0.84);
    // A pair of wide cones, with parallax between the light and window frame.
    const path = sweep - 0.042 * Math.sin(Math.PI * 2 * sweep);
    const center = blind ? -0.33 + 1.66 * path : 1.4 - 1.82 * path;
    const envelope = smooth(sweep / 0.22) * smooth((1 - sweep) / 0.21);
    const stop =
      blind || mono ? 0 : smooth((t - 0.53) / 0.22) * smooth((1 - t) / 0.18);
    const redCenter = 1.38 - (1.83 * (t - 0.49)) / 0.51;
    const rise =
      0.57 - 0.15 * Math.sin(path * 3.35) + 0.12 * (path - 0.5) + bias;
    const lift = 0.56 + Math.cos(path * 4.6 - 0.82) * 0.12 + bias;
    const split =
      (blind ? 0.074 : 0.099) * (0.88 + 0.21 * Math.sin(sweep * Math.PI));
    const beamHue = mono
      ? [242, 242, 242]
      : blind
        ? [157, 211, 255]
        : [255, 181, 99];
    const hotHue = mono
      ? [255, 255, 255]
      : blind
        ? [197, 231, 255]
        : [255, 222, 140];
    const A = mist.data,
      B = lit.data;
    const offX = Math.round((0.5 - center) * (reverse ? -1 : 1) * 5),
      offY = 3;
    const slant = upright ? 0.2 : 0.44;
    const paneShift = 0.11 * (0.5 - sweep);
    const drift = 0.062 * (sweep - 0.5) + bias * 0.44;
    const tilt = blind ? 0.21 : -0.16;
    const pScale = upright ? 0.72 : 1;
    const width = 0.088 + 0.029 * Math.sin(Math.PI * sweep);
    for (let y = 0; y < H; y++) {
      const v = y / H,
        mid = v - 0.5;
      const axis = center + mid * tilt;
      const axle = redCenter + mid * tilt;
      const columns = mid * (blind ? -0.135 : 0.124) + paneShift;
      const track = y * W;
      for (let x = 0; x < W; x++) {
        const i = track + x,
          k = i * 4;
        const u = reverse ? 1 - x / W : x / W;
        const du = u - axis;
        const ink = materials[k] > 127,
          photo = materials[k + 1] > 127;
        const raised = ink || photo;
        let core = 0,
          spill = 0,
          red = 0;
        if (blind) {
          const q =
            (v + (u - 0.5) * slant + drift + (raised ? 0.003 : 0)) *
              (upright ? 13 : 9.55) +
            10.12;
          const edge = Math.abs(q - Math.floor(q) - 0.5);
          const slat = 1 - smooth((edge - 0.195) / 0.126);
          const jamb =
            0.12 +
            0.88 * smooth((Math.abs(u + columns - 0.39) - 0.009) / 0.026);
          const cord =
            0.5 + 0.5 * smooth((Math.abs(u + columns - 0.682) - 0.001) / 0.005);
          const dv = (v - rise + du * slant * 0.7) * pScale;
          const d0 = sq((du - split) / 0.147) + sq((dv + 0.024) / 0.217);
          const d1 = sq((du + split) / 0.142) + sq((dv - 0.03) / 0.205);
          const wash = bell(sq(du / 0.345) + sq(dv / 0.39));
          const twin = 0.91 * bell(d0) + 0.82 * bell(d1);
          const aperture =
            smooth((q - 10.14) / 0.65) *
            smooth((10 + (upright ? 13 : 9.4) - q) / 0.8);
          core = (0.39 * wash + 0.74 * twin) * slat * jamb * cord * aperture;
          spill = wash * 0.113 + core * 0.066;
        } else {
          const pane = u + columns + (raised ? 0.004 : 0);
          const line =
            v + 0.17 * (u - 0.5) - 0.048 * (sweep - 0.5) + (raised ? 0.003 : 0);
          const bar = smooth((Math.abs(pane - 0.57) - 0.009) / 0.038);
          const cross = smooth((Math.abs(line - 0.337) - 0.008) / 0.034);
          const side =
            smooth((pane + 0.045) / 0.064) * smooth((1.06 - pane) / 0.091);
          const aperture =
            (0.115 + 0.885 * cross * bar) *
            side *
            smooth((0.962 - line) / 0.09) *
            smooth((line - 0.046) / 0.095);
          const dx = du;
          const dy = (v - lift + dx * 0.167) * pScale;
          const pair =
            bell(sq((dx - split) / width) + sq((dy + 0.021) / 0.211)) +
            0.9 * bell(sq((dx + split) / width) + sq((dy - 0.017) / 0.212));
          const wash = bell(sq(dx / 0.358) + sq(dy / 0.343));
          core = (pair * 0.7 + wash * 0.42) * aperture;
          spill = wash * 0.155 + pair * 0.029;
          if (stop > 0)
            red =
              stop *
              aperture *
              0.61 *
              bell(
                sq((u - axle) / 0.265) +
                  sq(((v - 0.52 + (u - axle) * 0.21) * pScale) / 0.198),
              );
        }
        const cast =
          !raised &&
          y + offY < H &&
          x - offX >= 0 &&
          x - offX < W &&
          materials[(i + offY * W - offX) * 4 + 3] > 120
            ? 0.26
            : 1;
        const ray = (core * cast + spill) * envelope;
        const light = (ray + red * cast) * power;
        coverage[i] = light;
        if (light < 0.006) {
          A[k + 3] = 0;
          B[k + 3] = 0;
          continue;
        }
        const tail = red > 0 ? (red * cast) / (ray + red * cast + 0.0001) : 0;
        const broad = Math.min(
          1,
          Math.max(0, Math.floor(light * 30 + tone[i] * 0.87 + 0.5) / 30),
        );
        // Ink gets its contrast from reflected light. Glossy photographs
        // catch more of the window itself than the matte paper beside them.
        A[k] = beamHue[0] + (255 - beamHue[0]) * tail;
        A[k + 1] = beamHue[1] + (63 - beamHue[1]) * tail;
        A[k + 2] = beamHue[2] + (31 - beamHue[2]) * tail;
        A[k + 3] = broad * (ink ? 34 : photo ? 88 : 98);
        B[k] = hotHue[0] + (255 - hotHue[0]) * tail;
        B[k + 1] = hotHue[1] + (98 - hotHue[1]) * tail;
        B[k + 2] = hotHue[2] + (71 - hotHue[2]) * tail;
        B[k + 3] = broad * (ink ? 145 : 139);
      }
    }
    inner.putImageData(lit, 0, 0);
    outer.putImageData(mist, 0, 0);
    // Glints on real pin positions, then motes in the light path.
    outer.fillStyle = mono ? "#fff" : blind ? "#f2fcff" : "#fff6ce";
    for (const [x, y] of metal) {
      const l = coverage[y * W + x] || 0;
      const dx = Math.abs((reverse ? 1 - x / W : x / W) - center);
      const glint = bell(sq((dx - split) / 0.035)) * l;
      if (l < 0.1) continue;
      outer.globalAlpha = clamp(l * 0.69);
      outer.fillRect(x - 1, y, 2, 1);
      if (glint > 0.18) {
        outer.globalAlpha = clamp(glint * 0.77);
        outer.fillRect(x - 2, y, 5, 1);
        outer.fillRect(x, y - 2, 1, 5);
      }
    }
    if (settings.dust)
      for (const [a, b, phase, size] of stars) {
        const x = Math.floor(a + Math.sin(phase + t * 2.7) * 3),
          y = Math.floor(b - t * (2 + size * 5));
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const l = coverage[y * W + x] || 0;
        if (l < 0.115) continue;
        outer.globalAlpha = clamp(l * (0.34 + size * 0.66));
        outer.fillRect(x, y, size > 0.89 ? 2 : 1, 1);
      }
    outer.globalAlpha = 1;
  }
}
