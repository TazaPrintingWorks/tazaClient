import { AccountSectionTabs } from "../../components/layout/AccountSectionTabs";
import { PageHeader } from "../../components/ui/PageHeader";
import { showErrorToast, showSuccessToast } from "../../components/ui/ToastProvider";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Bell, CalendarDays, Languages, Link2, Palette, Smartphone } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../auth/SessionContext";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";
import {
  applyDisplayPreferences,
  type FontFamilyPreference,
  type FontSizePreference,
  type ThemePreference,
} from "../../lib/displayPreferences";

interface UserPreferences {
  language: "EN" | "AM";
  calendarMode: "GREGORIAN" | "ETHIOPIAN";
  fontSize: FontSizePreference;
  fontFamily: FontFamilyPreference;
  theme: ThemePreference;
  telegramEnabled: boolean;
  pushEnabled: boolean;
  orderUpdates: boolean;
  designUpdates: boolean;
  productionUpdates: boolean;
  inventoryUpdates: boolean;
  billingUpdates: boolean;
}

interface TelegramStatus {
  configured: boolean;
  linked: boolean;
  username: string | null;
  linkedAt: string | null;
}

interface PushConfiguration {
  configured: boolean;
  publicKey: string | null;
}

const defaultPreferences: UserPreferences = {
  language: "EN",
  calendarMode: "GREGORIAN",
  fontSize: "MEDIUM",
  fontFamily: "INTER",
  theme: "LIGHT",
  telegramEnabled: false,
  pushEnabled: false,
  orderUpdates: true,
  designUpdates: true,
  productionUpdates: true,
  inventoryUpdates: true,
  billingUpdates: true,
};

function decodeApplicationServerKey(value: string): ArrayBuffer {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const decoded = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index += 1) bytes[index] = decoded.charCodeAt(index);
  return bytes.buffer;
}

