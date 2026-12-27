/**
 * Centralized Notification Audio (Web Audio API) & Voice Narration (Web Speech API)
 * service for Printing-client.
 *
 * - Browser-safe (lazy AudioContext unlock on first gesture; zero uncaught errors)
 * - Category-distinct calm chimes (info, success, warning, error, attendance)
 * - Sequential speech queue with cooldown dedup & burst batch summarization
 * - Role-aware filtering and per-user persisted preferences
 */

const STORAGE_PREFIX = "ita_notif_audio_prefs_";
export const PREFS_CHANGED_EVENT = "ita:notification-prefs-changed";

export const DEFAULT_AUDIO_PREFS = {
  soundEnabled: true,
  volume: 0.65,
  narrationEnabled: true,
  rate: 1.0,
  voiceURI: "",
  attendanceIndividualChime: false,
  categories: {
    jobs: true,
    payments: true,
    stock: true,
    attendance: true,
    system: true,
  },
};

let audioContext = null;
let audioUnlocked = false;
let gestureListenersAttached = false;

const recentKeys = new Map(); // dedupKey -> timestamp
const COOLDOWN_MS = 4000;

const batchBuffer = [];
let batchTimer = null;
const BATCH_WINDOW_MS = 320;

const speechQueue = [];
let isSpeaking = false;

export function unlockNotificationAudio() {
  if (typeof window === "undefined") return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    if (!audioContext) audioContext = new AudioContextClass();
    if (audioContext.state === "running") {
      audioUnlocked = true;
      return;
    }
    void audioContext
      .resume()
      .then(() => {
        audioUnlocked = true;
      })
      .catch(() => {});
  } catch {
    // Audio unavailable or blocked cleanly.
  }
}

export function initAudioGestureUnlock() {
  if (typeof document === "undefined" || gestureListenersAttached) return;
  gestureListenersAttached = true;
  document.addEventListener("pointerdown", unlockNotificationAudio, { passive: true });
  document.addEventListener("keydown", unlockNotificationAudio, { passive: true });
}

function getStorageKey(userId) {
  return `${STORAGE_PREFIX}${userId || "guest"}`;
}

export function mergeAudioPrefs(raw) {
  const safe = raw && typeof raw === "object" ? raw : {};
  return {
    ...DEFAULT_AUDIO_PREFS,
    ...safe,
    volume:
      Number.isFinite(Number(safe.volume))
        ? Math.max(0, Math.min(1, Number(safe.volume)))
        : DEFAULT_AUDIO_PREFS.volume,
    rate:
      Number.isFinite(Number(safe.rate))
        ? Math.max(0.7, Math.min(1.5, Number(safe.rate)))
        : DEFAULT_AUDIO_PREFS.rate,
    categories: {
      ...DEFAULT_AUDIO_PREFS.categories,
      ...(safe.categories && typeof safe.categories === "object" ? safe.categories : {}),
    },
  };
}

export function loadAudioPrefs(userId) {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    return mergeAudioPrefs(raw ? JSON.parse(raw) : null);
  } catch {
    return mergeAudioPrefs(null);
  }
}

export function saveAudioPrefs(userId, nextPrefs) {
  const merged = mergeAudioPrefs(nextPrefs);
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent(PREFS_CHANGED_EVENT, { detail: merged }));
  } catch {
    // Ignore storage quota errors.
  }
  return merged;
}

export function mapNotificationCategory(notification) {
  const mod = String(notification?.module || "").toUpperCase();
  const type = String(notification?.type || "").toUpperCase();
  if (mod === "JOB" || type.startsWith("JOB_")) return "jobs";
  if (mod === "PAYMENT" || type.includes("PAYMENT") || type.includes("EXPENSE") || type.includes("PRICE_LIST")) {
    return "payments";
  }
  if (mod === "STOCK" || type.includes("STOCK")) return "stock";
  if (mod === "ATTENDANCE" || type.includes("ATTENDANCE")) return "attendance";
  return "system";
}

