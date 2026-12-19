import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { journal } from "./copy";
import type { Locale } from "../i18n";
import { makeTrail } from "./trail";
import { createRun } from "./run";

const trails = {
  vi: makeTrail(journal.vi.phases),
  en: makeTrail(journal.en.phases),
};

export function useTrail(locale: Locale, active: boolean) {
  const stops = trails[locale];
  const { hash, key: locationKey, pathname, search } = useLocation();
  const navigate = useNavigate();
  const key = locationKey + hash;
  const initial = Math.max(
    0,
    stops.findIndex((s) => hash === "#journey/" + s.slug),
  );
  const [state, setState] = useState({
    index: initial,
    target: initial,
    playing: false,
    automatic: false,
    travelling: false,
  });
  const [run] = useState(() => createRun(initial, setState));
  const previous = useRef({ active: false, key: "", hash: "" });
  const away = useRef<{ hash: string; playing: boolean } | null>(null);
  const resuming = useRef(false);
  const { index, target, playing, automatic, travelling } = state;
  const last = stops.length - 1;
  const end = index === last && !travelling && !playing;

  useLayoutEffect(() => {
    const prior = previous.current;
    if (prior.key === key && active === prior.active) return;
    previous.current = { active, key, hash };
    const now = performance.now();
    const resume = resuming.current && hash === "#journey";
    resuming.current = false;
    // Leave the live clock at its last footfall instead of resetting it
    // on every unrelated route. A different bookmark takes precedence.
    if (hash !== "#journey" && !hash.startsWith("#journey/")) {
      if (prior.active) {
        away.current = { hash: prior.hash, playing };
        run.pause();
      }
      return;
    }
    const saved = away.current;
    away.current = null;
    if (active && saved && (hash === "#journey" || hash === saved.hash)) {
      if (saved.playing) run.toggle(now, stops.length);
      return;
    }
    if (active && prior.active && hash === prior.hash && !resume) return;
    if (resume && active) run.toggle(now, stops.length);
    else if (active && prior.active && hash !== "#journey")
      run.choose(initial, now);
    else {
      // A cold bookmark or a still view has no approach animation.
      const keep = prior.key === key && hash === "#journey";
      const start = keep ? index : initial;
      run.reset(start, active && hash === "#journey" && start < last, now);
    }
  }, [active, hash, index, initial, key, last, playing, run, stops.length]);

  useEffect(() => {
    if (!active || !playing) return;
    function pause(e?: Event) {
      if (
        e?.target instanceof Element &&
        (e.target.closest("[data-play]") ||
          (e.type === "focusin" && e.target.matches("h1")))
      )
        return;
      run.pause();
    }
    if (document.hidden) {
      run.pause();
      return;
    }
    // Focus may stop the tour, but never cancels an explicit destination.
    const events = automatic
      ? ["pointerdown", "focusin", "keydown", "wheel"]
      : [];
    events.push("visibilitychange");
    events.forEach((e) => document.addEventListener(e, pause, true));
    window.addEventListener("blur", pause);
    return () => {
      events.forEach((e) => document.removeEventListener(e, pause, true));
      window.removeEventListener("blur", pause);
    };
  }, [active, automatic, playing, run]);

  const toggle = () => {
    if (!playing && !travelling && hash !== "#journey") {
      // When leaving a bookmark, avoid a stale URL and an extra Back entry.
      resuming.current = true;
      navigate(pathname + search + "#journey", { replace: true });
    } else run.toggle(performance.now(), stops.length);
  };
  return { stops, index, target, playing, end, toggle, run, travelling };
}
