export interface VoiceConfig {
  enabled: boolean;
  voiceName?: string;
  rate?: number;
  volume?: number;
  lang?: string;
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isTtsSupported()) return [];
  return window.speechSynthesis.getVoices();
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore browser quirks
  }
}

export function languageToBcp47(language?: string): string {
  switch (language) {
    case 'हिन्दी':
      return 'hi-IN';
    case 'मराठी':
      return 'mr-IN';
    case 'Español':
      return 'es-ES';
    case 'Français':
      return 'fr-FR';
    case 'العربية':
      return 'ar-SA';
    case 'Deutsch':
      return 'de-DE';
    case '日本語':
      return 'ja-JP';
    default:
      return 'en-US';
  }
}

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onBlocked?: () => void;
  onError?: (err: string) => void;
}

/** Speaks text via browser SpeechSynthesis and detects autoplay blocking cleanly. */
export function speakText(text: string, config: VoiceConfig, callbacks: SpeakCallbacks = {}): void {
  const clean = text.trim();
  if (!clean || !isTtsSupported()) {
    callbacks.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }

  const utterance = new SpeechSynthesisUtterance(clean);
  const bcp47 = languageToBcp47(config.lang);
  utterance.lang = bcp47;
  utterance.rate = Math.min(2, Math.max(0.5, config.rate ?? 1));
  utterance.volume = Math.min(1, Math.max(0, config.volume ?? 1));

  const voices = window.speechSynthesis.getVoices();
  if (config.voiceName) {
    const matched = voices.find((v) => v.name === config.voiceName);
    if (matched) utterance.voice = matched;
  } else {
    const langPrefix = bcp47.split('-')[0].toLowerCase();
    const preferred =
      voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase() && /natural|neural|google|microsoft|samantha|aria|zira/i.test(v.name)) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ??
      null;
    if (preferred) utterance.voice = preferred;
  }

  let started = false;
  let finished = false;

  // Detect silent autoplay blocks (Chrome/Edge may never fire onstart or onerror when user hasn't interacted yet)
  const blockTimer = window.setTimeout(() => {
    if (!started && !finished) {
      finished = true;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      callbacks.onBlocked?.();
    }
  }, 1100);

  utterance.onstart = () => {
    if (finished) return;
    started = true;
    window.clearTimeout(blockTimer);
    callbacks.onStart?.();
  };

  utterance.onend = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(blockTimer);
    callbacks.onEnd?.();
  };

  utterance.onerror = (event) => {
    if (finished) return;
    finished = true;
    window.clearTimeout(blockTimer);
    const errCode = (event as SpeechSynthesisErrorEvent).error;
    if (errCode === 'not-allowed' || errCode === 'interrupted') {
      if (errCode === 'not-allowed') callbacks.onBlocked?.();
      else callbacks.onEnd?.();
      return;
    }
    callbacks.onError?.(errCode || 'speech_error');
  };

  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    window.clearTimeout(blockTimer);
    callbacks.onBlocked?.();
  }
}
