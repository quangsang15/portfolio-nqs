import type { RefObject } from "react";
import type { Locale } from "../i18n";
import type { Controls } from "./useGlassInput";
import { journal, words } from "./copy";
import { modeFor } from "./gestures";
import css from "./Iris.module.css";

export function Guides({
  depth,
  locale,
  page,
  overlay,
  controls,
  active,
}: {
  depth: number;
  locale: Locale;
  page: number;
  overlay: RefObject<HTMLDivElement | null>;
  controls: RefObject<Controls | null>;
  active: boolean;
}) {
  const w = words[locale],
    mode = modeFor(depth, page);
  if (
    mode === "scrub" ||
    mode === "replay" ||
    mode === "orbit" ||
    mode === "turn" ||
    mode === "glide" ||
    mode === "compose"
  )
    return null;
  return (
    <div ref={overlay} className={css.guides} data-mode={mode} hidden={!active}>
      {mode === "pull" && (
        <div aria-hidden="true" className={css.threshold}>
          <div>{journal[locale].labels[1]}</div>
          <i />
          <span>{w.release}</span>
        </div>
      )}
      {mode === "trace" && (
        <svg className={css.link} aria-hidden="true">
          <path
            data-route=""
            fill="none"
            stroke="currentColor"
            strokeDasharray="2 6"
          />
          <path
            data-live=""
            fill="none"
            stroke="var(--acid)"
            strokeWidth="1.5"
          />
        </svg>
      )}
      {mode === "compare" ? (
        <div className={css.compare}>
          <div aria-hidden="true">
            <span>{w.light}</span>
            <span>
              {w.wire} <b data-percent="">42%</b>
            </span>
          </div>
          <input
            data-wire={w.wire}
            data-light={w.light}
            aria-label={w.composite}
            type="range"
            min="0"
            max="100"
            defaultValue="42"
            onInput={(e) =>
              controls.current?.compare(e.currentTarget.valueAsNumber / 100)
            }
          />
        </div>
      ) : (
        <>
          {(["wave", "return"] as const).map((side) => {
            const a = side === "wave";
            if ((mode === "pull" && !a) || (mode === "hold" && a)) return null;
            return (
              <div
                key={side}
                className={css.pin}
                data-side={side}
                data-selected={mode === "choose" && page === (a ? 0 : 1)}
                aria-hidden="true"
              >
                <svg
                  width="54"
                  height="54"
                  viewBox="0 0 54 54"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  {mode === "pull" ? (
                    <>
                      <path d="M11 20 4 27l7 7M43 20l7 7-7 7" />
                      <path d="M15 27h8m8 0h8" stroke="var(--acid)" />
                    </>
                  ) : mode === "choose" ? (
                    <>
                      <path
                        d={
                          a
                            ? "M27 12V18 M27 36V42 M12 27H18 M36 27H42 M16 16L20 20 M34 34L38 38 M16 38L20 34 M34 20L38 16 M21 27a6 6 0 1 0 12 0a6 6 0 1 0-12 0"
                            : "M11 23Q18 13 27 23T43 23 M11 29Q18 19 27 29T43 29 M11 35Q18 25 27 35T43 35"
                        }
                      />
                      <circle
                        cx={a ? 27 : 42}
                        cy={a ? 27 : 30}
                        r="2.2"
                        stroke="none"
                        fill="var(--acid)"
                      />
                    </>
                  ) : mode === "trace" ? (
                    <>
                      <path
                        d={
                          a
                            ? "M15 21v-6h6m12 0h6v6m0 12v6h-6m-12 0h-6v-6"
                            : "M27 13l14 14-14 14-14-14z"
                        }
                      />
                      <circle
                        cx="27"
                        cy="27"
                        r="3"
                        fill="var(--acid)"
                        stroke="none"
                      />
                    </>
                  ) : (
                    <>
                      <circle cx="27" cy="27" r="21" opacity=".5" />
                      <circle
                        data-clock=""
                        cx="27"
                        cy="27"
                        r="21"
                        transform="rotate(-90 27 27)"
                        stroke="var(--acid)"
                        strokeWidth="3"
                        pathLength="1"
                        strokeDasharray="1"
                        strokeDashoffset="1"
                      />
                      <path d="M17 24v-6h7m6 0h7v6m0 6v6h-7m-6 0h-7v-6" />
                      <circle cx="27" cy="27" r="2" fill="currentColor" />
                    </>
                  )}
                </svg>
                <span>
                  {mode === "pull"
                    ? w.pull
                    : mode === "choose"
                      ? a
                        ? "01"
                        : "02"
                      : mode === "trace"
                        ? a
                          ? w.signal
                          : w.reply
                        : w.scan}
                </span>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
