// The swirl that grows out of a capital's curl: one pen stroke spiralling
// outwards, drawn as a filled outline so its thickness can change.
// Coordinates match a 200-unit "Great Vibes" letter placed at (60, 180).

// Each set lists half loops: their left and right turning points, and height.
export const LOOPS = {
  full: [
    { from: 147, to: 38, height: 43 },
    { from: 38, to: 130, height: 34 },
    { from: 130, to: -22, height: 63 },
    { from: -22, to: 146, height: 84 },
  ],
  // Stays above the small loop at the foot of B, D and R. Their curls are still
  // leaning at the join, so the first loop starts a little early, at that lean.
  short: [
    { from: 147, to: 38, height: 40, lead: 23 },
    { from: 38, to: 128, height: 32 },
    { from: 128, to: -20, height: 56 },
    { from: -20, to: 120, height: 54 },
  ],
  // Mirrored, this sweeps up and out from the hook on the left of an A.
  hook: [
    { from: 147, to: 93, height: 25 },
    { from: 93, to: 245, height: 46 },
    { from: 245, to: 100, height: 62 },
  ],
  // Starts further right and sweeps across the top of an E.
  wide: [
    { from: 147, to: -42, height: 34 },
    { from: -42, to: 44, height: 25 },
    { from: 44, to: -104, height: 52 },
    { from: -104, to: 40, height: 64 },
  ],
};
const START_Y = 107;
const LAST_LOOP_ANGLE = 132; // stops before it runs into the letter
const THIN = 3;

// startWidth is the thickness of the letter's curl where the swirl joins it.
export function swirlPath(startWidth, halfLoops) {
  const points = halfLoops.flatMap(({ from, to, height, lead = 0 }, i) => {
    const above = i % 2 === 0;
    const sweep = i === halfLoops.length - 1 ? LAST_LOOP_ANGLE : 180;
    const steps = Math.round((sweep + lead) / 5);
    return Array.from({ length: steps + 1 }, (_, k) => {
      const angle = -lead + ((sweep + lead) * k) / steps;
      const t = (angle * Math.PI) / 180;
      return {
        x: (from + to) / 2 + ((from - to) / 2) * Math.cos(t),
        y: START_Y + (above ? -height : height) * Math.sin(t),
        dx: ((to - from) / 2) * Math.sin(t),
        dy: (above ? -height : height) * Math.cos(t),
        turn: i * 180 + angle,
      };
    }).slice(i === 0 ? 0 : 1);
  });
  const end = points.at(-1).turn;

  const thickness = (turn) => {
    const downstroke = 1.6 * Math.max(0, -Math.cos((turn * Math.PI) / 180)) ** 2;
    const fromCurl = (startWidth - THIN) * (1 - ease(turn / 200));
    const tail = 1 - 0.5 * ease((turn - end + 60) / 60);
    return (THIN + downstroke + fromCurl) * tail;
  };

  const left = [];
  const right = [];
  points.forEach(({ x, y, dx, dy, turn }) => {
    const half = thickness(turn) / 2 / Math.hypot(dx, dy);
    left.push(`${(x - dy * half).toFixed(1)} ${(y + dx * half).toFixed(1)}`);
    right.unshift(`${(x + dy * half).toFixed(1)} ${(y - dx * half).toFixed(1)}`);
  });
  return `M${[...left, ...right].join('L')}Z`;
}

function ease(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}
