// Fixed low-resolution scene. Only regenerated on resize or settings changes.
const paintBoard = function (
  c,
  width,
  height,
  bulb,
  strength,
  lampX,
  theme = "amber",
) {
  const lit = strength > 0;
  const silver = theme === "monochrome";
  const blue = theme === "midnight";
  const size = Math.max(2, width / 1000, height / 620);
  // A pane may briefly be just one CSS pixel wide or tall while being split.
  const W = (c.width = Math.max(1, Math.round(width / size))),
    H = (c.height = Math.max(1, Math.round(height / size)));
  const g = c.getContext("2d", { alpha: false });
  if (!g) throw new Error("Noir Board requires a 2D canvas context.");
  const rand = randomStream(79997);
  const im = g.createImageData(W, H),
    a = im.data;
  const f = Math.min(11, Math.floor(Math.min(W, H) / 18));
  const rough = new Float32Array(W * H);
  const put = (x, y, v) => {
    if (x >= 0 && x < W && y >= 0 && y < H) rough[y * W + x] += v;
  };
  // Broken cork flakes. Small clusters with an angled glint along one rim.
  for (let n = 0; n < (W * H) / 6; n++) {
    const x = Math.floor(rand() * W),
      y = Math.floor(rand() * H);
    const l = 1 + Math.floor(rand() * rand() * 5),
      v = rand() < 0.52 ? -rand() * 0.28 : rand() * 0.2;
    const dy = rand() - 0.5;
    for (let i = 0; i < l; i++) {
      const row = y + Math.round(i * dy);
      put(x + i, row, v);
      if (rand() < 0.48) put(x + i, row + 1, -v * 0.39);
    }
  }
  for (let n = 0; n < (W * H) / 950; n++) {
    const x = Math.floor(rand() * W),
      y = Math.floor(rand() * H);
    put(x, y, -0.55);
    put(x + 1, y, -0.3);
    put(x, y + 1, 0.28);
    if (rand() > 0.74) {
      put(x - 1, y, -0.18);
      put(x + 1, y + 1, 0.19);
    }
  }
  const shade = [
    0, -0.045, 0.025, -0.02, 0.04, -0.01, 0.035, -0.03, 0.012, -0.025, 0.004,
    -0.05, 0.05, -0.015, 0.026, -0.036,
  ];
  const levels = [-29, -12, 24, 7, -4, -12, 11, 29, -5, -19, 8];
  const coneOrigin = bulb / size;
  for (let y = 0; y < H; y++) {
    const v = y / H,
      depth = (y - coneOrigin) / H;
    const cloudOffset = Math.sin(y * 0.08),
      aperture = clamp((depth + 0.012) * 100),
      fade = clamp(1 - depth * 2);
    const radius = coneOrigin * 1.35 + Math.max(0, depth) * W * 0.68;
    const penumbra = 3 + Math.max(0, depth) * W * 0.068;
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4,
        u = x / W - 0.5,
        dist = Math.abs(x - lampX / size);
      const d = Math.min(x, W - 1 - x, y, H - 1 - y);
      const noise = rand(),
        dither = shade[(y % 4) * 4 + (x % 4)];
      let r, b, gr;
      if (d < f) {
        const along = Math.min(y, H - y - 1) === d ? x : y;
        const grain = Math.floor(2 * Math.sin(along / 37 + d) + noise * 3) * 3;
        const tone = (levels[d] + grain) * (1 - 0.3 * Math.abs(u));
        const seam = d === 0 || d === f - 1;
        if (silver) {
          r = gr = b = seam ? 12 : 42 + tone * 0.78;
        } else if (blue) {
          r = seam ? 6 : 21 + tone * 0.49;
          gr = seam ? 12 : 35 + tone * 0.71;
          b = seam ? 22 : 49 + tone * 0.79;
        } else {
          r = seam ? 22 : 62 + tone;
          gr = seam ? 14 : 32 + tone * 0.61;
          b = seam ? 18 : 27 + tone * 0.32;
        }
      } else {
        const cloud =
          Math.sin(x * 0.061 + cloudOffset) +
          Math.sin(x * 0.025 - y * 0.048) +
          Math.sin(y * 0.18 + x * 0.046) * 0.5;
        const grain =
          1 + (noise - 0.5) * 0.21 + rough[y * W + x] + cloud * 0.023;
        const falloff = clamp(
          1.09 - u * u * 2.35 - (v - 0.4) * (v - 0.4) * 1.02,
        );
        const edge = clamp((d - f) / 9, 0.2, 1);
        // The unlit scene depends only on the room, never the bulb position.
        let pool = 0;
        let light = (0.085 + 0.255 * falloff) * edge;
        if (lit) {
          const mid = Math.exp(
            -(((dist / W) * 2.5) ** 2 + ((v - 0.41) * 1.75) ** 2),
          );
          pool = Math.exp(
            -(((dist / W) * 4.05) ** 2 + ((v - 0.18) * 3.65) ** 2),
          );
          // Dithered cone edges keep the light in the sprite palette.
          const cone =
            clamp(0.5 + (radius - dist) / penumbra + dither * 2.2) * aperture;
          const ray = fade
            ? 1 + 0.07 * Math.sin((dist / (radius + 1)) * 28) * fade
            : 1;
          light =
            (0.105 +
              0.33 * falloff +
              0.115 * mid +
              strength *
                (0.21 * pool + 0.19 * mid + cone * ray * (0.4 - 0.26 * v))) *
            edge;
        }
        const blinds = v + 0.44 * u;
        if (u < -0.11 && blinds < 0.5 && (blinds * 10 + 8) % 1 < 0.47)
          light *=
            1 - 0.32 * clamp((-u - 0.11) * 4) * clamp((0.55 - blinds) * 4);
        light = Math.round((light + dither * 0.58) * 29) / 29;
        const k = light * grain;
        if (silver) {
          r = gr = b = 10 + 105 * k + 25 * pool * strength;
        } else if (blue) {
          r = 8 + 42 * k + 36 * pool * strength;
          gr = 14 + 94 * k + 33 * pool * strength;
          b = 27 + 97 * k + 28 * pool * strength;
        } else {
          r = 18 + 153 * k + 19 * pool * strength;
          gr = 13 + 83 * k + 18 * pool * strength;
          b = 20 + 32 * k + 6 * pool * strength;
        }
      }
      a[o] = r;
      a[o + 1] = gr;
      a[o + 2] = b;
      a[o + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  // Antique brass, brushed silver or aged copper hardware.
  const metal = silver
    ? [
        "#1a1a1a",
        "#191919",
        "#828282",
        "#838383",
        "#bfbfbf",
        "#2e2e2e",
        "#202020",
        "#5a5a5a",
        "#7d7d7d",
        "#a0a0a0",
        "#414141",
      ]
    : blue
      ? [
          "#17182a",
          "#1a182b",
          "#9d6952",
          "#976854",
          "#dfb285",
          "#44303a",
          "#241e2e",
          "#6f423e",
          "#915744",
          "#bc7753",
          "#4d353d",
        ]
      : [
          "#27171a",
          "#291719",
          "#bb7743",
          "#b57941",
          "#eeb96e",
          "#522925",
          "#2b1c1c",
          "#855139",
          "#ae7343",
          "#ce9353",
          "#693824",
        ];
  const rect = (x, y, w, h, color) => {
    g.fillStyle = metal[color];
    g.fillRect(x, y, w, h);
  };
  const screw = (x, y) => {
    rect(x - 2, y - 1, 5, 4, 0);
    rect(x - 1, y - 2, 3, 6, 1);
    rect(x - 1, y - 2, 3, 4, 2);
    rect(x - 2, y - 1, 5, 2, 3);
    rect(x - 1, y - 2, 2, 1, 4);
    rect(x - 1, y, 3, 1, 5);
  };
  if (f >= 7) {
    const t = Math.floor(f / 2);
    for (const ax of [1, -1])
      for (const ay of [1, -1]) {
        g.save();
        g.translate(ax < 0 ? W : 0, ay < 0 ? H : 0);
        g.scale(ax, ay);
        for (let j = 0; j < 2; j++) {
          rect(2, 2, 22, f - 2, 6);
          rect(2, 2, 21, f - 3, 7);
          rect(3, 3, 19, f - 6, 8);
          rect(2, 2, 21, 1, 9);
          rect(13, f - 3, 8, 1, 10);
          screw(18, t);
          g.transform(0, 1, 1, 0, 0, 0);
        }
        screw(t, t);
        g.restore();
      }
    for (const y of [t, H - 1 - t])
      for (const x of [Math.floor(W * 0.24), Math.floor(W * 0.76)]) screw(x, y);
  }
};

// Reusable pixel sprites and a transparent fibre texture, generated once per window.
const spriteCache = new WeakMap();
const sprites = function (doc) {
  if (spriteCache.has(doc)) return spriteCache.get(doc);
  const c = doc.createElement("canvas"),
    g = c.getContext("2d");
  if (!g) throw new Error("Noir Board requires a 2D canvas context.");
  const url = () => 'url("' + c.toDataURL("image/png") + '")';
  const rand = randomStream(884);
  c.width = 112;
  c.height = 100;
  for (let i = 0; i < 2500; i++) {
    g.fillStyle =
      rand() < 0.6 ? "rgba(108,55,26,.065)" : "rgba(255,255,235,.16)";
    g.fillRect(
      Math.floor(rand() * 112),
      Math.floor(rand() * 100),
      rand() < 0.09 ? 3 : 1,
      1,
    );
  }
  const result = { paper: url() };
  function sprite(lines, palette) {
    c.width = Math.max(...lines.map((s) => s.length));
    c.height = lines.length;
    lines.forEach((s, y) =>
      [...s].forEach((ch, x) => {
        if (palette[ch]) {
          g.fillStyle = palette[ch];
          g.fillRect(x, y, 1, 1);
        }
      }),
    );
    return url();
  }
  const pin = [
    "    oooo     ",
    "  ookhhhko   ",
    " okhhwvvvro  ",
    " ohwwwvvvrdo ",
    " ohwwvvvvrdo ",
    " ohvvvvrmrdo ",
    " okvvvrmmdos ",
    "  orrrmddoss ",
    "   odddooss  ",
    "    oossos   ",
    "    iasss    ",
    "   issss     ",
    "  os         ",
  ];
  const common = {
    o: "#35151b",
    s: "#37161166",
    i: "#f3d9a1",
    a: "#6f6455",
    w: "#fff0c1",
  };
  result.red = sprite(pin, {
    ...common,
    k: "#fc6552",
    h: "#ff9a64",
    v: "#eb382e",
    r: "#b91f25",
    m: "#961021",
    d: "#6e0e1e",
  });
  result.gold = sprite(pin, {
    ...common,
    k: "#ffde7f",
    h: "#ffe178",
    v: "#dc9537",
    r: "#be6420",
    m: "#964419",
    d: "#5c2419",
  });
  result.blue = sprite(pin, {
    ...common,
    k: "#5fa7ab",
    h: "#bbe3d8",
    v: "#338587",
    r: "#216374",
    m: "#1c465a",
    d: "#172c3c",
  });
  result.clip = sprite(
    [
      "   ooooo   ",
      "  ohhhhoo  ",
      " ohodddoho ",
      " ohd   dho ",
      " ohd   dho ",
      " ohd   dho ",
      " ohdooddho ",
      " ohdoho ho ",
      " ohdoho ho ",
      " ohdoho ho ",
      " ohdoho ho ",
      " ohdoho ho ",
      " ohdoho ho ",
      " ohdoho ho ",
      " ohdoho oo ",
      " ohdoho    ",
      " ohdoho    ",
      " ohdoho    ",
      " ohdoho    ",
      " ohhhod    ",
      "  ooood    ",
    ],
    { h: "#edd69b", o: "#795337", d: "#401d174d" },
  );
  spriteCache.set(doc, result);
  return result;
};
