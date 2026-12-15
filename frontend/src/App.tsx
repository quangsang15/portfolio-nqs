import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ExperiencePage } from "./iris/ExperiencePage";
import { rootLocale, safeLocalStorage } from "./lib/locale";

/**
 * Bare-root visits honour the remembered locale preference (falling back to
 * English) instead of always landing on /en. Explicit /en and /vi URLs are
 * unaffected — they render ExperiencePage directly and (re)persist the
 * choice there. Search and hash survive the redirect.
 */
function RootRedirect() {
  const location = useLocation();
  const locale = rootLocale(safeLocalStorage());
  return (
    <Navigate to={`/${locale}${location.search}${location.hash}`} replace />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/:lang" element={<ExperiencePage />} />
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
