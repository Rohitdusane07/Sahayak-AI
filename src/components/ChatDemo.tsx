import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Send, Paperclip, Mic, Globe, FileText, Brain, Headphones, RotateCcw, AlertCircle, Sparkles, Volume2, VolumeX, Square } from 'lucide-react';
import RobotMascot from '@/components/RobotMascot';
import type { RobotState } from '@/components/Robot3D';
import { nowTime } from '@/lib/chatEngine';
import { apiRequest } from '@/lib/api';
import { isTtsSupported, speakText, stopSpeaking } from '@/lib/tts';

type ExtendedSource = 'company' | 'ai' | 'escalation' | 'COMPANY_KNOWLEDGE' | 'GENERAL_AI' | 'HUMAN_SUPPORT';

interface SourceDocRef {
  documentId: string;
  documentName: string;
  chunkIndex: number;
  score: number;
  excerpt: string;
}

interface LiveMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  time: string;
  source?: ExtendedSource;
  sourceDocuments?: SourceDocRef[];
  confidence?: number;
  sentiment?: string;
  isGreeting?: boolean;
}

interface BotConfig {
  assistantName: string;
  welcomeMessage: string;
  voiceEnabled: boolean;
  voiceName: string;
  voiceRate: number;
  voiceVolume: number;
  defaultLanguage: string;
}

const DEFAULT_BOT_CONFIG: BotConfig = {
  assistantName: 'Sahayak',
  welcomeMessage:
    "Hello! I'm Sahayak AI, your smart business assistant. Ask me anything about our products, services, or company information. How can I help you today?",
  voiceEnabled: true,
  voiceName: '',
  voiceRate: 1,
  voiceVolume: 1,
  defaultLanguage: 'English',
};

const MUTE_STORAGE_KEY = 'sahayak_voice_muted';

const SUGGESTIONS = [
  'Tell me about your company.',
  'What services do you provide?',
  'Explain your pricing plans.',
  'I want to speak with support.',
];

function createWelcomeFromConfig(text: string): LiveMessage {
  return {
    id: 'welcome-' + crypto.randomUUID(),
    role: 'assistant',
    text,
    source: 'COMPANY_KNOWLEDGE',
    time: nowTime(),
    isGreeting: true,
  };
}

const SOURCE_META: Record<
  'COMPANY_KNOWLEDGE' | 'GENERAL_AI' | 'HUMAN_SUPPORT',
  { label: string; className: string; icon: typeof FileText }
> = {
  COMPANY_KNOWLEDGE: {
    label: 'Company Knowledge',
    className: 'bg-gradient-to-r from-primary-500/15 to-accent-cyan/15 text-accent-cyan border-accent-cyan/30',
    icon: FileText,
  },
  GENERAL_AI: {
    label: 'General AI Knowledge',
    className: 'bg-accent-purple/15 text-violet-300 border-accent-purple/35',
    icon: Brain,
  },
  HUMAN_SUPPORT: {
    label: 'Human Support',
    className: 'bg-warn/15 text-amber-300 border-warn/35',
    icon: Headphones,
  },
};

function normalizeSource(source?: ExtendedSource): 'COMPANY_KNOWLEDGE' | 'GENERAL_AI' | 'HUMAN_SUPPORT' | undefined {
  if (!source) return undefined;
  if (source === 'company' || source === 'COMPANY_KNOWLEDGE') return 'COMPANY_KNOWLEDGE';
  if (source === 'ai' || source === 'GENERAL_AI') return 'GENERAL_AI';
  return 'HUMAN_SUPPORT';
}

