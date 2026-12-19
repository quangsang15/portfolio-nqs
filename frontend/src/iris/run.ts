// The canvas samples this clock directly. React only needs departures,
// arrivals and changes to playback, never a second timer or a frame loop.
export function createRun(index: number, report: (state: RunState) => void) {
  let at = index,
    target = index,
    from = index,
    position = index;
  let playing = false,
    automatic = false,
    elapsed = 0,
    last = 0,
    duration = 0;
  let stride = 0,
    effort = 0,
    facing = 0;
  const moving = () => from !== target;
  const publish = () =>
    report({ index: at, target, playing, automatic, travelling: moving() });

  function reset(i: number, play: boolean, now: number) {
    at = from = position = target = i;
    automatic = playing = play;
    last = now;
    elapsed = effort = stride = facing = 0;
    publish();
  }
  function depart(to: number, ms: number, auto: boolean, now: number) {
    // Retarget from the last rendered foot, even during a reversal.
    if (Math.abs(to - position) < 0.0001) {
      reset(to, auto, now);
      return;
    }
    from = position;
    target = to;
    duration = ms;
    elapsed = 0;
    last = now;
    automatic = auto;
    playing = true;
    publish();
  }
  function pause() {
    if (!playing) return;
    playing = false;
    publish();
  }
  function toggle(now: number, count: number) {
    if (playing) pause();
    else if (!moving() && at === count - 1) depart(0, 980, true, now);
    else {
      if (!moving()) automatic = true;
      last = now;
      playing = true;
      publish();
    }
  }
  function sample(now: number, stops: readonly { dwell: number }[]) {
    if (playing) {
      const dt = Math.max(0, now - last);
      last = now;
      elapsed += dt;
      if (!moving()) {
        // Leave the copy in place during the run to the next stop.
        if (
          at < stops.length - 1 &&
          elapsed >= Math.max(1800, stops[at].dwell - 1500)
        )
          depart(at + 1, 2450, true, now);
      } else {
        const p = Math.min(1, elapsed / duration);
        // Short acceleration and braking, constant speed through the middle.
        const ramp = 0.14;
        const q = Math.min(p, 1 - p);
        const dist =
          (q < ramp ? (q * q) / (2 * ramp) : q - ramp / 2) / (1 - ramp);
        position = from + (target - from) * (p <= 0.5 ? dist : 1 - dist);
        effort = Math.min(1, q / ramp);
        facing = Math.sign(target - from) * effort;
        stride += dt * 0.001 * Math.PI * 2 * (duration > 1000 ? 1.32 : 2.55);
        if (p >= 1) {
          from = position = at = target;
          elapsed = 0;
          playing = automatic && at < stops.length - 1;
          publish();
        }
      }
    }
    return { position, stride, effort, facing, fast: duration <= 1000 };
  }
  return {
    reset,
    pause,
    toggle,
    sample,
    choose(i: number, now: number) {
      // A press and its subsequent router commit refer to the same leg.
      if (playing && !automatic && target === i) return;
      depart(i, 980, false, now);
    },
  };
}

export type RunState = {
  index: number;
  target: number;
  playing: boolean;
  automatic: boolean;
  travelling: boolean;
};
export type TrailRun = ReturnType<typeof createRun>;
