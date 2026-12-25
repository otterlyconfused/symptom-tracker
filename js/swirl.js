// The swirl that grows out of a capital's curl: one pen stroke spiralling
// outwards, drawn as a filled outline so its thickness can change.
// Coordinates match a 200-unit "Great Vibes" letter placed at (60, 180).

// The left and right turning points of each half loop, and its height.
const HALF_LOOPS = [
  { from: 147, to: 38, height: 43 },
  { from: 38, to: 130, height: 34 },
  { from: 130, to: -22, height: 63 },
  { from: -22, to: 146, height: 84 },
];
const START_Y = 107;
const LAST_LOOP_ANGLE = 132; // stops before it runs into the letter
const THIN = 3;

// startWidth is the thickness of the letter's curl where the swirl joins it.
export function swirlPath(startWidth) {
  const points = HALF_LOOPS.flatMap(({ from, to, height }, i) => {
    const above = i % 2 === 0;
    const sweep = i === HALF_LOOPS.length - 1 ? LAST_LOOP_ANGLE : 180;
    const steps = Math.round(sweep / 5);
    return Array.from({ length: steps + 1 }, (_, k) => {
      const angle = (sweep * k) / steps;
      const t = (angle * Math.PI) / 180;
      return {
        x: (from + to) / 2 + ((from - to) / 2) * Math.cos(t),
        y: START_Y + (above ? -height : height) * Math.sin(t),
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
  points.forEach(({ x, y, turn }, i) => {
    const before = points[Math.max(i - 1, 0)];
    const after = points[Math.min(i + 1, points.length - 1)];
    // The curl is heading straight up where the swirl takes over.
    const dx = i === 0 ? 0 : after.x - before.x;
    const dy = i === 0 ? -1 : after.y - before.y;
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