export function SourceChip({ source }: { source: ExtendedSource }) {
  const key = normalizeSource(source);
  if (!key) return null;
  const meta = SOURCE_META[key];
  const Icon = meta.icon;
  return (
    <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.className}`}>
      <Icon className="h-3 w-3" /> {meta.label}
    </span>
  );
}

export function RobotAvatar({ size = 36 }: { size?: number }) {
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded border border-[#30323A] bg-[#08090D]"
      style={{ width: size, height: size }}
    >
      <div className="-mt-0.5 scale-[1.28]">
        <RobotMascot size={size} expression="idle" />
      </div>
    </div>
  );
}

export function TypingDots() {
  return (
    <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-accent-cyan/20 bg-night-800/90 px-4 py-3">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-2 w-2 rounded-full bg-accent-cyan shadow-[0_0_8px_#22D3EE]"
          animate={{ opacity: [0.3, 1, 0.3], y: [0, -3.5, 0] }}
          transition={{ duration: 0.95, repeat: Infinity, delay: i * 0.16 }}
        />
      ))}
    </div>
  );
}

interface ChatDemoProps {
  mode?: 'public' | 'workspace';
  startupSlug?: string;
  conversationId?: string | null;
  language?: string;
  onLanguageChange?: (lang: string) => void;
  onConversationUpdated?: (conversationId: string) => void;
  onRobotStateChange?: (state: RobotState) => void;
  resetSignal?: number;
  autoSpeakGreeting?: boolean;
}

function publicConvKey(slug: string) {
  return `sahayak_public_conversation_id_${slug}`;
}

function publicSessionKey(slug: string) {
  return `sahayak_public_session_id_${slug}`;
}

function getOrCreateSessionId(slug: string): string {
  const key = publicSessionKey(slug);
  try {
    let sid = localStorage.getItem(key);
    if (!sid) {
      sid = crypto.randomUUID();
      localStorage.setItem(key, sid);
    }
    return sid;
  } catch {
    return crypto.randomUUID();
  }
}

export default function ChatDemo({
  mode = 'public',
  startupSlug = 'sahayak-demo',
  conversationId: controlledConvId = null,
  language: controlledLanguage,
  onLanguageChange,
  onConversationUpdated,
  onRobotStateChange,
  resetSignal = 0,
  autoSpeakGreeting = true,
}: ChatDemoProps) {
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [internalLang, setInternalLang] = useState('English');
  const [activeConvId, setActiveConvId] = useState<string | null>(controlledConvId);
  const [error, setError] = useState('');
  const [handedOff, setHandedOff] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [botConfig, setBotConfig] = useState<BotConfig>(DEFAULT_BOT_CONFIG);
  const [speaking, setSpeaking] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const spokenThisMountRef = useRef<string | null>(null);

  const toggleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setError('Voice input is not supported in this browser.');
      return;
    }
    setError('');
    const recognition = new SR();
    recognition.lang = language === 'हिन्दी' ? 'hi-IN' : language === 'मराठी' ? 'mr-IN' : 'en-US';
    recognition.interimResults = false;
    setListeningVoice(true);
    emitRobotState('listening');
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognition.onerror = () => {
      setListeningVoice(false);
      emitRobotState('idle');
    };
    recognition.onend = () => {
      setListeningVoice(false);
      if (!typing) emitRobotState('idle');
    };
    recognition.start();
  };
  const sessionIdRef = useRef<string>(getOrCreateSessionId(startupSlug));
  const stateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    sessionIdRef.current = getOrCreateSessionId(startupSlug);
  }, [startupSlug]);

  const language = controlledLanguage ?? internalLang;
  const setLanguage = (next: string) => {
    setInternalLang(next);
    onLanguageChange?.(next);
  };

  const emitRobotState = (next: RobotState, autoIdleMs?: number) => {
    if (stateTimerRef.current) {
      window.clearTimeout(stateTimerRef.current);
      stateTimerRef.current = null;
    }
    onRobotStateChange?.(next);
    if (autoIdleMs) {
      stateTimerRef.current = window.setTimeout(() => {
        onRobotStateChange?.('idle');
      }, autoIdleMs);
    }
  };

  useEffect(() => {
    return () => {
      if (stateTimerRef.current) window.clearTimeout(stateTimerRef.current);
      stopSpeaking();
    };
  }, []);

  const fetchBotConfig = async (): Promise<BotConfig> => {
    try {
      if (mode === 'workspace') {
        const s = await apiRequest<Partial<BotConfig>>('/settings');
        return {
          assistantName: s.assistantName?.trim() || DEFAULT_BOT_CONFIG.assistantName,
          welcomeMessage: s.welcomeMessage?.trim() || DEFAULT_BOT_CONFIG.welcomeMessage,
          voiceEnabled: s.voiceEnabled ?? true,
          voiceName: s.voiceName ?? '',
          voiceRate: s.voiceRate ?? 1,
          voiceVolume: s.voiceVolume ?? 1,
          defaultLanguage: s.defaultLanguage || 'English',
        };
      }
      const s = await apiRequest<Partial<BotConfig>>(`/startups/public/${encodeURIComponent(startupSlug)}`, {
        skipAuth: true,
      });
      return {
        assistantName: s.assistantName?.trim() || DEFAULT_BOT_CONFIG.assistantName,
        welcomeMessage: s.welcomeMessage?.trim() || DEFAULT_BOT_CONFIG.welcomeMessage,
        voiceEnabled: s.voiceEnabled ?? true,
        voiceName: s.voiceName ?? '',
        voiceRate: s.voiceRate ?? 1,
        voiceVolume: s.voiceVolume ?? 1,
        defaultLanguage: s.defaultLanguage || 'English',
      };
    } catch {
      return DEFAULT_BOT_CONFIG;
    }
  };

  const playSpeech = (text: string, cfg: BotConfig, isAuto = false) => {
    if (!isTtsSupported()) return;
    setAutoplayBlocked(false);
    speakText(
      text,
      {
        enabled: true,
        voiceName: cfg.voiceName,
        rate: cfg.voiceRate,
        volume: cfg.voiceVolume,
        lang: language || cfg.defaultLanguage,
      },
      {
        onStart: () => {
          setSpeaking(true);
          setAutoplayBlocked(false);
          emitRobotState('speaking');
        },
        onEnd: () => {
          setSpeaking(false);
          emitRobotState('idle');
        },
        onBlocked: () => {
          setSpeaking(false);
          emitRobotState('idle');
          if (isAuto) setAutoplayBlocked(true);
        },
        onError: () => {
          setSpeaking(false);
          emitRobotState('idle');
        },
      }
    );
  };

  const maybeSpeakGreetingOnce = (cfg: BotConfig, sessionKey: string, forceNew = false) => {
    if ((!autoSpeakGreeting && !forceNew) || !cfg.voiceEnabled || muted || !isTtsSupported()) return;
    const storageKey = `sahayak_greeted_${mode}_${startupSlug}_${sessionKey}`;
    if (!forceNew) {
      if (spokenThisMountRef.current === storageKey) return;
      try {
        if (sessionStorage.getItem(storageKey) === '1') return;
      } catch {
        // ignore storage errors
      }
    }
    spokenThisMountRef.current = storageKey;
    try {
      sessionStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage errors
    }
    playSpeech(cfg.welcomeMessage, cfg, true);
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      if (next) {
        stopSpeaking();
        setSpeaking(false);
        setAutoplayBlocked(false);
        emitRobotState('idle');
      }
      return next;
    });
  };

  useEffect(() => {
    let active = true;
    setError('');
    setHandedOff(false);
    setAutoplayBlocked(false);

    const load = async () => {
      // Always fetch the latest saved assistantName, welcomeMessage, and voice settings from DB
      const cfg = await fetchBotConfig();
      if (!active) return;
      setBotConfig(cfg);

      if (mode === 'workspace') {
        if (!controlledConvId) {
          setActiveConvId(null);
          setMessages([createWelcomeFromConfig(cfg.welcomeMessage)]);
          maybeSpeakGreetingOnce(cfg, `workspace-new-${resetSignal}`, resetSignal > 0);
          return;
        }
        try {
          const data = await apiRequest<{
            conversation: { id: string; handedOffToHuman: boolean; language: string };
            messages: Array<{
              id: string;
              role: 'user' | 'assistant' | 'agent';
              text: string;
              source?: ExtendedSource;
              sourceDocuments?: SourceDocRef[];
              confidence?: number;
              sentiment?: string;
              createdAt: string;
            }>;
          }>(`/conversations/${controlledConvId}`);
          if (!active) return;
          setActiveConvId(data.conversation.id);
          setHandedOff(data.conversation.handedOffToHuman);
          setMessages(
            data.messages.map((m) => ({
              id: m.id,
              role: m.role === 'agent' ? 'assistant' : m.role,
              text: m.text,
              source: m.source,
              sourceDocuments: m.sourceDocuments,
              confidence: m.confidence,
              sentiment: m.sentiment,
              time: new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }))
          );
        } catch (err) {
          if (!active) return;
          setMessages([createWelcomeFromConfig(cfg.welcomeMessage)]);
          setError((err as Error).message);
        }
        return;
      }

      let savedConvId: string | null = null;
      const convKey = publicConvKey(startupSlug);
      try {
        savedConvId = localStorage.getItem(convKey);
      } catch {
        savedConvId = null;
      }
      if (savedConvId) {
        try {
          const data = await apiRequest<{
            conversationId: string;
            messages: Array<{
              id: string;
              role: 'user' | 'assistant' | 'agent';
              text: string;
              source?: ExtendedSource;
              sourceDocuments?: SourceDocRef[];
              confidence?: number;
              sentiment?: string;
              createdAt: string;
            }>;
          }>(`/chat/public/${savedConvId}/messages?sessionId=${encodeURIComponent(sessionIdRef.current)}`, {
            skipAuth: true,
          });
          if (!active) return;
          if (data.messages.length > 0) {
            setActiveConvId(data.conversationId);
            setMessages(
              data.messages.map((m) => ({
                id: m.id,
                role: m.role === 'agent' ? 'assistant' : m.role,
                text: m.text,
                source: m.source,
                sourceDocuments: m.sourceDocuments,
                confidence: m.confidence,
                sentiment: m.sentiment,
                time: new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              }))
            );
            return;
          }
        } catch {
          try {
            localStorage.removeItem(convKey);
          } catch {
            // ignore
          }
        }
      }
      if (active) {
        setMessages([createWelcomeFromConfig(cfg.welcomeMessage)]);
        maybeSpeakGreetingOnce(cfg, sessionIdRef.current, false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [mode, startupSlug, controlledConvId, resetSignal]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing]);

  const resetChat = async () => {
    stopSpeaking();
    setSpeaking(false);
    setActiveConvId(null);
    setHandedOff(false);
    setError('');
    setAutoplayBlocked(false);
    emitRobotState('idle');
    if (mode === 'public') {
      try {
        localStorage.removeItem(publicConvKey(startupSlug));
        const newSid = crypto.randomUUID();
        sessionIdRef.current = newSid;
        localStorage.setItem(publicSessionKey(startupSlug), newSid);
      } catch {
        // ignore
      }
    }
    const cfg = await fetchBotConfig();
    setBotConfig(cfg);
    setMessages([createWelcomeFromConfig(cfg.welcomeMessage)]);
    maybeSpeakGreetingOnce(cfg, sessionIdRef.current, true);
  };

  const handleFileAttach = async (file?: File) => {
    if (!file) return;
    if (mode !== 'workspace') {
      setError('Sign in to your dashboard to upload documents into your startup knowledge base.');
      emitRobotState('listening', 2400);
      return;
    }
    setError('');
    setUploadingFile(true);
    emitRobotState('thinking');
    try {
      const form = new FormData();
      form.append('file', file);
      const uploaded = await apiRequest<{ name: string; chunks: number }>('/knowledge-base/upload', {
        method: 'POST',
        body: form,
      });
      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: `Indexed "${uploaded.name}" into your knowledge base (${uploaded.chunks} searchable chunks). You can ask questions about it right now!`,
          source: 'COMPANY_KNOWLEDGE',
          time: nowTime(),
        },
      ]);
      emitRobotState('success', 3200);
    } catch (err) {
      setError((err as Error).message || 'Failed to upload document.');
      emitRobotState('error', 3000);
    } finally {
      setUploadingFile(false);
    }
  };

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || typing) return;

    setError('');
    const userMsg: LiveMessage = { id: crypto.randomUUID(), role: 'user', text: trimmed, time: nowTime() };
    setMessages((m) => [...m, userMsg]);
    setInput('');
    setTyping(true);
    emitRobotState('thinking');

    try {
      const endpoint = mode === 'workspace' ? '/chat' : '/chat/public';
      const payload =
        mode === 'workspace'
          ? { message: trimmed, conversationId: activeConvId || undefined, language }
          : {
              startupSlug,
              message: trimmed,
              conversationId: activeConvId || undefined,
              sessionId: sessionIdRef.current,
              language,
            };

      const data = await apiRequest<{
        conversationId: string;
        sessionId: string;
        answer: string;
        source: ExtendedSource;
        sourceDocuments: SourceDocRef[];
        confidence: number;
        sentiment: string;
        timestamp: string;
        handedOffToHuman: boolean;
      }>(endpoint, {
        method: 'POST',
        skipAuth: mode === 'public',
        body: JSON.stringify(payload),
      });

      setActiveConvId(data.conversationId);
      setHandedOff(data.handedOffToHuman);
      if (mode === 'public') {
        try {
          localStorage.setItem(publicConvKey(startupSlug), data.conversationId);
          localStorage.setItem(publicSessionKey(startupSlug), data.sessionId);
        } catch {
          // ignore
        }
      }
      onConversationUpdated?.(data.conversationId);

      const replyMsg: LiveMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: data.answer,
        source: data.source,
        sourceDocuments: data.sourceDocuments,
        confidence: data.confidence,
        sentiment: data.sentiment,
        time: new Date(data.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((m) => [...m, replyMsg]);
      emitRobotState(data.source === 'COMPANY_KNOWLEDGE' ? 'success' : 'responding', 3200);
    } catch (err) {
      setError((err as Error).message || 'Could not reach Sahayak AI backend.');
      emitRobotState('error', 3000);
    } finally {
      setTyping(false);
    }
  };

  return (
    <div className="glass-card overflow-hidden border-white/10 shadow-card">
      {/* Illuminated top hairline */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-accent-cyan/60 to-transparent" />

      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-night-900/75 px-5 py-3.5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <RobotAvatar size={40} />
          <div>
            <p className="flex items-center gap-1.5 font-display text-sm font-semibold">
              {botConfig.assistantName}
              <Sparkles className="h-3.5 w-3.5 text-accent-cyan" />
            </p>
            <p className={`flex items-center gap-1.5 text-xs ${handedOff ? 'text-warn' : speaking ? 'text-accent-cyan' : typing ? 'text-accent-purple' : 'text-ok'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${handedOff ? 'bg-warn' : speaking ? 'bg-accent-cyan animate-pulse' : typing ? 'bg-accent-purple animate-pulse' : 'bg-ok shadow-[0_0_8px_#22C55E]'}`} />
              {handedOff ? 'Escalated to human support' : speaking ? 'Speaking greeting…' : typing ? 'Searching knowledge base…' : 'Online — RAG-first + AI fallback'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            title={muted ? 'Unmute voice greeting' : 'Mute voice greeting'}
            aria-label={muted ? 'Unmute voice greeting' : 'Mute voice greeting'}
            className={`rounded-lg border p-1.5 transition-colors ${
              muted
                ? 'border-white/10 bg-night-800/80 text-ink-muted hover:text-ink'
                : 'border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/20'
            }`}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={resetChat}
            title="Start a new chat"
            className="rounded-lg border border-white/10 bg-night-800/80 p-1.5 text-ink-muted transition-colors hover:border-accent-cyan/40 hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <label className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-night-800/80 px-2.5 py-1.5 text-xs text-ink-muted">
            <Globe className="h-3.5 w-3.5 text-accent-cyan" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Chat language"
              className="bg-transparent text-xs text-ink outline-none [&>option]:bg-night-900"
            >
              {['English', 'हिन्दी', 'मराठी', 'Español', 'Français', 'العربية', 'Deutsch'].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {autoplayBlocked && !muted && (
        <button
          type="button"
          onClick={() => playSpeech(botConfig.welcomeMessage, botConfig, false)}
          className="flex w-full items-center justify-center gap-2 border-b border-accent-cyan/25 bg-accent-cyan/10 px-5 py-2 text-xs font-semibold text-accent-cyan transition-colors hover:bg-accent-cyan/20"
        >
          <Volume2 className="h-3.5 w-3.5 animate-pulse" />
          Click to hear {botConfig.assistantName}
        </button>
      )}

      {error && (
        <div className="flex items-center gap-2 border-b border-red-500/20 bg-red-500/10 px-5 py-2 text-xs text-red-300">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="slim-scroll h-[410px] space-y-4 overflow-y-auto px-5 py-5">
        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}
            >
              {m.role === 'assistant' && <RobotAvatar size={36} />}
              <div className={`max-w-[82%] ${m.role === 'user' ? 'items-end' : ''}`}>
                <div
                  className={
                    m.role === 'user'
                      ? 'rounded-2xl rounded-tr-sm bg-gradient-to-r from-primary-600 to-primary-500 px-4 py-2.5 text-sm text-white shadow-[0_6px_20px_rgba(57,133,255,0.28)] whitespace-pre-wrap'
                      : 'rounded-2xl rounded-tl-sm border border-white/[0.08] bg-night-750/75 px-4 py-3 text-sm leading-relaxed text-ink backdrop-blur-md whitespace-pre-wrap'
                  }
                >
                  {m.text}
                </div>
                {m.source && (
                  <div className="flex flex-wrap items-center gap-2">
                    <SourceChip source={m.source} />
                    {m.role === 'assistant' && m.isGreeting && isTtsSupported() && (
                      <button
                        type="button"
                        onClick={() => {
                          if (speaking) {
                            stopSpeaking();
                            setSpeaking(false);
                            emitRobotState('idle');
                          } else {
                            playSpeech(m.text, botConfig, false);
                          }
                        }}
                        title={speaking ? 'Stop speaking' : `Replay ${botConfig.assistantName}'s greeting`}
                        className="mt-2 inline-flex items-center gap-1 rounded-full border border-accent-cyan/35 bg-accent-cyan/10 px-2.5 py-0.5 text-[11px] font-medium text-accent-cyan transition-colors hover:bg-accent-cyan/20"
                      >
                        {speaking ? <Square className="h-2.5 w-2.5" /> : <Volume2 className="h-3 w-3" />}
                        {speaking ? 'Stop' : 'Replay'}
                      </button>
                    )}
                    {typeof m.confidence === 'number' && m.confidence > 0 && normalizeSource(m.source) === 'COMPANY_KNOWLEDGE' && (
                      <span className="mt-2 font-mono text-[10px] text-ink-muted/80">
                        {Math.round(m.confidence * 100)}% match
                      </span>
                    )}
                  </div>
                )}
                {m.sourceDocuments && m.sourceDocuments.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {Array.from(new Set(m.sourceDocuments.map((d) => d.documentName))).map((docName) => (
                      <span
                        key={docName}
                        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-night-900/80 px-2 py-0.5 font-mono text-[10px] text-ink-muted"
                      >
                        <FileText className="h-2.5 w-2.5 text-accent-cyan" /> {docName}
                      </span>
                    ))}
                  </div>
                )}
                <p className={`mt-1 text-[10px] text-ink-muted/60 ${m.role === 'user' ? 'text-right' : ''}`}>{m.time}</p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {typing && (
          <div className="flex gap-3">
            <RobotAvatar size={36} />
            <TypingDots />
          </div>
        )}
      </div>

      {/* Suggested questions */}
      <div className="slim-scroll flex gap-2 overflow-x-auto border-t border-white/[0.04] px-5 pb-3 pt-3">
        {SUGGESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => send(q)}
            className="shrink-0 rounded-full border border-primary-500/30 bg-primary-500/[0.08] px-3.5 py-1.5 text-xs font-medium text-primary-300 transition-all hover:border-accent-cyan/55 hover:bg-accent-cyan/10 hover:text-accent-cyan active:scale-95"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Glowing message input */}
      <div className="px-4 pb-4 pt-1">
        <div
          className={`flex items-center gap-2 rounded-2xl border px-3 py-2 transition-all duration-300 ${
            inputFocused
              ? 'border-accent-cyan/55 bg-night-900 shadow-[0_0_24px_rgba(34,211,238,0.18)]'
              : 'border-white/10 bg-night-900/75'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv"
            className="hidden"
            onChange={(e) => {
              handleFileAttach(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={uploadingFile}
            onClick={() => fileInputRef.current?.click()}
            title={mode === 'workspace' ? 'Attach & index a document' : 'Sign in to attach company documents'}
            className="rounded-xl p-2 text-ink-muted transition-colors hover:bg-white/5 hover:text-accent-cyan disabled:opacity-50"
          >
            <Paperclip className={`h-[18px] w-[18px] ${uploadingFile ? 'animate-pulse text-accent-cyan' : ''}`} />
          </button>
          <input
            value={input}
            onFocus={() => {
              setInputFocused(true);
              if (!typing) emitRobotState('listening');
            }}
            onBlur={() => {
              setInputFocused(false);
              if (!typing) emitRobotState('idle');
            }}
            onChange={(e) => {
              setInput(e.target.value);
              if (!typing) emitRobotState(e.target.value.trim() ? 'listening' : 'idle');
            }}
            onKeyDown={(e) => e.key === 'Enter' && send(input)}
            placeholder="Ask Sahayak about pricing, services, or support…"
            className="flex-1 bg-transparent px-1 text-sm text-ink outline-none placeholder:text-ink-muted/55"
          />
          <button
            type="button"
            onClick={toggleVoiceInput}
            title={listeningVoice ? 'Listening…' : 'Voice input'}
            aria-label="Voice input"
            className={`rounded-xl p-2 transition-colors hover:bg-white/5 ${
              listeningVoice ? 'animate-pulse text-accent-cyan' : 'text-ink-muted hover:text-accent-cyan'
            }`}
          >
            <Mic className="h-[18px] w-[18px]" />
          </button>
          <button type="button" onClick={() => send(input)} disabled={typing} title="Send message" className="btn-primary !rounded-xl !p-2.5">
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] bg-night-950/60 px-5 py-2 text-[11px] text-ink-muted/75">
        <span className="flex items-center gap-1.5">
          <FileText className="h-3 w-3 text-accent-cyan" /> RAG-first retrieval from startup documents
        </span>
        <span className="hidden items-center gap-1.5 sm:flex">
          <Brain className="h-3 w-3 text-accent-purple" /> General AI fallback + Human escalation
        </span>
      </div>
    </div>
  );
}
