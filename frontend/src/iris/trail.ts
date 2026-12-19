type Phase = {
  id: string;
  title: string;
  events: readonly (readonly [string, string])[];
};

// A phase keeps its original bookmark. Additional stops get their own suffix.
export function makeTrail(phases: readonly Phase[]) {
  return phases.flatMap(({ id, title, events }, phase) =>
    events.map(([month, text], event) => ({
      phase,
      title,
      month,
      text,
      slug: event ? id + "-" + (event + 1) : id,
      dwell: Math.max(3400, 2000 + text.length * 37),
    })),
  );
}
export function trailPosition(index: number, count: number) {
  return count <= 1 ? 0.5 : 0.09 + (0.82 * index) / (count - 1);
}
export function trailIndex(x: number, count: number) {
  return Math.round(Math.max(0, Math.min(1, (x - 0.09) / 0.82)) * (count - 1));
}

// A01 has 141 rows running from -13% to 113% of the original viewport.
export function trailRow(index: number, count: number) {
  return Math.round(((trailPosition(index, count) + 0.13) / 1.26) * 140);
}
