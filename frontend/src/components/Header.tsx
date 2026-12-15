import type { MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { Locale } from "../i18n";
import { rememberLocale, safeLocalStorage } from "../lib/locale";
import {
  localeSwitchState,
  localizedHashPath,
  scrollToTargetId,
} from "../lib/siteNavigation";
import styles from "./Header.module.css";

interface HeaderProps {
  lang: Locale;
}

export function Header({ lang }: HeaderProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const switchLang = (target: Locale) => {
    if (target === lang) return;
    // Remember the preference so a later bare-root visit returns here,
    // and preserve logical location (scroll position + current hash).
    rememberLocale(safeLocalStorage(), target);
    void navigate(`/${target}${location.search}${location.hash}`, {
      state: localeSwitchState(window.scrollY),
    });
  };

  // React Router updates the hash without scrolling; ExperiencePage reacts
  // to hash changes for different-hash navigations. Clicking the link for
  // the section already named in the URL produces no router change, so
  // scroll (and focus) directly in that case.
  const sectionClick =
    (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
      if (
        location.pathname === `/${lang}` &&
        location.hash === `#${id}` &&
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey
      ) {
        event.preventDefault();
        scrollToTargetId(id);
      }
    };

  return (
    <header className={styles.header}>
      <Link
        className={styles.brand}
        to={localizedHashPath(lang, "top", location.search)}
        aria-label={t("nav.brand")}
        onClick={sectionClick("top")}
      >
        <span className={styles.brandMark}>{t("nav.brand")}</span>
        <span className={styles.brandSuffix}>{t("nav.brandSuffix")}</span>
      </Link>
      <nav className={styles.nav} aria-label={t("a11y.mainNavigation")}>
        <Link
          className={styles.navLink}
          to={localizedHashPath(lang, "top", location.search)}
          onClick={sectionClick("top")}
        >
          {t("nav.experience")}
        </Link>
        <Link
          className={styles.navLink}
          to={localizedHashPath(lang, "work", location.search)}
          onClick={sectionClick("work")}
        >
          {t("nav.work")}
        </Link>
        <Link
          className={styles.navLink}
          to={localizedHashPath(lang, "principles", location.search)}
          onClick={sectionClick("principles")}
        >
          {t("nav.principles")}
        </Link>
        <Link
          className={styles.navLink}
          to={localizedHashPath(lang, "contact", location.search)}
          onClick={sectionClick("contact")}
        >
          {t("nav.contact")}
        </Link>
        <div
          className={styles.langSwitch}
          role="group"
          aria-label={t("a11y.languageLabel")}
        >
          <button
            type="button"
            className={styles.langButton}
            aria-pressed={lang === "vi"}
            onClick={() => switchLang("vi")}
          >
            VI
          </button>
          <button
            type="button"
            className={styles.langButton}
            aria-pressed={lang === "en"}
            onClick={() => switchLang("en")}
          >
            EN
          </button>
        </div>
      </nav>
    </header>
  );
}
