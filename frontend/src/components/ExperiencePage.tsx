import {
  Suspense,
  lazy,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Navigate,
  useLocation,
  useNavigate,
  useNavigationType,
  useParams,
} from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import i18n, { isLocale } from "../i18n";
import { rememberLocale, safeLocalStorage } from "../lib/locale";
import {
  captureLayoutAnchor,
  restoreLayoutAnchor,
  type LayoutAnchor,
} from "../lib/motionFocus";
import {
  WORK_KEYS,
  WORK_STUDY_IDS,
  localizedHashPath,
  scrollIntentFor,
  navigateToTarget,
  scrollToTargetId,
} from "../lib/siteNavigation";
import { CanvasErrorBoundary } from "./CanvasErrorBoundary";
import {
  hasWebgl2,
  useMotionPreference,
  shouldUseFallback,
} from "../hooks/usePrefersReducedMotion";
const ExperienceCanvas = lazy(async () => {
  const mod = await import("../scene/ExperienceCanvas");
  return { default: mod.ExperienceCanvas };
});
import type { ExperienceState } from "../scene/SpectralScene";
import { Header } from "./Header";
import styles from "../App.module.css";

gsap.registerPlugin(ScrollTrigger);

const PRINCIPLE_KEYS = ["one", "two", "three"] as const;

/**
 * One integrated experience: shared canvas behind everything, a reversible
 * scroll-driven reveal (hero → opened strata → next experience), then direct
 * content sections. GSAP is the sole writer of `progress`; the render loop
 * only reads it. Fallback mode stacks the same content in reading order.
 */
