const drawLamp = function (canvas, theme = "amber", lit = true) {
  canvas.width = 132;
  canvas.height = 52;
  const g = canvas.getContext("2d");
  if (!g) return;
  const silver = theme === "monochrome";
  const blue = theme === "midnight";
  // The enamel catches light from the window. Only the reflector and globe
  // change colour with the bulb, so the copper fittings stay warm at night.
  const enamel = silver
    ? [
        "#0b0b0b",
        "#1a1a1a",
        "#292929",
        "#404040",
        "#5a5a5a",
        "#777777",
        "#ababab",
        "#dedede",
      ]
    : blue
      ? [
          "#080e20",
          "#111f34",
          "#122f48",
          "#174663",
          "#206589",
          "#398eb0",
          "#78bacf",
          "#c5e8e9",
        ]
      : [
          "#10131e",
          "#14232b",
          "#113537",
          "#16504c",
          "#217266",
          "#379083",
          "#73b5a0",
          "#c0dbb3",
        ];
  const metal = silver
    ? ["#343434", "#606060", "#979797", "#cccccc", "#e7e7e7"]
    : blue
      ? ["#452e37", "#8d5143", "#bf7e57", "#f7b578", "#ffe4b2"]
      : ["#502c26", "#99512b", "#d28b39", "#ffc45c", "#ffe68c"];
  const [ink, cold, dark, pine, jade, sea, sheen, glint] = enamel;
  const [umber, copper, brass, sun, honey] = metal;
  const glow = silver
    ? [umber, copper, brass, sun, honey, "#f7f7f7", "#ffffff"]
    : blue
      ? [
          "#152f44",
          "#31576d",
          "#548fa7",
          "#78c8dd",
          "#9de1ed",
          "#cdf9ff",
          "#e8ffff",
        ]
      : [umber, copper, brass, sun, honey, "#fff8c4", "#ffffed"];
  const [rim, recess, lip, edge, shine, ivory, hot] = lit
    ? glow
    : [ink, cold, dark, cold, dark, ink, cold];
  const box = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const bar = (y, r, color, h = 1) => box(66 - r, y, 2 * r, h, color);
  const lens = (top, widths, color) =>
    widths.forEach((r, i) => bar(top + i, r, color));

  // Braided flex, brass strain relief and stepped socket.
  bar(0, 3, ink, 7);
  for (let y = -1; y < 5; y += 3) {
    box(64, y, 2, 1, silver ? "#5d5d5d" : "#59605a");
    box(65, y + 1, 2, 1, silver ? "#3d3d3d" : "#393d3f");
  }
  const collar = (y, r, h) => {
    bar(y, r, ink, h + 2);
    bar(y + 1, r - 1, umber, h);
    bar(y + 1, r - 3, copper, h);
    box(67 - r, y + 1, r, h, brass);
    box(68 - r, y + 1, 2, h, sun);
    box(69 - r, y + 1, r - 2, 1, honey);
    box(65 + r, y + 1, 1, h, brass);
  };
  collar(4, 6, 2);
  bar(7, 9, ink, 6);
  bar(8, 8, cold, 4);
  box(59, 8, 7, 4, pine);
  box(60, 8, 2, 4, sea);
  for (let x = 62; x < 74; x += 3) box(x, 8, 1, 4, dark);
  collar(11, 12, 2);

  // The hand-cut profile tightens at the shoulder before flaring at the lip.
  const profile = [
    16, 19, 21, 23, 24, 25, 27, 30, 34, 38, 42, 46, 49, 52, 54, 56, 58, 60, 61,
    62, 62, 62,
  ];
  profile.forEach((r, i) => {
    const y = 14 + i;
    bar(y, r, ink);
    if (!i) return;
    const h = Math.min(r - 1, profile[i - 1]);
    bar(y, h, cold);
    box(66 - h, y, Math.ceil(h * 1.22), 1, pine);
    box(66 - Math.floor(h * 0.12), y, Math.round(h * 0.68), 1, dark);
    box(66 - Math.floor(h * 0.81), y, Math.round(h * 0.47), 1, jade);
    const reverse = 66 + Math.floor(h * 0.75);
    box(reverse, y, Math.floor(h * 0.17), 1, dark);
    box(66 - h, y, 2, 1, sea);
    box(65 + h, y, Math.max(1, r - h), 1, i < 10 ? pine : copper);
  });
  // Broken reflection of a high window in the enamel.
  const stripes = [
    [52, 60, 66],
    [50, 56, 67],
    [48, 52, 65],
    [47, 50, 62],
    [46, 48, 60],
    [44, 46, 59],
    [41, 44, 58],
    [38, 42, 57],
    [34, 39, 55],
    [30, 35, 53],
    [26, 31, 51],
    [23, 28, 49],
    [20, 24, 46],
    [18, 21, 42],
    [17, 19, 36],
    [16, 18, 29],
  ];
  stripes.forEach(([a, b, c], i) => {
    const y = 15 + i;
    box(a, y, c - a, 1, sea);
    box(a, y, b - a, 1, sheen);
    if (i > 6 && i < 12) box(b + 2, y, 4, 1, sheen);
    if (i > 2 && i < 13) box(c - 6, y, 2, 1, jade);
  });
  box(53, 15, 7, 1, glint);
  box(50, 16, 5, 1, glint);
  box(48, 17, 3, 1, glint);
  box(34, 23, 4, 1, glint);
  box(30, 24, 5, 1, glint);
  box(26, 25, 3, 1, glint);
  box(71, 16, 10, 1, jade);
  box(78, 17, 6, 1, pine);
  box(82, 18, 3, 1, pine);
  for (const [x, y] of [
    [47, 22],
    [82, 22],
  ]) {
    box(x, y, 3, 3, cold);
    box(x, y, 2, 2, copper);
    box(x, y, 2, 1, brass);
    box(x, y, 1, 1, honey);
  }
  // Shallow ridge and rolled, backlit edge.
  lens(
    27,
    [20, 33, 43, 50, 55, 59, 61, 63, 64, 64, 63, 61, 58, 53, 46, 37, 24],
    ink,
  );
  lens(28, [20, 32, 42, 50, 55, 59, 62, 63, 63, 62, 60, 56, 51, 43, 32], pine);
  lens(29, [26, 39, 47, 53, 58, 61, 62, 62, 61, 59, 55, 50, 42, 31], dark);
  for (const [x, y, w] of [
    [5, 34, 3],
    [8, 33, 4],
    [12, 32, 5],
    [17, 31, 7],
    [24, 30, 10],
    [34, 29, 12],
    [46, 28, 17],
  ]) {
    box(x, y, w, 1, sheen);
    box(x + 1, y, w - 1, 1, sea);
    box(132 - x - w, y, w, 1, copper);
    box(132 - x - w, y, w - 1, 1, brass);
    box(132 - x - w, y - 1, w, 1, ink);
  }
  lens(30, [22, 35, 45, 52, 56, 59, 60, 59, 57, 51, 44, 31], rim);
  lens(31, [26, 39, 48, 54, 57, 58, 57, 53, 48, 38, 23], recess);
  lens(32, [28, 40, 49, 54, 56, 55, 51, 44, 33, 17], lip);
  lens(33, [28, 41, 49, 53, 51, 46, 39, 27], edge);
  lens(33, [13, 25, 33, 40, 42, 37, 28, 17], shine);
  lens(34, [14, 21, 25, 23, 22, 18, 12], ivory);
  for (const [x, y, w] of [
    [8, 37, 4],
    [12, 38, 5],
    [17, 39, 7],
    [24, 40, 9],
    [33, 41, 12],
    [45, 42, 21],
  ]) {
    box(x, y, w, 1, edge);
    box(132 - x - w, y, w, 1, edge);
    box(x + 1, y, w - 1, 1, shine);
  }

  // Incandescent globe. Leave the external glow to the lighting layer.
  lens(34, [6, 8, 9, 10, 10, 10, 10, 10, 9, 9, 8, 7, 5, 3], lit ? lip : ink);
  if (lit) {
    lens(34, [6, 8, 9, 10, 10, 10, 10, 10, 9, 8, 7, 6, 4], edge);
    lens(34, [6, 8, 9, 10, 10, 10, 10, 9, 8, 7, 6, 4], shine);
    lens(34, [6, 8, 9, 9, 9, 9, 8, 7, 6, 5, 3], ivory);
    lens(35, [5, 7, 8, 8, 8, 7, 6, 5, 3], hot);
  } else {
    // Smoked glass, a dark filament and a small reflection in the lower left.
    lens(35, [6, 8, 9, 9, 9, 9, 9, 8, 8, 7, 5, 3], pine);
    lens(35, [6, 8, 9, 9, 9, 9, 9, 8, 7, 5, 3], cold);
    lens(37, [5, 7, 7, 7, 6, 5, 4, 2], dark);
    box(63, 35, 1, 6, ink);
    box(68, 35, 1, 6, ink);
    box(64, 41, 4, 1, ink);
    box(58, 38, 2, 4, jade);
    box(59, 42, 2, 1, sea);
    box(60, 43, 3, 1, jade);
    box(58, 39, 1, 2, sheen);
    box(72, 40, 1, 2, pine);
  }

  // Beaded pull chain.
  box(109, 36, 2, 12, umber);
  for (let y = 36; y < 47; y += 3) {
    box(108, y, 4, 2, ink);
    box(109, y, 2, 2, copper);
    box(109, y, 1, 1, honey);
  }
  box(107, 48, 6, 3, ink);
  box(108, 47, 4, 5, ink);
  box(108, 48, 4, 2, brass);
  box(109, 50, 2, 1, copper);
  box(108, 48, 2, 1, honey);
};