export function mapToneType(notification, category) {
  const sev = String(notification?.severity || "").toUpperCase();
  const type = String(notification?.type || "").toUpperCase();
  if (sev === "CRITICAL" || sev === "ERROR" || type.includes("FAILED") || type.includes("OUT_OF_STOCK")) {
    return "error";
  }
  if (sev === "WARNING" || type.includes("LOW_STOCK") || type.includes("CANCELLED") || type.includes("LATE")) {
    return "warning";
  }
  if (category === "attendance") return "attendance";
  if (type.includes("COMPLETED") || type.includes("PAID") || type.includes("RECEIVED") || type.includes("CREATED")) {
    return "success";
  }
  return "info";
}

export function isCategoryAllowedForRole(category, role) {
  const r = String(role || "").toLowerCase();
  if (!r || r === "admin") return true;
  if (category === "jobs") return ["assistant", "finance", "first_manager", "second_manager", "designer", "operator", "print_operator", "garment_operator", "store_keeper"].includes(r);
  if (category === "payments") return ["finance", "first_manager", "second_manager"].includes(r);
  if (category === "stock") return ["store_keeper", "second_manager"].includes(r);
  if (category === "attendance") return false;
  return true;
}

export function playChime(toneType = "info", prefs = DEFAULT_AUDIO_PREFS, forceUnlock = false) {
  if (!prefs?.soundEnabled) return;
  if (forceUnlock) unlockNotificationAudio();
  if (!audioUnlocked || !audioContext || audioContext.state !== "running") return;

  const vol = Math.max(0.01, Math.min(1, Number(prefs.volume ?? 0.65))) * 0.14;
  try {
    const now = audioContext.currentTime;
    const playNote = (freq, startOffset, dur, wave = "sine", noteVol = vol) => {
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(noteVol, now + startOffset + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
      osc.connect(gain);
      gain.connect(audioContext.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + dur + 0.02);
    };

    switch (toneType) {
      case "success":
        playNote(587.33, 0, 0.12, "sine");
        playNote(880, 0.11, 0.18, "sine");
        break;
      case "warning":
        playNote(622.25, 0, 0.13, "triangle", vol * 0.9);
        playNote(493.88, 0.14, 0.16, "triangle", vol * 0.85);
        break;
      case "error":
        playNote(349.23, 0, 0.16, "triangle", vol * 0.95);
        playNote(277.18, 0.16, 0.22, "sine", vol * 0.9);
        break;
      case "attendance":
        playNote(830.61, 0, 0.09, "sine", vol * 0.85);
        playNote(1046.5, 0.08, 0.14, "sine", vol * 0.8);
        break;
      case "info":
      default:
        playNote(740, 0, 0.16, "sine", vol * 0.85);
        break;
    }
  } catch {
    // Keep UI resilient even if Web Audio fails.
  }
}

export function toHumanReadableSpeech(title = "", message = "") {
  const clean = (val) =>
    String(val || "")
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "")
      .replace(/\{[\s\S]*?\}/g, "")
      .replace(/\b(Error|HTTP|Status)\s*:?\s*\d{3}\b/gi, "")
      .replace(/[_/]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const t = clean(title);
  const m = clean(message);
  let text = t && m && m.toLowerCase().includes(t.toLowerCase()) ? m : [t, m].filter(Boolean).join(". ");
  if (text.length > 180) {
    text = `${text.slice(0, 177).trim()}...`;
  }
  return text;
}

export function getAvailableVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

function pumpSpeechQueue() {
  if (isSpeaking || !speechQueue.length) return;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    speechQueue.length = 0;
    return;
  }

  const next = speechQueue.shift();
  if (!next?.text) {
    pumpSpeechQueue();
    return;
  }

  try {
    const utter = new SpeechSynthesisUtterance(next.text);
    const prefs = next.prefs || DEFAULT_AUDIO_PREFS;
    utter.rate = Math.max(0.7, Math.min(1.5, Number(prefs.rate ?? 1.0)));
    utter.volume = Math.max(0, Math.min(1, Number(prefs.volume ?? 0.65)));
    if (prefs.voiceURI) {
      const voice = getAvailableVoices().find((v) => v.voiceURI === prefs.voiceURI);
      if (voice) utter.voice = voice;
    }

    isSpeaking = true;
    const finish = () => {
      isSpeaking = false;
      setTimeout(pumpSpeechQueue, 120);
    };
    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
  } catch {
    isSpeaking = false;
  }
}