export function ExperiencePage() {
  const { lang: langParam } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();

  const experience = useRef<ExperienceState>({
    progress: 0,
    pointer: { x: 0, y: 0 },
  });
  const stageRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const motionButtonRef = useRef<HTMLButtonElement>(null);
  const layoutAnchor = useRef<LayoutAnchor | null>(null);
  const [motionControlPinned, setMotionControlPinned] = useState(false);

  const { reduced: reducedMotion, optedIn, setOptedIn } = useMotionPreference();
  const [webglOk] = useState(hasWebgl2);
  const [contextLost, setContextLost] = useState(false);
  // Set by CanvasErrorBoundary when the lazy canvas chunk fails to load or
  // the renderer/scene throws during initialisation: switch to the stacked
  // fallback instead of losing the whole page to an uncaught render error.
  const [canvasFailed, setCanvasFailed] = useState(false);
  const graphicsAvailable = webglOk && !contextLost && !canvasFailed;
  const fallback = shouldUseFallback(reducedMotion, optedIn, graphicsAvailable);
  const motionActive = reducedMotion && optedIn && graphicsAvailable;

  useLayoutEffect(() => {
    const anchor = layoutAnchor.current;
    layoutAnchor.current = null;
    restoreLayoutAnchor(anchor, (delta) =>
      window.scrollBy({ top: delta, behavior: "instant" }),
    );
  }, [fallback]);

  const toggleMotion = () => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("main > section"),
    );
    layoutAnchor.current = captureLayoutAnchor(sections, 100);
    setMotionControlPinned(true);
    setOptedIn((current) => !current);
  };

  const lang = isLocale(langParam) ? langParam : "en";

  // Locale switches restore their saved position; direct loads and history
  // navigation continue to follow their section hash.
  // Only call changeLanguage when the language actually differs, and keep
  // `t` out of the deps: i18next emits `languageChanged` (→ a new `t`
  // identity via useTranslation) on every changeLanguage call, even for the
  // same language, so depending on `t` here looped render → effect → emit
  // until React's maximum-update-depth guard crashed the page to blank.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (i18n.language !== lang) {
        await i18n.changeLanguage(lang);
      }
      if (cancelled) return;
      document.documentElement.lang = lang;
      document.title = i18n.t("meta.title");
    })();
    if (isLocale(langParam)) {
      rememberLocale(safeLocalStorage(), langParam);
    }
    const intent = scrollIntentFor({
      hash: location.hash,
      navigationType,
      state: location.state,
    });
    if (intent.type === "section") {
      const id = intent.id;
      requestAnimationFrame(() => scrollToTargetId(id));
    } else if (intent.type === "restore") {
      const y = intent.y;
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
    return () => {
      cancelled = true;
    };
  }, [
    lang,
    langParam,
    location.key,
    location.hash,
    location.state,
    navigationType,
  ]);

  // The one scroll timeline. Writes progress into the shared ref and
  // cross-fades the hero into the "next experience" overlay. Reversible:
  // scrolling up retraces the same timeline.
  useEffect(() => {
    if (fallback) {
      experience.current.progress = 0;
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = "scaleX(0)";
      }
      return;
    }
    const ctx = gsap.context(() => {
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: stageRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.5,
          onUpdate: (self) => {
            experience.current.progress = self.progress;
            if (progressBarRef.current) {
              progressBarRef.current.style.transform = `scaleX(${self.progress})`;
            }
          },
        },
      });
      timeline
        .fromTo(
          heroRef.current,
          { autoAlpha: 1, y: 0 },
          { autoAlpha: 0, y: -70, duration: 0.3 },
          0,
        )
        .fromTo(
          introRef.current,
          { autoAlpha: 0, y: 70 },
          { autoAlpha: 1, y: 0, duration: 0.36 },
          0.26,
        )
        .to({}, { duration: 0.3 }, 0.62);
    }, stageRef);
    return () => ctx.revert();
  }, [fallback]);

  // In-page anchors (skip link, pill links, study links): navigate through
  // the router so the hash/history stay consistent, and scroll directly
  // when the target is already the current hash (no router change occurs).
  // Keyboard activation reaches the same handler via native anchor clicks.
  const visitTarget = (id: string) => {
    navigateToTarget(
      location,
      lang,
      id,
      (path) => void navigate(path),
      scrollToTargetId,
    );
  };
  const goToTarget = (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    visitTarget(id);
  };

  // Keyboard- and touch-accessible equivalents of the three canvas nodes:
  // one link per sample study, rendered in both the canvas intro overlay
  // and the fallback stacking.
  const studyLinks = (
    <div className={styles.nodeLinkRow}>
      {WORK_KEYS.map((key, i) => (
        <a
          key={key}
          className={styles.nodeLink}
          href={localizedHashPath(lang, WORK_STUDY_IDS[i], location.search)}
          onClick={goToTarget(WORK_STUDY_IDS[i])}
        >
          {t(`work.${key}.title`)}
        </a>
      ))}
    </div>
  );

  if (!isLocale(langParam)) {
    return <Navigate to="/en" replace />;
  }

  return (
    <div>
      <a
        className={styles.skipLink}
        href={localizedHashPath(lang, "main", location.search)}
        onClick={goToTarget("main")}
      >
        {t("a11y.skipToContent")}
      </a>
      <Header lang={lang} />
      {reducedMotion ? (
        <aside
          className={`${styles.motionChoice} ${motionActive || motionControlPinned ? styles.motionChoiceActive : ""}`}
          aria-label={t("motion.label")}
        >
          <p
            className={
              (optedIn && graphicsAvailable) || motionControlPinned
                ? styles.srOnly
                : undefined
            }
          >
            {t(graphicsAvailable ? "motion.explanation" : "motion.unavailable")}
          </p>
          {graphicsAvailable ? (
            <button ref={motionButtonRef} type="button" onClick={toggleMotion}>
              {t(optedIn ? "motion.reset" : "motion.enable")}
            </button>
          ) : null}
        </aside>
      ) : null}
      {!fallback ? (
        <CanvasErrorBoundary onError={() => setCanvasFailed(true)}>
          <Suspense fallback={null}>
            <ExperienceCanvas
              state={experience}
              onSelectTarget={visitTarget}
              onContextLost={() => setContextLost(true)}
            />
          </Suspense>
        </CanvasErrorBoundary>
      ) : null}

      <div className={styles.progressTrack} aria-hidden="true">
        <div ref={progressBarRef} className={styles.progressBar} />
      </div>
      <p className={styles.srOnly}>{t("a11y.scrollProgress")}</p>

      <main id="main" tabIndex={-1} className={styles.mainContent}>
        <section
          ref={stageRef}
          id="top"
          tabIndex={-1}
          className={fallback ? styles.fallbackStage : styles.stage}
          aria-label={t("nav.experience")}
        >
          {fallback ? (
            <>
              <div className={styles.fallbackArt} aria-hidden="true" />
              <div className={`${styles.layer} ${styles.fallbackLayer}`}>
                <p className={styles.eyebrow}>{t("hero.eyebrow")}</p>
                <h1 className={styles.heroTitle}>
                  {t("hero.titleLine1")} <em>{t("hero.titleLine2")}</em>
                </h1>
                <p className={styles.lead}>{t("hero.lead")}</p>
                <a
                  className={styles.pillLink}
                  href={localizedHashPath(lang, "work", location.search)}
                  onClick={goToTarget("work")}
                >
                  {t("hero.skipIntro")}
                </a>
              </div>
              <div className={`${styles.layer} ${styles.fallbackLayer}`}>
                <p className={styles.eyebrow}>{t("intro.eyebrow")}</p>
                <h2 className={styles.introTitle}>{t("intro.title")}</h2>
                <p className={styles.lead}>{t("intro.lead")}</p>
                {studyLinks}
              </div>
            </>
          ) : (
            <div className={styles.stageViewport}>
              <div ref={heroRef} className={styles.layer}>
                <p className={styles.eyebrow}>{t("hero.eyebrow")}</p>
                <h1 className={styles.heroTitle}>
                  {t("hero.titleLine1")} <em>{t("hero.titleLine2")}</em>
                </h1>
                <p className={styles.lead}>{t("hero.lead")}</p>
                <div className={styles.hintRow}>
                  <span>{t("hero.scrollHint")}</span>
                  <span className={styles.chevron} aria-hidden="true" />
                  <span>{t("hero.reverseHint")}</span>
                </div>
                <a
                  className={styles.pillLink}
                  href={localizedHashPath(lang, "work", location.search)}
                  onClick={goToTarget("work")}
                >
                  {t("hero.skipIntro")}
                </a>
              </div>
              <div
                ref={introRef}
                className={styles.layer}
                style={{ opacity: 0 }}
              >
                <p className={styles.eyebrow}>{t("intro.eyebrow")}</p>
                <h2 className={styles.introTitle}>{t("intro.title")}</h2>
                <p className={styles.lead}>{t("intro.lead")}</p>
                {studyLinks}
                <div className={styles.hintRow}>
                  <span>{t("intro.continueHint")}</span>
                  <span className={styles.chevron} aria-hidden="true" />
                </div>
              </div>
            </div>
          )}
        </section>

        <section
          id="work"
          tabIndex={-1}
          className={styles.sectionPanel}
          aria-labelledby="work-title"
        >
          <div className={styles.sectionInner}>
            <p className={styles.eyebrow}>{t("work.eyebrow")}</p>
            <h2 id="work-title" className={styles.sectionTitle}>
              {t("work.title")}
            </h2>
            <p className={styles.sectionNote}>{t("work.note")}</p>
            <div className={styles.cardGrid}>
              {WORK_KEYS.map((key, i) => (
                <article
                  key={key}
                  id={WORK_STUDY_IDS[i]}
                  tabIndex={-1}
                  className={styles.card}
                >
                  <p className={styles.cardTag}>{t(`work.${key}.tag`)}</p>
                  <h3 className={styles.cardTitle}>{t(`work.${key}.title`)}</h3>
                  <p className={styles.cardBody}>{t(`work.${key}.body`)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="principles"
          tabIndex={-1}
          className={styles.section}
          aria-labelledby="principles-title"
        >
          <p className={styles.eyebrow}>{t("principles.eyebrow")}</p>
          <h2 id="principles-title" className={styles.sectionTitle}>
            {t("principles.title")}
          </h2>
          <div>
            {PRINCIPLE_KEYS.map((key, i) => (
              <div key={key} className={styles.principleRow}>
                <span className={styles.principleIndex} aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className={styles.principleTitle}>
                    {t(`principles.${key}.title`)}
                  </h3>
                  <p className={styles.principleBody}>
                    {t(`principles.${key}.body`)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          id="contact"
          tabIndex={-1}
          className={styles.sectionPanel}
          aria-labelledby="contact-title"
        >
          <div className={styles.sectionInner}>
            <p className={styles.eyebrow}>{t("contact.eyebrow")}</p>
            <h2 id="contact-title" className={styles.sectionTitle}>
              {t("contact.title")}
            </h2>
            <p className={styles.contactBody}>{t("contact.body")}</p>
            <a
              className={styles.pillLink}
              href={localizedHashPath(lang, "top", location.search)}
              onClick={goToTarget("top")}
            >
              {t("contact.top")}
            </a>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>{t("footer.note")}</span>
        {fallback ? <span>{t("footer.fallback")}</span> : null}
      </footer>
    </div>
  );
}