export function SettingsPage({
  language,
  onChangeLanguage,
}: {
  language: Language;
  onChangeLanguage: (language: Language) => void;
}) {
  const { user, refreshUser } = useSession();
  const queryClient = useQueryClient();
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const preferencesQuery = useQuery({
    queryKey: ["settings", "preferences"],
    queryFn: () => apiClient.request<{ data: UserPreferences }>("/settings/preferences"),
  });
  const telegramQuery = useQuery({
    queryKey: ["settings", "telegram"],
    queryFn: () => apiClient.request<{ data: TelegramStatus }>("/settings/telegram/status"),
  });
  const pushQuery = useQuery({
    queryKey: ["settings", "push-config"],
    queryFn: () => apiClient.request<{ data: PushConfiguration }>("/settings/push/config"),
  });

  const [preferences, setPreferences] = useState<UserPreferences>(defaultPreferences);
  const savedPreferencesRef = useRef(user?.preferences);
  savedPreferencesRef.current = user?.preferences;
  const [saving, setSaving] = useState(false);
  const [busyIntegration, setBusyIntegration] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const telegram = telegramQuery.data?.data;
  const push = pushQuery.data?.data;

  useEffect(() => {
    if (preferencesQuery.data?.data) {
      setPreferences(preferencesQuery.data.data);
      applyDisplayPreferences(preferencesQuery.data.data, true);
    }
  }, [preferencesQuery.data?.data]);

  // Revert unsaved live preview only when the user leaves Settings without saving.
  useEffect(() => {
    return () => {
      if (savedPreferencesRef.current) {
        applyDisplayPreferences(savedPreferencesRef.current, false);
      }
    };
  }, []);

  const categoryOptions = useMemo(() => [
    { key: "orderUpdates" as const, label: "orderNotifications" as const },
    { key: "designUpdates" as const, label: "designNotifications" as const },
    { key: "productionUpdates" as const, label: "productionNotifications" as const },
    { key: "inventoryUpdates" as const, label: "inventoryNotifications" as const },
    { key: "billingUpdates" as const, label: "billingNotifications" as const },
  ], []);

  function updatePreference<Key extends keyof UserPreferences>(key: Key, value: UserPreferences[Key]) {
    setPreferences((current) => {
      const next = { ...current, [key]: value };
      if (key === "fontSize" || key === "fontFamily" || key === "theme") {
        applyDisplayPreferences(next, false);
      }
      return next;
    });
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await apiClient.request<{ data: UserPreferences }>("/settings/preferences", {
        method: "PUT",
        body: JSON.stringify(preferences),
      });
      setPreferences(response.data);
      applyDisplayPreferences(response.data, true);
      await refreshUser();
      onChangeLanguage(response.data.language === "AM" ? "am" : "en");
      setMessage(text("settingsSaved"));
      showSuccessToast(text("settingsSaved"));
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
    } catch (requestError) {
      const msg = requestError instanceof ApiError ? requestError.message : text("saveFailed");
      setError(msg);
      showErrorToast(msg);
    } finally {
      setSaving(false);
    }
  }

  async function linkTelegram() {
    setBusyIntegration(true);
    setError("");
    try {
      const response = await apiClient.request<{ data: { deepLink: string; expiresAt: string } }>("/settings/telegram/link", { method: "POST" });
      setBusyIntegration(false);
      window.location.assign(response.data.deepLink);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : text("integrationFailed"));
      setBusyIntegration(false);
    }
  }

  async function unlinkTelegram() {
    setBusyIntegration(true);
    setError("");
    try {
      await apiClient.request("/settings/telegram/link", { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: ["settings", "telegram"] });
      setPreferences((current) => ({ ...current, telegramEnabled: false }));
      setMessage(text("telegramUnlinked"));
      showSuccessToast(text("telegramUnlinked"));
    } catch (requestError) {
      const msg = requestError instanceof ApiError ? requestError.message : text("integrationFailed");
      setError(msg);
      showErrorToast(msg);
    } finally {
      setBusyIntegration(false);
    }
  }

  async function enableBrowserPush() {
    setBusyIntegration(true);
    setError("");
    setMessage("");
    try {
      if (!push?.configured || !push.publicKey) throw new Error(text("pushNotConfigured"));
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        throw new Error(text("pushUnsupported"));
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error(text("pushPermissionDenied"));

      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationServerKey(push.publicKey),
      });
      const serialized = subscription.toJSON();
      if (!serialized.endpoint || !serialized.keys?.p256dh || !serialized.keys.auth) {
        throw new Error(text("pushSubscriptionInvalid"));
      }

      await apiClient.request("/settings/push/subscriptions", {
        method: "POST",
        body: JSON.stringify({
          endpoint: serialized.endpoint,
          keys: { p256dh: serialized.keys.p256dh, auth: serialized.keys.auth },
        }),
      });
      setPreferences((current) => ({ ...current, pushEnabled: true }));
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
      setMessage(text("browserPushEnabled"));
      showSuccessToast(text("browserPushEnabled"));
    } catch (requestError) {
      const msg = requestError instanceof ApiError ? requestError.message : requestError instanceof Error ? requestError.message : text("integrationFailed");
      setError(msg);
      showErrorToast(msg);
    } finally {
      setBusyIntegration(false);
    }
  }

  async function disableBrowserPush() {
    setBusyIntegration(true);
    setError("");
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription?.endpoint) {
        await apiClient.request("/settings/push/subscriptions", {
          method: "DELETE",
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      setPreferences((current) => ({ ...current, pushEnabled: false }));
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
      setMessage(text("browserPushDisabled"));
      showSuccessToast(text("browserPushDisabled"));
    } catch (requestError) {
      const msg = requestError instanceof ApiError ? requestError.message : text("integrationFailed");
      setError(msg);
      showErrorToast(msg);
    } finally {
      setBusyIntegration(false);
    }
  }

  if (preferencesQuery.isPending) {
    return <section className="content-card state-message"><span className="loading-mark" /><p>{text("loading")}</p></section>;
  }

  if (preferencesQuery.isError) {
    return (
      <section className="content-card state-message state-error" role="alert">
        <p>{text("loadFailed")}</p>
        <button className="secondary-button" type="button" onClick={() => void preferencesQuery.refetch()}>{text("retry")}</button>
      </section>
    );
  }

  return (
    <div className="page-stack settings-page">
      <AccountSectionTabs language={language} />
      <PageHeader
        eyebrow={text("personalPreferences")}
        title={text("settings")}
        subtitle={text("settingsHelp")}
      />

      {error && <p className="form-feedback error" role="alert">{error}</p>}
      {message && <p className="form-feedback success" role="status">{message}</p>}

      <form className="settings-form" onSubmit={(event) => void saveSettings(event)}>
        <section className="content-card settings-section">
          <div className="settings-section-heading">
            <span className="settings-section-icon"><Languages size={19} /></span>
            <div><h3>{text("displayPreferences")}</h3><p>{text("displayPreferencesHelp")}</p></div>
          </div>
          <div className="settings-control-grid">
            <label>
              <span>{text("preferredLanguage")}</span>
              <select value={preferences.language} onChange={(event) => updatePreference("language", event.target.value as UserPreferences["language"])}>
                <option value="EN">English</option>
                <option value="AM">አማርኛ</option>
              </select>
            </label>
            <label>
              <span>{text("calendarMode")}</span>
              <select value={preferences.calendarMode} onChange={(event) => updatePreference("calendarMode", event.target.value as UserPreferences["calendarMode"])}>
                <option value="GREGORIAN">{text("gregorianCalendar")}</option>
                <option value="ETHIOPIAN">{text("ethiopianCalendar")}</option>
              </select>
            </label>
            <label>
              <span>{text("textAndFontSize")}</span>
              <select value={preferences.fontSize} onChange={(event) => updatePreference("fontSize", event.target.value as FontSizePreference)}>
                <option value="XS">{text("fontSizeXs")}</option>
                <option value="SMALL">{text("fontSizeSmall")}</option>
                <option value="MEDIUM">{text("fontSizeMedium")}</option>
                <option value="LARGE">{text("fontSizeLarge")}</option>
                <option value="EXTRA_LARGE">{text("fontSizeExtraLarge")}</option>
                <option value="HUGE">{text("fontSizeHuge")}</option>
              </select>
            </label>
            <label>
              <span>{text("fontFamily")}</span>
              <select value={preferences.fontFamily} onChange={(event) => updatePreference("fontFamily", event.target.value as FontFamilyPreference)}>
                <option value="INTER">{text("fontFamilyInter")}</option>
                <option value="PLUS_JAKARTA">{text("fontFamilyPlusJakarta")}</option>
                <option value="IBM_PLEX">{text("fontFamilyIbmPlex")}</option>
                <option value="ROBOTO">{text("fontFamilyRoboto")}</option>
                <option value="SYSTEM">{text("fontFamilySystem")}</option>
                <option value="SERIF">{text("fontFamilySerif")}</option>
                <option value="MONO">{text("fontFamilyMono")}</option>
              </select>
            </label>
            <label>
              <span>{text("themeOption")}</span>
              <select value={preferences.theme} onChange={(event) => updatePreference("theme", event.target.value as ThemePreference)}>
                <option value="LIGHT">{text("themeLight")}</option>
                <option value="WARM">{text("themeWarm")}</option>
                <option value="SLATE">{text("themeSlate")}</option>
                <option value="FOREST">{text("themeForest")}</option>
                <option value="DARK">{text("themeDark")}</option>
                <option value="HIGH_CONTRAST">{text("themeHighContrast")}</option>
              </select>
            </label>
          </div>
          <div className="settings-display-preview" aria-live="polite">
            <div className="settings-display-preview-header">
              <span className="settings-preview-label"><Palette size={15} aria-hidden="true" /> {text("displayPreviewTitle")}</span>
              <span className="status-badge status-design_approved">{text("statusDesignApproved")}</span>
            </div>
            <p>{text("displayPreviewBody")}</p>
            <small>{formatDateForUser(new Date(), language, preferences.calendarMode, "fullDate")}</small>
          </div>
        </section>

        <section className="content-card settings-section">
          <div className="settings-section-heading">
            <span className="settings-section-icon"><Bell size={19} /></span>
            <div>
              <h3>{text("notificationSettings")}</h3>
              <p>{text("inAppInboxAlwaysOn")}</p>
              <small>{text("criticalAlertsAlwaysOnNote")}</small>
            </div>
          </div>
          <div className="settings-toggle-list">
            {categoryOptions.map((option) => (
              <label className="settings-toggle-row" key={option.key}>
                <span>{text(option.label)}</span>
                <input type="checkbox" checked={preferences[option.key]} onChange={(event) => updatePreference(option.key, event.target.checked)} />
              </label>
            ))}
          </div>
        </section>

        <section className="content-card settings-section">
          <div className="settings-section-heading">
            <span className="settings-section-icon"><Link2 size={19} /></span>
            <div><h3>{text("telegramIntegration")}</h3><p>{telegram?.linked ? text("telegramLinked") : text("telegramNotLinked")}</p></div>
          </div>
          {!telegram?.configured ? (
            <p className="settings-integration-note">{text("telegramNotConfigured")}</p>
          ) : (
            <div className="settings-integration-row">
              <div><strong>{telegram.linked ? `@${telegram.username ?? "Telegram account"}` : text("telegramNotLinked")}</strong><small>{telegram.linkedAt ? formatDateForUser(telegram.linkedAt, language, preferences.calendarMode, "dateTime") : text("telegramPrivateLinkHelp")}</small></div>
              {telegram.linked ? (
                <button type="button" className="secondary-button" disabled={busyIntegration} onClick={() => void unlinkTelegram()}>{text("unlinkTelegram")}</button>
              ) : (
                <button type="button" className="secondary-button" disabled={busyIntegration} onClick={() => void linkTelegram()}>{text("linkTelegram")}</button>
              )}
            </div>
          )}
          <label className="settings-toggle-row">
            <span>{text("telegramNotifications")}</span>
            <input type="checkbox" checked={preferences.telegramEnabled} disabled={!telegram?.configured || !telegram.linked} onChange={(event) => updatePreference("telegramEnabled", event.target.checked)} />
          </label>
        </section>

        <section className="content-card settings-section">
          <div className="settings-section-heading">
            <span className="settings-section-icon"><Smartphone size={19} /></span>
            <div><h3>{text("browserNotifications")}</h3><p>{push?.configured ? text("browserPushConfigured") : text("pushNotConfigured")}</p></div>
          </div>
          <div className="settings-integration-row">
            <div><strong>{preferences.pushEnabled ? text("browserPushEnabled") : text("browserPushDisabled")}</strong><small>{text("browserPushHelp")}</small></div>
            {preferences.pushEnabled ? (
              <button type="button" className="secondary-button" disabled={busyIntegration} onClick={() => void disableBrowserPush()}>{text("disableBrowserNotifications")}</button>
            ) : (
              <button type="button" className="secondary-button" disabled={busyIntegration || !push?.configured} onClick={() => void enableBrowserPush()}>{text("enableBrowserNotifications")}</button>
            )}
          </div>
        </section>

        <div className="settings-save-row">
          <span><CalendarDays size={16} /> {text("settingsSaveNote")}</span>
          <button className="primary-button" type="submit" disabled={saving}>{saving ? text("saving") : text("saveSettings")}</button>
        </div>
      </form>
    </div>
  );
}
