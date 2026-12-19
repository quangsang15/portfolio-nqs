import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Link,
  Navigate,
  useLocation,
  useParams,
  useNavigate,
} from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n, { isLocale, type Locale } from "../i18n";
import { rememberLocale, safeLocalStorage } from "../lib/locale";
import { CanvasErrorBoundary } from "../components/CanvasErrorBoundary";
import {
  hasWebgl2,
  useMotionPreference,
} from "../hooks/usePrefersReducedMotion";
import {
  chapters,
  routeOrder,
  trail,
  projectForReturn,
  sectionOf,
  neighbour,
  localizedPath,
  readStop,
  readPage,
  type Wing,
} from "./journey";
import type { Controls } from "./useGlassInput";
import { Guides } from "./Guides";
import { modeFor } from "./gestures";
import { journal } from "./copy";
import { useTrail } from "./useTrail";
import { Contact } from "./Contact";
import { useMessage } from "./useMessage";
import { Chapters } from "./Chapters";
import css from "./Iris.module.css";

const Pavilion = lazy(() => import("./Pavilion"));
const identity = "Nguyễn Quang Sáng";

function urlForStop(locale: Locale, search: string, index: number) {
  return localizedPath(locale, search, 8) + "/" + trail[index].slug;
}
export function ExperiencePage() {
  const { lang } = useParams();
  const location = useLocation();
  if (!isLocale(lang))
    return <Navigate to={"/" + location.search + location.hash} replace />;
  return <Journey locale={lang} />;
}

