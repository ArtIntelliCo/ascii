// Santa raises a bottle to you, in the spirit of old Christmas posters.
// Everybody here is modelled from soft balls, like clay.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { clay, sculpt } from './clay';
import { TAU, mix, smooth, lit, noise, TEXT, LOOK, placeGreeting, drawGreeting, plot, fine, paintSky } from './kit';

const RED = [0.95, 0.14, 0.17], FUR = [1, 0.95, 0.83], SKIN = [1, 0.7, 0.5], BLUSH = [1, 0.5, 0.38], DARK = [0.16, 0.08, 0.07];
const GREEN = [0.12, 0.62, 0.36], GOLD = [1, 0.76, 0.28], CREAM = [0.98, 0.84, 0.58], BLUE = [0.36, 0.62, 1];
const PINK = [1, 0.48, 0.52], HAIR = [0.95, 0.7, 0.32], COLA = [0.42, 0.2, 0.12], GLASS = [0.45, 0.8, 0.62];

/** Everything in the picture at the moment t. x goes right, y up, z towards you; the picture is about 2 units tall. */
function pose(t) {
  const { parts, ball, tube, box, limb, place } = clay();

  const chuckle = Math.max(0, Math.sin(t * 0.8 - 1)) ** 6, down = (1 - smooth(0.3, 2.4, t)) * -2.2 + chuckle * 0.014 * Math.sin(t * 17);
  const toast = smooth(2.4, 3.8, t), breath = 0.012 * Math.sin(t * 1.7);

  // Coat: broad shoulders, one arm folded in front.
  ball(0.34, -0.5 + down, -0.1, 0.78 + breath, 0.5 + breath, RED, -0.12, 0.4);
  ball(0.82, -0.32 + down, 0, 0.3, 0.34, RED, 0.5, 0.3);
  limb([0.95, -0.5 + down, 0.2], [0.1, -0.62 + down, 0.42], 0.24, 0.17, 12, RED);

  // The raised arm, the hand and a plain bottle of fizzy drink.
  const hx = -0.64, hy = mix(-0.25, 0.32, toast) + down + 0.02 * Math.sin(t * 1.3) * toast;
  limb([-0.2, -0.45 + down, 0.05], [-0.66, -0.5 + down, 0.2], 0.24, 0.2, 6, RED);
  limb([-0.66, -0.5 + down, 0.2], [hx, hy - 0.36, 0.34], 0.2, 0.15, 6, RED);
  limb([hx - 0.1, hy - 0.27, 0.42], [hx + 0.1, hy - 0.27, 0.42], 0.11, 0.11, 4, FUR, { fur: 1 });
  limb([hx, hy - 0.2, 0.4], [hx - 0.02, hy - 0.05, 0.42], 0.085, 0.11, 3, SKIN);
  const bx = hx + 0.03;
  tube(bx, hy + 0.04, 0.5, 0.088, 0.17, COLA, { fizz: CREAM });
  ball(bx, hy + 0.21, 0.5, 0.088, 0.1, COLA, 0, 0.088);
  tube(bx, hy + 0.33, 0.5, 0.036, 0.1, GLASS);
  tube(bx, hy + 0.435, 0.5, 0.044, 0.02, GOLD);
  ball(bx - 0.045, hy + 0.13, 0.6, 0.012, 0.09, [0.85, 1, 0.95], 0, 0.01, { flat: 1 }); // a gleam on the glass
  for (let i = 0; i < 4; i++) ball(bx + 0.005 + 0.012 * i, hy - 0.1 + i * 0.062, 0.6, 0.095 - i * 0.004, 0.03, SKIN, -0.12, 0.05);
  ball(bx - 0.105, hy + 0.06, 0.56, 0.036, 0.11, SKIN, -0.15);

  // The head, turned towards the bottle, eyes on you.
  const head = parts.length;
  ball(0.05, 0.1, -0.12, 0.33, 0.32, FUR, -0.4, 0.22, { fur: 1 });
  ball(0, 0, 0, 0.27, 0.32, SKIN, 0, 0.27);
  ball(0.29, -0.01, 0.0, 0.045, 0.075, SKIN, -0.2, 0.04);
  for (let i = 0; i < 9; i++) { // waves of hair, swept to the right
    const a = 2.45 - i * 0.3, big = 1 + 0.35 * Math.sin(i * 1.9);
    ball(Math.cos(a) * 0.27 + 0.05, 0.13 + Math.sin(a) * 0.25, 0.06 - 0.012 * i, 0.13 * big, 0.07 * big, FUR, a - 2.2, 0.08, { fur: 1 });
  }
  for (let i = 0; i < 5; i++) ball(0.32 + 0.04 * Math.sin(i * 2.4), 0.06 - i * 0.085, -0.03, 0.1, 0.065, FUR, 0.6 - i * 0.2, 0.07, { fur: 1 });
  const wink = smooth(5.2, 5.35, t % 9) - smooth(5.9, 6.05, t % 9), blink = Math.exp(-(((t % 3.7) - 3) ** 2) / 0.004);
  for (const s of [-1, 1]) {
    const shut = Math.max(blink, s === 1 ? wink : 0), open = 0.017 * (1 - shut) + 0.006;
    ball(s * 0.115, 0.062, 0.235, 0.066, 0.05, [0.86, 0.48, 0.36], 0, 0.02); // the hollow of the eye
    ball(s * 0.115, 0.06, 0.255, 0.043, open, shut > 0.6 ? DARK : [1, 1, 1], 0, 0.01, { flat: 1 });
    if (shut < 0.6) ball(s * 0.115 - 0.004, 0.06, 0.27, 0.021, Math.min(0.024, open), [0.12, 0.2, 0.34], 0, 0.01, { flat: 1 });
    ball(s * 0.115, 0.086 - 0.01 * shut, 0.255, 0.062, 0.022, SKIN, s * -0.15, 0.03); // eyelids
    ball(s * 0.118, 0.03, 0.25, 0.06, 0.02, SKIN, s * -0.22, 0.03); // cheeks push the eyes up: he is laughing
    for (let i = 0; i < 2; i++) ball(s * 0.192, 0.066 - i * 0.026, 0.2, 0.026, 0.005, [0.72, 0.36, 0.25], s * (0.3 - i * 0.5), 0.02);
    if (shut < 0.6) ball(s * 0.115 - 0.013, 0.069, 0.285, 0.006, 0.006, [1, 1, 1], 0, 0.01, { flat: 1 });
    ball(s * 0.036, -0.055, 0.29, 0.03, 0.026, [1, 0.55, 0.44], 0, 0.03);
    // Merry brows: a high arch.
    ball(s * 0.085, 0.142, 0.26, 0.05, 0.022, FUR, s * 0.42, 0.03, { shine: 1 }); ball(s * 0.155, 0.146, 0.24, 0.055, 0.02, FUR, s * -0.35, 0.03, { shine: 1 });
    ball(s * 0.142, -0.035, 0.2, 0.098, 0.07, BLUSH, s * 0.25, 0.055);
    ball(s * 0.075, -0.18, 0.31, 0.045, 0.024, [0.45, 0.04, 0.06], s * 0.75, 0.02, { flat: 1 }); // corners of the smile
    ball(s * 0.1, -0.135, 0.3, 0.135, 0.05, FUR, s * -0.4, 0.05, { shine: 1 });
    ball(s * 0.215, -0.16, 0.27, 0.07, 0.036, FUR, s * 0.45, 0.04, { shine: 1 });
  }
  ball(0, 0.01, 0.27, 0.036, 0.07, SKIN, 0, 0.05);
  ball(0, -0.042, 0.31, 0.05, 0.042, [1, 0.56, 0.46], 0, 0.05);
  ball(0, -0.195, 0.31, 0.092, 0.042 + 0.02 * chuckle, [0.45, 0.04, 0.06], 0, 0.02, { flat: 1 });
  ball(0, -0.172, 0.318, 0.06, 0.011, [1, 0.97, 0.9], 0, 0.02, { flat: 1 }); // teeth
  ball(0, -0.243, 0.32, 0.065, 0.017, [0.95, 0.4, 0.36], 0, 0.02);
  ball(0, -0.37, 0.06, 0.32, 0.27, FUR, 0.1, 0.22, { fur: 1 });
  for (let i = 0; i < 12; i++) { // curls along the edge of the beard
    const a = Math.PI * (0.98 + 1.02 * (i / 11));
    ball(0.02 + Math.cos(a) * 0.3, -0.33 + Math.sin(a) * (0.25 + 0.008 * Math.sin(t * 1.5 + i)), 0.1, 0.1, 0.07, FUR, a + 0.9, 0.08, { fur: 1 });
  }
  place(head, 0.29, 0.42 + down + 0.01 * Math.sin(t * 0.9), 0.55, 1.36, -0.3 + 0.12 * Math.sin(t * 0.55));

  // Children by the presents.
  const up = (delay) => (1 - smooth(delay, delay + 0.9, t)) * -1.2;
  const girl = parts.length, look = 0.01 * Math.sin(t * 2);
  for (const s of [-1, 1]) limb([s * 0.045, -0.36, 0], [s * 0.04, -0.14, 0], 0.045, 0.055, 4, PINK);
  limb([0, -0.14, 0], [0, 0.04, 0], 0.1, 0.075, 4, PINK);
  ball(0, 0.17, 0, 0.085, 0.095, SKIN, 0, 0.08);
  ball(-0.03, 0.2, -0.03, 0.105, 0.1, HAIR); ball(-0.09, 0.11, -0.02, 0.045, 0.07, HAIR); ball(0.0, 0.255, 0.05, 0.08, 0.035, HAIR);
  for (const x of [0.015, 0.06]) ball(x, 0.18 + look, 0.085, 0.011, 0.014, DARK, 0, 0.01, { flat: 1 });
  ball(0.04, 0.125 + look, 0.085, 0.022, 0.01, RED, 0, 0.01, { flat: 1 });
  ball(0.0, -0.06, 0.13, 0.075, 0.06, BLUE); ball(0.0, 0.025, 0.14, 0.04, 0.042, SKIN); ball(0.0, 0.05, 0.12, 0.05, 0.035, [0.6, 0.8, 1]); // her doll
  limb([-0.09, 0, 0.05], [0.03, -0.03, 0.19], 0.035, 0.028, 4, PINK); limb([0.09, 0, 0.05], [0.0, -0.05, 0.19], 0.035, 0.028, 4, PINK);
  place(girl, -0.6, -0.72 + up(1.8), 0.9, 1);

  const boy = parts.length, reach = 0.012 * Math.sin(t * 2.3);
  limb([-0.13, -0.33, 0], [-0.15, -0.13, 0], 0.05, 0.075, 4, CREAM); limb([0.02, -0.34, 0.04], [-0.1, -0.15, 0.04], 0.045, 0.075, 4, CREAM);
  limb([-0.13, -0.11, 0], [0.05, 0.03, 0], 0.1, 0.08, 5, CREAM);
  ball(0.13, 0.12, 0.03, 0.08, 0.085, SKIN, 0, 0.075);
  ball(0.1, 0.155, 0.0, 0.095, 0.085, HAIR); ball(0.14, 0.195, 0.06, 0.07, 0.03, HAIR, -0.2);
  ball(0.175, 0.115, 0.1, 0.01, 0.014, DARK, 0, 0.01, { flat: 1 });
  limb([0.05, 0.02, 0.08], [0.24, -0.09 + reach, 0.13], 0.04, 0.03, 6, CREAM); ball(0.27, -0.1 + reach, 0.14, 0.03, 0.026, SKIN);
  place(boy, -0.12, -0.74 + up(2.1), 0.95, 1);

  const gifts = [[-0.9, -0.99, 0.13, 0.11, GREEN, FUR], [-0.36, -1.0, 0.1, 0.09, FUR, RED], [0.27, -0.99, 0.16, 0.11, FUR, RED], [0.25, -0.815, 0.1, 0.06, PINK, BLUE], [0.53, -1.02, 0.11, 0.08, GOLD, FUR]];
  gifts.forEach(([x, y, rx, ry, color, ribbon], i) => {
    const under = up(1.5 + i * 0.15), z = i === 1 ? 0.85 : 1.02;
    box(x, y + under, z, rx, ry, color, ribbon);
    for (const s of [-1, 1]) ball(x + s * 0.035, y + under + ry + 0.018, z + 0.03, 0.04, 0.022, ribbon, s * 0.5, 0.02);
  });
  // A toy train rolls out from the right.
  const tx = mix(1.5, 0.84, smooth(3, 5.5, t)) + 0.05 * Math.sin(t * 0.5), ty = -1.02;
  box(tx + 0.06, ty + 0.045, 1.1, 0.06, 0.08, RED, RED); tube(tx - 0.06, ty + 0.01, 1.1, 0.08, 0.045, BLUE); tube(tx - 0.1, ty + 0.08, 1.1, 0.018, 0.035, GOLD);
  for (const x of [-0.1, -0.02, 0.07]) ball(tx + x, ty - 0.055, 1.2, 0.032, 0.032, GOLD);
  return { parts, mouth: { x: bx, y: hy + 0.47 } };
}

