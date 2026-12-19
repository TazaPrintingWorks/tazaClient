import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate, Navigate } from "react-router-dom";
import { AlertCircle, LockKeyhole } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { LanguageSwitch } from "../../components/LanguageSwitch";
import { DeveloperFooter } from "../../components/ui/DeveloperFooter";
import { ApiError } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";

const LANDING_BACKGROUNDS = [
  "/taza-landing-1.jpg",
  "/taza-landing-2.jpg",
] as const;

export function SignInPage({
  language,
  onChangeLanguage,
}: {
  language: Language;
  onChangeLanguage: (language: Language) => void;
}) {
  const { user, signIn, restoreError } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % LANDING_BACKGROUNDS.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, []);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(identifier, password);
      const state = location.state as { from?: { pathname?: string } } | null;
      navigate(state?.from?.pathname ?? "/dashboard", { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setError(text("signInError"));
      } else if (caught instanceof ApiError && caught.code === "DATABASE_UNAVAILABLE") {
        setError(text("databaseUnavailable"));
      } else if (caught instanceof ApiError && caught.status > 0) {
        setError(caught.message);
      } else {
        setError(text("apiUnavailable"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="entry-page">
      <section className="intro-panel" aria-labelledby="brand-title">
        <div className="intro-bg-carousel" aria-hidden="true">
          {LANDING_BACKGROUNDS.map((src, index) => (
            <div
              key={src}
              className={`intro-bg-slide${index === activeSlide ? " active" : ""}`}
              style={{ backgroundImage: `url(${src})` }}
            />
          ))}
        </div>
        <div className="intro-bg-overlay" aria-hidden="true" />
        <div className="intro-topline">
          <div className="brand-lockup">
            <img className="signin-brand-logo" src="/taza-logo-white.png" alt="ታዛ የህትመት ሥራዎች" />
          </div>
          <span className="edition-label">OPERATIONS · 01</span>
        </div>

        <div className="intro-copy">
          <span className="overline">TAZA PRINTING &amp; ADVERTISING</span>
          <h1 id="brand-title">
            {language === "en"
              ? "A clearer view of every job."
              : "የእያንዳንዱን ሥራ ሁኔታ በግልጽ ይመልከቱ።"}
          </h1>
          <p>
            {language === "en"
              ? "Office, design, printing, garment, and inventory work in one coordinated workspace."
              : "የቢሮ፣ የዲዛይን፣ የህትመት፣ የልብስ እና የእቃ ሥራዎች በአንድ የተቀናጀ የሥራ ቦታ።"}
          </p>
        </div>

        <div className="floor-summary" aria-label="Operations locations">
          <div><span className="floor-number">01</span><span>{text("office")}</span></div>
          <div><span className="floor-number">02</span><span>{text("largeFormat")}</span></div>
          <div><span className="floor-number">06</span><span>{text("garment")}</span></div>
        </div>
        <div className="intro-footer">
          <span>ታዛ የህትመት ሥራዎች</span>
          <span>PRINT · PRODUCE · DELIVER</span>
        </div>
      </section>

      <section className="access-panel" aria-labelledby="signin-title">
        <div className="access-toolbar">
          <span className="workspace-label">
            <span className="status-dot" />
            {text("operations")}
          </span>
          <LanguageSwitch language={language} onChange={onChangeLanguage} />
        </div>

        <div className="access-content">
          <div className="access-icon"><LockKeyhole size={21} /></div>
          <p className="overline">{text("signIn")}</p>
          <h2 id="signin-title">{text("signInTitle")}</h2>
          <p className="access-description">{text("signInDescription")}</p>

          <form className="signin-form" onSubmit={handleSubmit}>
            <label className="field-label" htmlFor="identifier">{text("identifier")}</label>
            <input
              id="identifier"
              name="identifier"
              autoComplete="username"
              required
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
            />
            <label className="field-label" htmlFor="password">{text("password")}</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {error && (
              <div className="form-error" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
            {!error && restoreError && (
              <div className="form-error" role="status">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{text("apiUnavailable")}</span>
              </div>
            )}
            <button className="primary-button signin-submit" type="submit" disabled={submitting}>
              {submitting ? text("signingIn") : text("signIn")}
            </button>
          </form>

          <div className="privacy-note">
            <LockKeyhole size={15} aria-hidden="true" />
            <div>
              <strong>{language === "en" ? "Access remains protected" : "መዳረሻው የተጠበቀ ነው"}</strong>
              <p>{language === "en" ? "Operational screens require a verified account and backend permissions." : "የሥራ ገጾች የተረጋገጠ መለያ እና የኋላ ክፍል ፈቃድ ይፈልጋሉ።"}</p>
            </div>
          </div>
        </div>
        <p className="access-footer">TAZA OPERATIONS · ACCESS CONTROLLED</p>
      </section>
      <DeveloperFooter language={language} />
    </main>
  );
}
