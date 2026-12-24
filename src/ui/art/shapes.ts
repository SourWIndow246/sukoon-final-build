// The few shapes every picture in the app is built from: the banyan leaf, a disc, a limb that
// tapers and a mass of leaves. Pure functions that return SVG path data, so they can be worked out
// once, when a file is loaded, and never again while the app runs.

export type Point = readonly [number, number];

/** The big leaf a person sits on: 100 by 100, tip up, stem at the bottom. */
export const LEAF = 'M50 0C57 11 96 20 96 58C96 85 74 100 50 100C26 100 4 85 4 58C4 20 43 11 50 0Z';

/** Numbers that look random but are the same every time for the same seed. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) | 0;
    return (s >>> 0) / 4294967296;
  };
}

/** One decimal is finer than any phone can show at these sizes, and keeps the paths short. */
const f = (n: number) => String(Math.round(n * 10) / 10);
/** Icons sit on a much smaller grid, so they keep two. */
const g = (n: number) => String(Math.round(n * 100) / 100);

/** A small leaf: its stem at (x, y), `length` long, pointing `angle` degrees clockwise from up. */
export function leaf(x: number, y: number, length: number, angle = 0, width = 0.36, round = g): string {
  const r = (angle * Math.PI) / 180;
  const p = (u: number, v: number) =>
    `${round(x + u * Math.cos(r) + v * Math.sin(r))} ${round(y + u * Math.sin(r) - v * Math.cos(r))}`;
  const k = length * width;
  return (
    `M${p(0, 0)}C${p(-k * 1.25, length * 0.18)} ${p(-k, length * 0.72)} ${p(0, length)}` +
    `C${p(k, length * 0.72)} ${p(k * 1.25, length * 0.18)} ${p(0, 0)}Z`
  );
}

/** A full circle as a path, so several can share one node. */
export function disc(cx: number, cy: number, r: number): string {
  return `M${g(cx - r)} ${g(cy)}a${g(r)} ${g(r)} 0 1 0 ${g(r * 2)} 0a${g(r)} ${g(r)} 0 1 0 ${g(-r * 2)} 0Z`;
}

/** An ellipse as a path. */
export function oval(cx: number, cy: number, rx: number, ry: number): string {
  return `M${g(cx - rx)} ${g(cy)}a${g(rx)} ${g(ry)} 0 1 0 ${g(rx * 2)} 0a${g(rx)} ${g(ry)} 0 1 0 ${g(-rx * 2)} 0Z`;
}

/** Clumps of leaves as one path: a solid heart to each, and leaves fringing its rim. */
export function foliageMass(clumps: readonly (readonly [number, number, number])[], seed: number, size: number): string {
  const random = seeded(seed);
  let d = '';
  for (const [x, y, r] of clumps) {
    const q = r * 0.84;
    d += `M${f(x - q)} ${f(y)}a${f(q)} ${f(q)} 0 1 1 ${f(q * 2)} 0a${f(q)} ${f(q)} 0 1 1 ${f(-q * 2)} 0Z`;
    const count = Math.round(r * 0.62);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * 360 + random() * 22;
      const radians = (angle * Math.PI) / 180;
      const out = r * (0.66 + random() * 0.2);
      d += leaf(
        Math.round(x + Math.sin(radians) * out),
        Math.round(y - Math.cos(radians) * out),
        size * (0.75 + random() * 1.05),
        angle + (random() - 0.5) * 95,
        0.38 + random() * 0.1,
        f,
      );
    }
  }
  return d;
}

/** Loose leaves inside the clumps, to be drawn one tone lighter so the mass has depth. */
export function dapple(
  clumps: readonly (readonly [number, number, number])[],
  seed: number,
  size: number,
  density = 0.2,
): string {
  const random = seeded(seed);
  let d = '';
  for (const [x, y, r] of clumps) {
    const count = Math.round(r * density);
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const out = Math.sqrt(random()) * r * 0.86;
      d += leaf(
        Math.round(x + Math.cos(angle) * out),
        Math.round(y + Math.sin(angle) * out),
        size * (0.8 + random() * 0.7),
        random() * 300 - 150,
        0.42,
        f,
      );
    }
  }
  return d;
}

/** A piece of wood that tapers from `w0` to `w1` along a curve, with round ends. */
export function limb(p0: Point, p1: Point, p2: Point, p3: Point, w0: number, w1: number, steps = 18): string {
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const at = (k: 0 | 1) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k];
    const slope = (k: 0 | 1) =>
      3 * u * u * (p1[k] - p0[k]) + 6 * u * t * (p2[k] - p1[k]) + 3 * t * t * (p3[k] - p2[k]);
    const dx = slope(0);
    const dy = slope(1);
    const m = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * t) / 2;
    left.push(`${f(at(0) - (dy / m) * w)} ${f(at(1) + (dx / m) * w)}`);
    right.push(`${f(at(0) + (dy / m) * w)} ${f(at(1) - (dx / m) * w)}`);
  }
  const back = right.reverse();
  return (
    `M${left.join('L')}A${f(w1 / 2)} ${f(w1 / 2)} 0 0 0 ${back[0]}` +
    `L${back.join('L')}A${f(w0 / 2)} ${f(w0 / 2)} 0 0 0 ${left[0]}Z`
  );
}
