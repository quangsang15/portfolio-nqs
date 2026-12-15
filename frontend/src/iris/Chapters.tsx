import { useState } from "react";
import { Link } from "react-router-dom";
import type { Locale } from "../i18n";
import { journal } from "./copy";
import { IrisStudy } from "./IrisStudy";
import { OpenStoreStudy } from "./OpenStoreStudy";
import css from "./Chapters.module.css";

type PageProps = {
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
function Glyph({ index }: { index: number }) {
  return (
    <svg
      width="46"
      height="46"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth=".95"
      aria-hidden="true"
    >
      {index === 0 ? (
        Array.from({ length: 7 }, (_, i) => (
          <path
            key={i}
            d={
              "M" +
              (4 + i * 2) +
              " 40 Q " +
              (12 + i * 2) +
              " " +
              (6 + i * 2) +
              " 39 " +
              (6 + i * 1.7) +
              " Q 48 22 22 26 Q 20 34 " +
              (31 + i * 2) +
              " 41"
            }
          />
        ))
      ) : (
        <>
          <path d="M8 20v20h32V20 M6 18l4-10h28l4 10 M17 40V26h14v14" />
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M${6 + i * 9} 18a4.5 4.5 0 0 0 9 0`} />
          ))}
          <path d="M15 18l2-10m7 10V8m9 10L31 8" />
        </>
      )}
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
    return <OpenStoreStudy locale={locale} back={url(2)} journey={url(8, 3)} />;
  if (depth === 8) {
    const current = Math.max(0, page);
    const phase = j.phases[current];
    return (
      <div className={css.journey}>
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
        <Leaders count={j.phases.length} />
        <div className={css.list}>
          {j.phases.map(({ range, title }, i) => (
            <Link
              key={i}
              data-anchor={i}
              className={css.glass}
              aria-current={current === i ? "step" : undefined}
              aria-controls="period"
              aria-label={range + " · " + title}
              to={url(8, i)}
              replace
            >
              <span>{range}</span>
              <b>{title}</b>
            </Link>
          ))}
        </div>
        <div
          id="period"
          aria-live="polite"
          aria-atomic="true"
          className={css.period}
        >
          <h2>{phase.title}</h2>
          <dl key={current}>
            {phase.events.map(([month, event]) => (
              <div key={month}>
                <dt>{month}</dt>
                <dd>{event}</dd>
              </div>
            ))}
          </dl>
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
    <div className={css.projects}>
      <div className={css.heading}>
        <h1 tabIndex={-1}>{j.projects}</h1>
        <p>{j.pitch}</p>
        <Link to={url(8)}>
          <span>←</span>
          {j.labels[8]}
        </Link>
        <Link to={url(6)}>
          {j.labels[6]}
          <span>→</span>
        </Link>
      </div>
      <div className={css.list}>
        {[j.store, j.cards[0]].map(([name, description, cta], i) => (
          <Link
            data-anchor={i}
            key={i}
            data-project={i === 0 ? "openstore" : "iris"}
            to={i === 0 ? url(10) : url(4, 0)}
            className={css.glass}
          >
            <Glyph index={1 - i} />
            <span>0{i + 1} /</span>
            <b>{name}</b>
            {description && <small>{description}</small>}
            <em>
              {cta} <span aria-hidden="true">→</span>
            </em>
          </Link>
        ))}
      </div>
    </div>
  );
}