function queueSpeech(text, prefs) {
  if (!text || !prefs?.narrationEnabled) return;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (speechQueue.length >= 6) speechQueue.shift();
  speechQueue.push({ text, prefs });
  pumpSpeechQueue();
}

export function replaySpeech(notification, userId) {
  const prefs = loadAudioPrefs(userId);
  const text = toHumanReadableSpeech(notification?.title, notification?.message);
  if (!text) return;
  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore browser speech cancel failures.
  }
  speechQueue.length = 0;
  isSpeaking = false;
  queueSpeech(text, { ...prefs, narrationEnabled: true });
}

export function previewSoundAndNarration(prefsOverride) {
  const prefs = mergeAudioPrefs(prefsOverride);
  unlockNotificationAudio();
  playChime("success", { ...prefs, soundEnabled: true }, true);
  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore.
  }
  speechQueue.length = 0;
  isSpeaking = false;
  if (prefs.narrationEnabled) {
    queueSpeech("Notification audio and voice narration are enabled for Taza Printing Works.", prefs);
  }
}

function flushBatch(userId, userRole) {
  batchTimer = null;
  if (!batchBuffer.length) return;
  const items = batchBuffer.splice(0, batchBuffer.length);
  const prefs = loadAudioPrefs(userId);

  if (items.length >= 3) {
    const byCat = items.reduce((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + 1;
      return acc;
    }, {});
    const dominantCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0]?.[0] || "system";
    const dominantTone = items.some((i) => i.tone === "error")
      ? "error"
      : items.some((i) => i.tone === "warning")
        ? "warning"
        : mapToneType({}, dominantCat);

    playChime(dominantTone, prefs);
    const labelMap = {
      attendance: "attendance logs",
      jobs: "job order updates",
      payments: "payment updates",
      stock: "inventory alerts",
      system: "system notifications",
    };
    const countLabel =
      Object.keys(byCat).length === 1
        ? `${items.length} new ${labelMap[dominantCat] || "notifications"} received.`
        : `${items.length} new notifications received.`;
    queueSpeech(countLabel, prefs);
    return;
  }

  for (const item of items) {
    if (!isCategoryAllowedForRole(item.category, userRole)) continue;
    playChime(item.tone, prefs);
    if (item.speechText) queueSpeech(item.speechText, prefs);
  }
}

/**
 * Triggers role-filtered sound + voice narration for a NEW incoming notification.
 * Never call on historical fetch hydration.
 */
export function notifyWithAudio(notification, { userId, role, isErrorToast = false } = {}) {
  if (!notification) return;
  const prefs = loadAudioPrefs(userId);
  const category = isErrorToast ? "system" : mapNotificationCategory(notification);
  if (!prefs.categories?.[category]) return;
  if (!isErrorToast && !isCategoryAllowedForRole(category, role)) return;

  // Individual attendance check-in/out chime toggle (always allow warnings/flags/errors).
  const rawType = String(notification?.type || "").toUpperCase();
  const rawSev = String(notification?.severity || "").toUpperCase();
  if (
    category === "attendance" &&
    !prefs.attendanceIndividualChime &&
    rawSev === "INFO" &&
    (rawType.includes("PUNCH") || rawType.includes("CHECK_"))
  ) {
    return;
  }

  const dedupKey = `${category}:${notification.title || ""}:${notification.message || ""}`;
  const now = Date.now();
  for (const [k, ts] of recentKeys.entries()) {
    if (now - ts > COOLDOWN_MS) recentKeys.delete(k);
  }
  const prevTs = recentKeys.get(dedupKey);
  if (prevTs && now - prevTs < COOLDOWN_MS) return;
  recentKeys.set(dedupKey, now);

  const tone = isErrorToast ? "error" : mapToneType(notification, category);
  const speechText = toHumanReadableSpeech(notification.title, notification.message);

  batchBuffer.push({ category, tone, speechText });
  if (!batchTimer) {
    batchTimer = setTimeout(() => flushBatch(userId, role), BATCH_WINDOW_MS);
  }
}
