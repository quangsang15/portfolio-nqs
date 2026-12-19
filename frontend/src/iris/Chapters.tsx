import { useState } from "react";
import { Link } from "react-router-dom";
import type { Locale } from "../i18n";
import { journal } from "./copy";
import type { useTrail } from "./useTrail";
import { trailPosition } from "./trail";
import styles from "./Showcase.module.css";
import { IrisStudy } from "./IrisStudy";
import { OpenStoreStudy } from "./OpenStoreStudy";
import css from "./Chapters.module.css";

type PageProps = {
  tour: ReturnType<typeof useTrail>;
  stopUrl: (index: number) => string;
  chooseStop: (index: number) => void;
  locale: Locale;
  depth: number;
  page: number;
  active: boolean;
  url: (depth: number, page?: number) => string;
};

function Leaders({ count }: { count: number }) {
  return (
    <svg aria-hidden="true" className={css.leaders}>
      {Array.from({ length: count }, (_, i) => (
        <g key={i}>
          <path data-line={i} />
          <g data-dot={i}>
            <circle r="10" />
            <circle r="3.2" />
          </g>
        </g>
      ))}
    </svg>
  );
}
function Share({ locale, url }: PageProps) {
  const j = journal[locale];
  const [view, set] = useState(0);
  const [result, setResult] = useState<"copied" | "select" | null>(null);
  const address = new URL(url(4, view), window.location.origin).href;
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  return (
    <div className={css.gate}>
      <div className={css.heading}>
        <h1 tabIndex={-1}>
          {j.connect[0]} <br />
          {j.connect[1]}
        </h1>
        <p>Nguyễn Quang Sáng</p>
        <Link to={url(2)}>
          <span>←</span> {j.labels[2]}
        </Link>
      </div>
      <div className={css.share}>
        <h2>{j.share}</h2>
        {j.cards.map(([name, , title], i) => (
          <button
            key={i}
            aria-pressed={view === i}
            onClick={() => {
              set(i);
              setResult(null);
            }}
          >
            <span>0{i + 1}</span> {name} <small>{title}</small>
          </button>
        ))}
        <button
          className={css.copy}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(address);
              setResult("copied");
            } catch {
              setResult("select");
            }
          }}
        >
          {j.copy} <span>↗</span>
        </button>
        <div role="status">
          {result ? j[result] : local ? j.local : j.public}
        </div>
        {result === "select" && (
          <input
            aria-label={j.copy}
            value={address}
            readOnly
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
    </div>
  );
}
export function Chapters(props: PageProps) {
  const { locale, depth, page, active, url } = props;
  const j = journal[locale];
  if (depth === 4)
    return (
      <IrisStudy
        locale={locale}
        page={Math.max(page, 0)}
        toPage={(i) => url(4, i)}
        back={url(2)}
        timeline={url(5)}
        techniques={url(3)}
        share={url(9)}
        active={active}
      />
    );
  if (depth === 9) return <Share {...props} />;
  if (depth === 10)
    return (
      <OpenStoreStudy
        locale={locale}
        back={url(2)}
        journey={url(
          8,
          j.phases.findIndex((p) => p.id === "now"),
        )}
      />
    );
  if (depth === 8) {
    const { tour, stopUrl } = props;
    const { index, target, stops, playing, end, toggle } = tour;
    const going = tour.travelling;
    const current = stops[index];
    const progress = stops.length > 1 ? index / (stops.length - 1) : 1;
    const count = (n: number) => String(n).padStart(2, "0");
    return (
      <div className={css.journey} data-motion={active} data-running={playing}>
        <div className={css.heading}>
          <h1 tabIndex={-1}>
            {j.journeyTitle} <span>2026</span>
          </h1>
          <p>{j.journeyNote}</p>
          <Link to={url(1)}>
            <span>←</span>
            {j.labels[1]}
          </Link>
          <Link to={url(2)}>
            {j.labels[2]}
            <span>→</span>
          </Link>
        </div>
        <Leaders count={stops.length} />
        <div className={css.rail} data-dense={stops.length > 10}>
          {stops.map(({ month, title, slug }, i) => (
            <Link
              key={slug}
              data-anchor={i}
              style={{
                left: "var(--px," + 100 * trailPosition(i, stops.length) + "%)",
                top:
                  "var(--py," +
                  (70 - (35 * i) / Math.max(1, stops.length - 1)) +
                  "%)",
              }}
              aria-current={index === i ? "step" : undefined}
              data-going={going && target === i ? true : undefined}
              aria-controls="period"
              aria-label={month + " · " + title}
              onClick={(event) => {
                if (
                  active &&
                  event.button === 0 &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  !event.metaKey &&
                  !event.altKey
                )
                  tour.run.choose(i, performance.now());
              }}
              to={stopUrl(i)}
              replace
            >
              <span>{month}</span>
            </Link>
          ))}
        </div>
        <div className={css.readout}>
          <div className={css.transport}>
            <span>
              {going ? (
                <span
                  aria-label={
                    (locale === "vi" ? "Đang tới " : "Heading to ") +
                    stops[target].month
                  }
                >
                  {target === index ? null : count(index + 1)}{" "}
                  <b aria-hidden="true">{target === index ? "↩" : "→"}</b>{" "}
                  {count(target + 1)}
                </span>
              ) : (
                count(index + 1) + " / " + count(stops.length)
              )}
            </span>
            <div aria-hidden="true">
              <i
                style={{
                  transform: active
                    ? "scaleX(var(--distance," + progress + "))"
                    : "scaleX(" + progress + ")",
                }}
              />
            </div>
            {active && (
              <button type="button" data-play="" onClick={toggle}>
                <span aria-hidden="true">
                  {playing ? "Ⅱ" : end ? "↺" : "▷"}
                </span>
                {playing ? j.tour.pause : end ? j.tour.replay : j.tour.resume}
              </button>
            )}
            <select
              aria-label={j.tour.jump}
              value={target}
              onChange={(e) => props.chooseStop(Number(e.target.value))}
            >
              {stops.map(({ slug, month }, i) => (
                <option key={slug} value={i}>
                  {month}
                </option>
              ))}
            </select>
          </div>
          <div
            id="period"
            aria-live={playing ? "off" : "polite"}
            aria-atomic="true"
          >
            <h2>
              <span>{current.month}</span> {current.title}
            </h2>
            <p key={current.slug}>{current.text}</p>
          </div>
        </div>
      </div>
    );
  }
  if (depth === 3)
    return (
      <div className={css.topics}>
        <div className={css.heading}>
          <h1 tabIndex={-1}>
            {j.interests[0]} <br />
            {j.interests[1]}
          </h1>
          <p aria-live="polite">{page < 0 ? j.bio : j.topics[page][2]}</p>
          <Link to={url(2)}>
            <span>←</span>
            {j.labels[2]}
          </Link>
          <Link to={url(5)}>
            {j.labels[5]} <span>→</span>
          </Link>
        </div>
        <Leaders count={3} />
        <div className={css.list}>
          {j.topics.map(([name, sub], i) => (
            <Link
              data-anchor={i}
              key={i}
              to={url(3, page === i ? -1 : i)}
              aria-current={page === i ? "step" : undefined}
            >
              <b>
                <span>0{i + 1} / </span>
                {name}
              </b>
              <small>{sub}</small>
            </Link>
          ))}
        </div>
      </div>
    );
  if (depth === 5)
    return (
      <div className={css.process}>
        <div className={css.heading}>
          <h1 tabIndex={-1}>{j.timeline}</h1>
          <p>{j.stages}</p>
          <Link to={url(2)}>
            <span>←</span>
            {j.labels[2]}
          </Link>
          <Link to={url(4, page >= 0 ? [0, 1, 2, 1][page] : 0)}>
            {j.stageMore}
            <span>→</span>
          </Link>
        </div>
        <Leaders count={4} />
        <div className={css.list}>
          {j.milestones.map(([step, title, body], i) => (
            <Link
              data-anchor={i}
              className={css.glass}
              key={i}
              aria-current={page === i ? "step" : undefined}
              to={url(5, page === i ? -1 : i)}
            >
              <span>
                0{i + 1} / {step}
              </span>
              <b>{title}</b>
              <small>{body}</small>
            </Link>
          ))}
        </div>
      </div>
    );
  return (
    <div className={styles.showcase} data-motion={active}>
      <div className={styles.lead}>
        <div>
          04 <i /> {j.labels[2]}
        </div>
        <h1 tabIndex={-1}>{j.cards[0][0]}</h1>
        <p>{j.cards[0][1]}</p>
        <Link to={url(4, 0)}>
          <span aria-hidden="true">▷</span>
          {j.cards[0][2]}
        </Link>
      </div>
      <div className={styles.stack}>
        <Link className={styles.iris} data-project="iris" to={url(4, 0)}>
          <span>01 / 02</span>
          <b>
            Iris <i aria-hidden="true">↗</i>
          </b>
        </Link>
        <Link className={styles.store} data-project="openstore" to={url(10)}>
          <span>02 / 02</span>
          <b>
            {j.store[0]} <i aria-hidden="true">↗</i>
          </b>
          <svg
            viewBox="0 0 224 140"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          >
            <path d="M24 70 43 18h138l19 52M33 84v43h158V84m-94 43V93h30v34M70 70l8-52m34 52V18m42 52-8-52" />
            <path
              d="M24 70q23 27 46 0 21 27 42 0 21 27 42 0 23 27 46 0"
              stroke="var(--acid)"
            />
            <path d="M48 94h35v18H48zM141 94h35v18h-35z" />
          </svg>
          <strong>{j.store[2]} →</strong>
        </Link>
      </div>
      <div className={styles.browse}>
        <Link to={url(8)}>← {j.labels[8]}</Link>
        <Link to={url(6)}>{j.labels[6]} →</Link>
      </div>
    </div>
  );
}
