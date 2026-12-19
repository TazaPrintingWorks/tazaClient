import { translate, type Language } from "../../lib/translations";

export function DeveloperFooter({ language }: { language: Language }) {
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const year = new Date().getFullYear();
  return (
    <footer className="developer-footer">
      <div className="developer-footer-inner">
        <span>&copy; {year} {text("allRightsReserved")}</span>
        <span className="developer-footer-dot" aria-hidden="true">·</span>
        <span>
          {text("developedByPrefix")}{" "}
          <a
            href="https://mulutilacodecomp.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
          >
            MT-Technology (previously MuluTilaCodeCamp)
          </a>
        </span>
      </div>
    </footer>
  );
}
