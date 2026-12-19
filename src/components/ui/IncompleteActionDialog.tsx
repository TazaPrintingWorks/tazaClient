import { AlertTriangle, BookmarkCheck, Play, X } from "lucide-react";
import { translate, type Language } from "../../lib/translations";

export function IncompleteActionDialog({
  open,
  language,
  actionTitle,
  suggestion,
  onContinue,
  onSaveAndLeave,
}: {
  open: boolean;
  language: Language;
  actionTitle: string;
  suggestion: string;
  onContinue: () => void;
  onSaveAndLeave: () => void;
}) {
  if (!open) return null;
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);

  return (
    <div
      className="ui-drawer-backdrop ui-confirm-backdrop action-alert-backdrop-layer"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onContinue();
      }}
    >
      <section
        className="ui-confirm-card action-alert-confirm-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="incomplete-action-title"
      >
        <header className="ui-drawer-header">
          <div className="ui-confirm-title">
            <AlertTriangle size={18} aria-hidden="true" />
            <h3 id="incomplete-action-title">
              {text("incompleteActionTitle")}: {actionTitle}
            </h3>
          </div>
          <button
            type="button"
            className="secondary-button ui-drawer-close"
            onClick={onContinue}
            aria-label={text("incompleteActionContinue")}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="ui-confirm-description page-stack" style={{ gap: "10px" }}>
          <p style={{ margin: 0 }}>{text("incompleteActionDesc")}</p>
          <div className="incomplete-suggestion-box">
            <strong>{text("suggestionLabel")}</strong>
            <p style={{ margin: 0 }}>{suggestion}</p>
          </div>
        </div>

        <footer className="ui-confirm-actions">
          <button type="button" className="secondary-button" onClick={onSaveAndLeave}>
            <BookmarkCheck size={15} aria-hidden="true" />
            <span>{text("incompleteActionSaveLeave")}</span>
          </button>
          <button type="button" className="primary-button" onClick={onContinue}>
            <Play size={15} aria-hidden="true" />
            <span>{text("incompleteActionContinue")}</span>
          </button>
        </footer>
      </section>
    </div>
  );
}
