// One static 1:2 sprite per wisp. Motion and intervals belong to the stylesheet.
const drawSmoke = function (canvas, variant = 0) {
  const width = (canvas.width = 65);
  const height = (canvas.height = 130);
  const g = canvas.getContext("2d");
  if (!g) return;
  const image = g.createImageData(width, height);
  const density = new Float32Array(width * height);

  // Knots run upwards from the bottom rim: x, height, spread, opacity.
  // Interpolate the width as well as the bend so the ribbon turns edge-on.
  const blend = (a, b, c, d, t) =>
    b +
    t *
      0.5 *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const ribbon = (knots) => {
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i - 2] || knots[0];
      const b = knots[i - 1];
      const c = knots[i];
      const d = knots[i + 1] || c;
      const steps = Math.ceil(2 * Math.hypot(c[0] - b[0], c[1] - b[1]));
      for (let j = 0; j < steps; j++) {
        const sample = (k) => blend(a[k], b[k], c[k], d[k], j / steps);
        const x = sample(0);
        const y = sample(1);
        // Broaden at the base, then split into softer curls near the top.
        const radius = 3.2 + sample(2) * 1.55 + 3.5 * Math.max(0, 1 - y / 58);
        const alpha = sample(3);
        const spread = Math.ceil(radius * 1.8);
        for (
          let v = Math.max(0, Math.floor(y) - spread);
          v <= Math.min(height - 1, y + spread);
          v++
        ) {
          const row = (height - v - 1) * width;
          for (
            let u = Math.max(0, Math.floor(x) - spread);
            u <= Math.min(width - 1, x + spread);
            u++
          ) {
            const r = ((u - x) ** 2 + (v - y) ** 2) / (radius * radius);
            if (r >= 3) continue;
            const haze = 0.72 * Math.exp(-r) + 0.28 * Math.exp(-r * 5);
            density[row + u] = Math.max(density[row + u], alpha * haze);
          }
        }
      }
    }
  };

  const side = variant === 1 ? -1 : 1;
  ribbon([
    [24, -4, 1.5, 0.28],
    [26, 10, 2.4, 0.31],
    [32 - side * 10, 28, 4, 0.29],
    [32 - side * 14, 37, 2, 0.21],
    [32 - side * 6, 43, 3.5, 0.26],
    [32 + side * 8, 41, 2, 0.18],
    [32 + side * 13, 30, 2.5, 0.09],
    [40, 25, 1.4, 0],
  ]);
  ribbon([
    [41, -5, 1, 0.25],
    [43, 10, 2.5, 0.29],
    [40, 19, 3, 0.24],
    [32 + side * 17, 33, 2.4, 0.27],
    [32 + side * 20, 45, 2, 0.19],
    [32 + side * 14, 56, 4.5, 0.21],
    [29, 66, 2, 0.04],
    [26, 77, 3, 0],
  ]);
  if (variant === 1) {
    ribbon([
      [32, -2, 1.5, 0.65],
      [30, 12, 1.7, 0.54],
      [28, 23, 2.4, 0.53],
      [31, 33, 2.9, 0.46],
      [42, 45, 2, 0.55],
      [45, 52, 4, 0.42],
      [42, 58, 5, 0.32],
      [31, 64, 3.5, 0.39],
      [27, 70, 2.4, 0.37],
      [33, 77, 5, 0.28],
      [47, 84, 7, 0.25],
      [53, 92, 4, 0.27],
      [50, 100, 4.5, 0.25],
      [37, 108, 6, 0.24],
      [23, 112, 9, 0.19],
      [17, 122, 7, 0.12],
      [26, 134, 5, 0],
    ]);
    ribbon([
      [32, 32, 2, 0],
      [36, 42, 2, 0.25],
      [34, 51, 4, 0.18],
      [21, 64, 6, 0.27],
      [19, 74, 3, 0.26],
      [27, 82, 2, 0.19],
      [36, 87, 4, 0.14],
      [37, 94, 2, 0.22],
      [31, 97, 3, 0.13],
      [29, 92, 3, 0],
    ]);
    ribbon([
      [19, 61, 4, 0],
      [14, 75, 5, 0.13],
      [22, 87, 3, 0.17],
      [26, 96, 7, 0.14],
      [22, 104, 3, 0.14],
      [9, 115, 3, 0],
    ]);
  } else {
    ribbon([
      [32, -2, 1.5, 0.65],
      [31, 12, 1.8, 0.54],
      [34, 23, 2.5, 0.5],
      [40, 38, 2, 0.55],
      [38, 46, 3.5, 0.43],
      [26, 55, 5, 0.35],
      [19, 65, 3, 0.43],
      [20, 75, 4.3, 0.34],
      [29, 82, 6, 0.28],
      [39, 85, 3, 0.32],
      [45, 89, 2.5, 0.33],
      [46, 96, 5, 0.24],
      [38, 105, 7, 0.22],
      [32, 115, 4, 0.19],
      [35, 126, 6, 0.11],
      [45, 135, 5, 0],
    ]);
    ribbon([
      [39, 44, 2, 0],
      [32, 55, 2.5, 0.29],
      [29, 62, 4, 0.22],
      [34, 68, 6, 0.19],
      [46, 75, 4, 0.24],
      [51, 85, 3, 0.18],
      [49, 94, 4, 0.15],
      [40, 101, 2, 0],
    ]);
    ribbon([
      [34, 79, 3, 0],
      [22, 82, 4, 0.2],
      [15, 77, 2, 0.17],
      [11, 80, 3, 0.19],
      [14, 89, 5, 0.14],
      [29, 99, 6, 0.13],
      [40, 109, 3, 0.17],
      [42, 118, 5, 0.14],
      [36, 127, 3, 0],
    ]);
  }

  // A subtle ordered dither breaks the last thin veil into isolated pixels.
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let i = 0; i < density.length; i++) {
    if (!density[i]) continue;
    const y = Math.floor(i / width);
    const x = i % width;
    const fade = Math.min(1, y / 30, x / 8, (width - 1 - x) / 8);
    const dither = bayer[((i % width) % 4) + (y % 4) * 4] / 16;
    const value = Math.floor(density[i] * fade * 11 + dither) / 11;
    const p = i * 4;
    image.data[p] = 181 + 111 * value;
    image.data[p + 1] = 204 + 65 * value;
    image.data[p + 2] = 224 + 41 * value;
    image.data[p + 3] = 255 * value;
  }
  g.putImageData(image, 0, 0);
};
