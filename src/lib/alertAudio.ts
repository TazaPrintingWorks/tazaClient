import type { Language } from "./translations";

let audioContextInstance: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioContextInstance) {
    try {
      audioContextInstance = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioContextInstance.state === "suspended") {
    void audioContextInstance.resume().catch(() => undefined);
  }
  return audioContextInstance;
}

/** Plays a crisp two-tone attention chime for incoming action alerts. */
export function playActionAlertSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const tones = [
      { freq: 659.25, start: 0, dur: 0.16 },
      { freq: 880, start: 0.18, dur: 0.24 },
      { freq: 1046.5, start: 0.44, dur: 0.28 },
    ];
    for (const tone of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(tone.freq, now + tone.start);
      gain.gain.setValueAtTime(0.001, now + tone.start);
      gain.gain.exponentialRampToValueAtTime(0.18, now + tone.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + tone.start + tone.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + tone.start);
      osc.stop(now + tone.start + tone.dur + 0.02);
    }
  } catch {
    // Ignore Web Audio blocks when browser autoplay policy restricts audio before first gesture.
  }
}

/** Speaks the notification headline and instruction using Web Speech API. */
export function speakActionAlert(text: string, language: Language): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices();
    const preferredVoice = language === "am"
      ? voices.find((voice) => voice.lang.toLowerCase().startsWith("am"))
      : voices.find((voice) => voice.lang.toLowerCase().startsWith("en"));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    } else {
      utterance.lang = language === "am" ? "am-ET" : "en-US";
    }
    utterance.rate = 0.98;
    utterance.pitch = 1;
    synth.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on unsupported runtimes.
  }
}

export function stopActionAlertSpeech(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cleanup errors.
  }
}
