import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { translate, type Language } from "../../lib/translations";

export interface NavigationGuardHandler {
  isDirty: () => boolean;
  onSave: () => Promise<boolean>;
  onDiscard: () => void;
}

interface PendingTransition {
  run: () => void;
}

interface UnsavedGuardContextValue {
  registerGuard: (handler: NavigationGuardHandler | null) => void;
  guardAction: (run: () => void) => void;
  guardedNavigate: (to: string) => void;
}

const UnsavedGuardContext = createContext<UnsavedGuardContextValue>({
  registerGuard: () => undefined,
  guardAction: (run) => run(),
  guardedNavigate: () => undefined,
});

export function useUnsavedGuard() {
  return useContext(UnsavedGuardContext);
}

export function UnsavedGuardProvider({
  language,
  children,
}: {
  language: Language;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const guardRef = useRef<NavigationGuardHandler | null>(null);
  const [pending, setPending] = useState<PendingTransition | null>(null);
  const [busy, setBusy] = useState(false);

  const registerGuard = useCallback((handler: NavigationGuardHandler | null) => {
    guardRef.current = handler;
  }, []);

  const guardAction = useCallback((run: () => void) => {
    if (guardRef.current?.isDirty()) {
      setPending({ run });
      return;
    }
    run();
  }, []);

  const guardedNavigate = useCallback(
    (to: string) => {
      guardAction(() => navigate(to));
    },
    [guardAction, navigate],
  );

  async function handleSaveAndContinue() {
    if (!pending) return;
    setBusy(true);
    try {
      const ok = (await guardRef.current?.onSave()) ?? true;
      if (ok) {
        const nextRun = pending.run;
        setPending(null);
        nextRun();
      } else {
        setPending(null);
      }
    } finally {
      setBusy(false);
    }
  }

  function handleDiscardAndContinue() {
    if (!pending) return;
    guardRef.current?.onDiscard();
    const nextRun = pending.run;
    setPending(null);
    nextRun();
  }

  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);

  return (
    <UnsavedGuardContext.Provider value={{ registerGuard, guardAction, guardedNavigate }}>
      {children}
      {pending && (
        <div
          className="ui-drawer-backdrop ui-confirm-backdrop action-alert-backdrop-layer"
          role="presentation"
        >
          <section
            className="ui-confirm-card action-alert-confirm-card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="unsaved-settings-title"
          >
            <header className="ui-drawer-header">
              <div className="ui-confirm-title">
                <AlertTriangle size={18} aria-hidden="true" />
                <h3 id="unsaved-settings-title">{text("unsavedSettingsTitle")}</h3>
              </div>
            </header>
            <p className="ui-confirm-description">{text("unsavedSettingsQuestion")}</p>
            <footer className="ui-confirm-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={handleDiscardAndContinue}
              >
                {text("discardChanges")}
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={busy}
                onClick={() => void handleSaveAndContinue()}
              >
                {busy ? text("saving") : text("saveChangesBtn")}
              </button>
            </footer>
          </section>
        </div>
      )}
    </UnsavedGuardContext.Provider>
  );
}