export default {
  name: 'santa',
  params: { text: TEXT, look: LOOK },
  intro: 7,
  poster: 7,

  create(params, viewport) {
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid(fine(v, 0.56), params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 0.19);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { w, h } = greeting.stage, size = Math.min(w * 0.48, h * 0.455), cx = w / 2 - size * 0.02, cy = h * 0.48;
        // An old poster: a green glow behind him.
        const glow = smooth(-0.5, 2, t);
        for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) {
          const x = (col + 0.5) * grid.cellW, y = (row + 0.5) * grid.cellH;
          const d = Math.hypot((x - cx) / size, (y - cy + size * 0.3) / size) / 1.5, light = Math.exp(-d * d * 1.6) * glow * (0.62 + 0.5 * noise(hash2, x / 38, y / 26 + t * 0.05));
          paintSky(grid, col, row, -50, [0.05, 0.62, 0.42], light * 0.85);
        }
        const { parts, mouth } = pose(t);
        for (const p of parts) if (p.z < 0.5 && p.color === RED) p.sink = [-1.05, -0.45];
        sculpt(grid, parts, cx, cy, size, t);

        const top = { x: cx + mouth.x * size, y: cy - mouth.y * size };
        if (t > 3.4) for (let i = 0; i < 26; i++) { // fizz
          const k = (hash2(i, 1) + t * 0.45) % 1;
          plot(grid, top.x + ((hash2(i, 2) - 0.5) * 0.3 * k) * size, top.y - k * 0.3 * size, 1.2, i % 3 ? '.' : 'o', lit(CREAM, 0.95 * (1 - k)));
        }
        for (let i = 0; i < 150; i++) { // snow, near and far
          const near = hash2(i, 3), x = ((hash2(i, 4) + 0.02 * Math.sin(t * 0.7 + i)) * v.width) % v.width, y = ((hash2(i, 5) + t * (0.03 + 0.07 * near)) % 1) * v.height;
          plot(grid, x, y, near > 0.9 ? 3 : -20, near > 0.6 ? '*' : '.', lit(FUR, 0.4 + 0.6 * near), near > 0.9 ? 0.3 : 0);
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 4, fly: 1.3, color: [1, 0.92, 0.6], from: (i) => ({ x: top.x + Math.sin(i * TAU * 0.3) * 12, y: top.y - 10 }) });
      },
    };
  },
};