function Journey({ locale }: { locale: Locale }) {
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const { depth, wing } = readStop(hash);
  const chapter = chapters[depth];
  const page = readPage(hash);
  const copy = journal[locale];
  const label = copy.labels[depth];
  const { t } = useTranslation("iris", { lng: locale });
  const { reduced, optedIn, setOptedIn } = useMotionPreference();
  const [failed, setFailed] = useState(false);
  const [webgl] = useState(hasWebgl2);
  const messageForm = useMessage(
    chapter === "connect" || chapter === "message",
  );
  const [paused, setPaused] = useState(false);

  const [painted, setPainted] = useState(false);
  const capable = !failed && webgl;
  const still = !capable || paused || (reduced && !optedIn);
  const active = !still && painted;
  const tour = useTrail(locale, active && depth === 8);
  const stopUrl = useCallback(
    (index: number) => urlForStop(locale, search, index),
    [locale, search],
  );
  const onPaint = useCallback(() => setPainted(true), []);
  const onFail = useCallback(() => setFailed(true), []);
  const controls = useRef<Controls>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLElement>(null);
  const root = useRef<HTMLElement>(null);
  const menu = useRef<HTMLElement>(null);
  const previous = useRef(depth);
  const url = useCallback(
    (index: number, part = -1) =>
      localizedPath(locale, search, index, "wave", part),
    [locale, search],
  );
  const open = useCallback(
    (side: Wing) => {
      if (depth === 1) {
        const chosen = side === "wave" ? 0 : 1;
        navigate(url(1, page === chosen ? -1 : chosen), { replace: true });
      } else if (depth === 10)
        navigate(
          localizedPath(
            locale,
            search,
            depth,
            wing === "wave" ? "return" : "wave",
          ),
          { replace: true },
        );
      else if (depth === 2 || depth === 3)
        navigate(url(4, depth === 3 ? 2 : 1));
      else navigate(url(neighbour(depth, 1)));
    },
    [depth, navigate, url, locale, search, wing, page],
  );
  const { run } = tour;
  const select = useCallback(
    (index: number) => {
      if (active && depth === 8) run.choose(index, performance.now());
      navigate(depth === 8 ? stopUrl(index) : url(depth, index), {
        replace: true,
      });
    },
    [active, depth, navigate, run, url, stopUrl],
  );

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.title = identity + " · " + label;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", copy.about);
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
    rememberLocale(safeLocalStorage(), locale);
  }, [locale, label, copy.about]);
  useLayoutEffect(() => {
    if (previous.current !== depth) {
      menu.current?.hidePopover?.();
      const project = projectForReturn(chapters[previous.current], chapter);
      const card = project
        ? root.current?.querySelector<HTMLAnchorElement>(
            `[data-project="${project}"]`,
          )
        : null;
      if (card) card.focus();
      else root.current?.querySelector("h1")?.focus({ preventScroll: true });
      if (!depth) controls.current?.reset();
    }
    previous.current = depth;
  }, [chapter, depth]);
  useEffect(() => {
    if (still) setPainted(false);
  }, [still]);
  useEffect(() => {
    const keyboard = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey ||
        e.defaultPrevented ||
        (menu.current?.hidePopover && menu.current.matches(":popover-open")) ||
        e.isComposing ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLInputElement && e.key !== "Escape")
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (!controls.current) return;
        controls.current.turn(e.key === "ArrowLeft" ? -0.08 : 0.08);
      } else if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Escape"
      ) {
        const current = readStop(window.location.hash);
        const dest =
          e.key === "Escape"
            ? 0
            : neighbour(current.depth, e.key === "ArrowUp" ? -1 : 1);
        if (e.repeat || dest === current.depth) return;
        navigate(localizedPath(locale, search, dest));
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [locale, navigate, search]);

  const links = routeOrder.map((i, n) => (
    <Link
      key={i}
      to={url(i)}
      aria-current={n === sectionOf(depth) ? "step" : undefined}
      aria-label={"0" + (n + 1) + " " + copy.labels[i]}
      title={copy.labels[i]}
      onClick={() => menu.current?.hidePopover?.()}
      data-past={n < sectionOf(depth)}
    >
      <span>0{n + 1}</span>
      <i />
      <b>{copy.labels[i]}</b>
    </Link>
  ));
  return (
    <main
      ref={root}
      className={css.stage}
      data-chapter={chapter}
      data-wing={wing}
      data-view={still ? "still" : painted ? "3d" : "loading"}
    >
      <div className={css.art} aria-hidden="true">
        {!active && (
          <img
            className={css.poster}
            src={
              depth === 1
                ? "/iris/inside-v02.jpg"
                : depth === 2
                  ? "/iris/projects-v04.jpg"
                  : depth === 3
                    ? "/iris/architecture-v04.jpg"
                    : depth === 5 || depth === 8
                      ? "/iris/timeline-v04.jpg"
                      : depth === 6 || depth === 7 || depth === 9
                        ? "/iris/passage-v04.jpg"
                        : "/iris/opening-v02.jpg"
            }
            alt=""
          />
        )}
        {!still && (
          <CanvasErrorBoundary fallback={null} onError={onFail}>
            <Suspense fallback={null}>
              <Pavilion
                depth={depth}
                wing={wing}
                controls={controls}
                overlay={overlay}
                details={details}
                open={open}
                run={tour.run}
                stops={tour.stops}
                page={depth === 8 ? tour.target : page}
                select={select}
                onPaint={onPaint}
                onFail={onFail}
              />
            </Suspense>
          </CanvasErrorBoundary>
        )}
      </div>
      <header className={css.header}>
        <div className={css.headLeft}>
          <Link
            className={css.brand}
            to={url(0)}
            aria-label={identity + " · " + t("home")}
            onClick={() => controls.current?.reset()}
          >
            <strong>NQS</strong>
            {depth > 0 && <span>{identity}</span>}
          </Link>
          <button
            type="button"
            className={css.contents}
            popoverTarget="sections"
          >
            {t("menu")}
            <svg
              aria-hidden="true"
              width="15"
              height="15"
              viewBox="0 0 15 15"
              fill="none"
              stroke="currentColor"
            >
              <path d="M3 5l4.5 4.5L12 5" />
            </svg>
          </button>
          <nav
            popover="auto"
            ref={menu}
            id="sections"
            aria-label={t("index")}
            className={css.menu}
          >
            {links}
          </nav>
        </div>
        <div className={css.settings}>
          {capable ? (
            <button
              className={css.motion}
              title={still ? t("motion") : t("reduce")}
              aria-label={still ? t("motion") : t("reduce")}
              onClick={() => {
                setOptedIn(still);
                setPaused(!still);
              }}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.45"
                aria-hidden="true"
              >
                {still ? (
                  <path d="M6 4l13 8-13 8Z" />
                ) : (
                  <path d="M8 5v14M16 5v14" />
                )}
              </svg>
            </button>
          ) : (
            <span className={css.fallback}>{t("fallback")}</span>
          )}
          <nav aria-label={t("language")} className={css.lang}>
            {(["vi", "en"] as const).map((l) => (
              <Link
                key={l}
                lang={l}
                aria-label={l === "vi" ? "Tiếng Việt" : "English"}
                aria-current={locale === l ? "page" : undefined}
                to={
                  depth === 8
                    ? urlForStop(l, search, tour.target)
                    : localizedPath(l, search, depth, wing, page)
                }
                replace
              >
                {l.toUpperCase()}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      {!depth ? (
        <section className={css.intro}>
          <div className={css.field}>
            01 <i /> {copy.role}
          </div>
          <h1 tabIndex={-1}>{identity}</h1>
          <p>{copy.about}</p>
          <div className={css.entry}>
            <Link className={css.action} to={url(1)}>
              <i aria-hidden="true" />
              {t("enter")}
              <Arrow />
            </Link>
            <Link className={css.action} to={url(2)}>
              {copy.labels[2]}
            </Link>
          </div>
        </section>
      ) : depth === 1 ? (
        <section
          className={css.details}
          key={chapter}
          ref={details}
          data-pane={page === 0 ? "left" : page === 1 ? "right" : undefined}
        >
          <div className={css.field}>
            02 <i /> {copy.styleContext}
          </div>
          <h1 tabIndex={-1}>
            {page < 0 ? label : t(page === 0 ? "surface" : "system")}
          </h1>
          <p aria-live="polite">
            {page < 0 ? copy.styleIntro : copy.styleDetails[page]}
          </p>
          <div className={css.choices}>
            {(["surface", "system"] as const).map((item, i) => (
              <Link
                key={item}
                to={url(1, page === i ? -1 : i)}
                replace
                aria-current={page === i ? "true" : undefined}
              >
                {active && <small aria-hidden="true">0{i + 1}</small>}
                {t(item)}
              </Link>
            ))}
          </div>
          <div className={css.actions}>
            <Link
              to={url(0)}
              aria-label={copy.labels[0]}
              title={copy.labels[0]}
            >
              <Arrow reverse />
            </Link>
            <Link className={css.next} to={url(8)}>
              {copy.labels[8]}
              <Arrow />
            </Link>
          </div>
        </section>
      ) : (
        <section
          className={css.spread}
          key={depth === 6 || depth === 7 ? "desk" : chapter}
          ref={details}
        >
          {depth === 6 || depth === 7 ? (
            <Contact
              active={active}
              locale={locale}
              message={depth === 7}
              url={url}
              form={messageForm}
            />
          ) : (
            <Chapters
              chooseStop={select}
              tour={tour}
              stopUrl={stopUrl}
              depth={depth}
              page={page}
              active={active}
              locale={locale}
              url={url}
            />
          )}
        </section>
      )}
      <Guides
        page={page}
        depth={depth}
        locale={locale}
        active={active}
        overlay={overlay}
        controls={controls}
      />
      <footer className={css.footer}>
        <nav className={css.index} aria-label={t("index")}>
          {links}
        </nav>
        {active && (
          <div className={css.controls} role="group" aria-label={t("view")}>
            <span>{depth === 0 ? t("drag") : t(modeFor(depth, page))}</span>
            <button
              aria-label={t("left")}
              title={t("left")}
              onClick={() => controls.current?.turn(-0.105)}
            >
              <Arrow reverse />
            </button>
            <button
              aria-label={t("reset")}
              title={t("reset")}
              onClick={() => controls.current?.reset()}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="7" />
                <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
              </svg>
            </button>
            <button
              aria-label={t("right")}
              title={t("right")}
              onClick={() => controls.current?.turn(0.105)}
            >
              <Arrow />
            </button>
            <small className={css.sr}>{t("keys")}</small>
          </div>
        )}
      </footer>
    </main>
  );
}
function Arrow({ reverse = false }: { reverse?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
    >
      <path
        transform={reverse ? "rotate(180 10 10)" : undefined}
        d="M2 10h15M11 4l6 6-6 6"
      />
    </svg>
  );
}
