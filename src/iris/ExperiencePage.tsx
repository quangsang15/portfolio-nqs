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
  useNavigationType,
} from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n, { isLocale } from "../i18n";
import { rememberLocale, safeLocalStorage } from "../lib/locale";
import { CanvasErrorBoundary } from "../components/CanvasErrorBoundary";
import {
  hasWebgl2,
  useMotionPreference,
} from "../hooks/usePrefersReducedMotion";
import { aboutHash, frame, localizedPath } from "./journey";
import "./copy";
import css from "./Iris.module.css";

const Pavilion = lazy(() => import("./Pavilion"));
const identity = "Nguyễn Quang Sáng";

export function ExperiencePage() {
  const { lang } = useParams();
  const location = useLocation();
  if (!isLocale(lang))
    return <Navigate to={"/" + location.search + location.hash} replace />;
  return <Journey locale={lang} />;
}

function Journey({ locale }: { locale: "en" | "vi" }) {
  const location = useLocation();
  const navigate = useNavigate();
  const action = useNavigationType();

  const { t } = useTranslation("iris", { lng: locale });
  const { reduced, optedIn, setOptedIn } = useMotionPreference();
  const [failed, setFailed] = useState(false);
  const [webgl] = useState(hasWebgl2);
  const capable = !failed && webgl;
  const still = !capable || (reduced && !optedIn);
  const pose = useRef({ progress: 0, x: 0, y: 0 });
  const screen = useRef<HTMLElement>(null);
  const target = useRef<HTMLHeadingElement>(null);
  const headline = useRef<HTMLHeadingElement>(null);
  const [about, setAbout] = useState(location.hash === aboutHash);
  const [painted, setPainted] = useState(false);
  const prev = useRef<string | null>(null);
  const focusAfter = useRef<boolean | null>(null);
  const onPaint = useCallback(() => setPainted(true), []);
  const onFail = useCallback(() => setFailed(true), []);

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.title = identity + " — " + t("field");
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
    rememberLocale(safeLocalStorage(), locale);
  }, [locale, t]);

  // The document's native scroll offset is the only source of chapter progress.
  // A locale change preserves the current view, including a partially open scene.
  useLayoutEffect(() => {
    const node = screen.current!;
    const height = () =>
      Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const update = () => {
      const f = frame(window.scrollY, height());
      pose.current.progress = still ? Number(f.about) : f.progress;
      node.style.setProperty(
        "--intro",
        String(still ? Number(!f.about) : f.intro),
      );
      node.style.setProperty(
        "--details",
        String(still ? Number(f.about) : f.details),
      );
      setAbout(f.about);
    };
    const settle = () => {
      const at = pose.current.progress >= 0.5;
      if (focusAfter.current !== at) focusAfter.current = null;
      if ((location.hash === aboutHash) !== at) {
        navigate(localizedPath(locale, location.search, at), {
          replace: true,
          state: { keep: true },
        });
      }
    };
    const resize = () => {
      const at = pose.current.progress >= 0.5;
      window.scrollTo({ top: at ? height() : 0, behavior: "instant" });
      update();
    };
    const direct = prev.current === null || action === "POP";
    if (prev.current !== location.key && (direct || !location.state?.keep)) {
      const dest = location.hash === aboutHash ? height() : 0;
      const instant = direct || still;
      focusAfter.current = direct ? null : dest > 0;
      window.scrollTo({ top: dest, behavior: instant ? "instant" : "smooth" });
    }
    prev.current = location.key;
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", resize);
    window.addEventListener("scrollend", settle);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scrollend", settle);
    };
  }, [location, navigate, action, locale, still]);

  useLayoutEffect(() => {
    if (focusAfter.current === about) {
      focusAfter.current = null;
      (about ? target : headline).current?.focus({ preventScroll: true });
    }
  }, [about]);

  useEffect(() => {
    if (still) {
      setPainted(false);
      return;
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pose.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pose.current.y = 1 - (e.clientY / window.innerHeight) * 2;
    };
    const rest = () => {
      pose.current.x = pose.current.y = 0;
    };
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", rest);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", rest);
    };
  }, [still]);

  const to = (open: boolean) => localizedPath(locale, location.search, open);
  return (
    <>
      <div className={css.snap} aria-hidden="true" />
      <div className={css.snap} aria-hidden="true" />
      <main
        className={css.stage}
        ref={screen}
        data-chapter={about ? "about" : "home"}
        data-view={still ? "still" : painted ? "3d" : "loading"}
      >
        <div className={css.art} aria-hidden="true">
          {(still || !painted) && (
            <img className={css.poster} alt="" src="/iris/view.jpg" />
          )}
          {!still && (
            <CanvasErrorBoundary fallback={null} onError={onFail}>
              <Suspense fallback={null}>
                <Pavilion pose={pose} onPaint={onPaint} onFail={onFail} />
              </Suspense>
            </CanvasErrorBoundary>
          )}
        </div>
        <header className={css.header}>
          <Link
            className={css.brand}
            to={to(false)}
            aria-label={t("home")}
            onClick={() => {
              if (!about) window.scrollTo({ top: 0 });
            }}
          >
            <strong>NQS</strong>
            <span>{identity}</span>
          </Link>
          <nav aria-label={t("language")} className={css.lang}>
            {(["vi", "en"] as const).map((l) => (
              <Link
                key={l}
                lang={l}
                aria-label={l === "vi" ? "Tiếng Việt" : "English"}
                aria-current={locale === l ? "page" : undefined}
                to={localizedPath(l, location.search, about)}
                state={{ keep: true }}
                replace
              >
                {l.toUpperCase()}
              </Link>
            ))}
          </nav>
        </header>
        <section className={css.intro} inert={about} aria-label={t("home")}>
          <h1 tabIndex={-1} ref={headline}>
            {t("title")}
            <br />
            {t("line")}
          </h1>
          <Link className={css.action} to={to(true)}>
            <i aria-hidden="true" />
            {t("enter")}
            <Arrow />
          </Link>
        </section>
        <section className={css.details} inert={!about} aria-label={t("about")}>
          <div className={css.field}>{t("field")}</div>
          <h2 tabIndex={-1} ref={target}>
            Nguyễn
            <br />
            Quang Sáng
          </h2>
          <p>{t("bio")}</p>
          <Link className={css.action} to={to(false)}>
            <i aria-hidden="true" />
            {t("back")}
            <Arrow reverse />
          </Link>
        </section>
        {reduced && capable && (
          <button
            className={css.motion}
            onClick={() => {
              setOptedIn(!optedIn);
            }}
          >
            {optedIn ? t("reduce") : t("motion")}
          </button>
        )}
        {!capable && <span className={css.motion}>{t("fallback")}</span>}
      </main>
    </>
  );
}

function Arrow({ reverse = false }: { reverse?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <path
        transform={reverse ? "rotate(180 10 10)" : undefined}
        d="M10 2v15M3.5 10.5 10 17l6.5-6.5"
      />
    </svg>
  );
}
