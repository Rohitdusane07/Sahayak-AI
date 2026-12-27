import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Sparkles, MessageCircle, FileText, Users, Languages, TrendingUp,
  Headphones, Brain, ArrowRight, Database, Cpu, ShieldCheck, Search,
  BarChart3, Check, Mail, Volume2, VolumeX, X,
} from 'lucide-react';
import LazyRobot3D from '@/components/LazyRobot3D';
import type { RobotState } from '@/components/Robot3D';
import AmbientBackground from '@/components/AmbientBackground';
import ThemeToggle from '@/components/ThemeToggle';
import { GlowCard, SectionHeading, Reveal, IconBadge, TechCorners, Badge } from '@/components/ui';
import ChatDemo from '@/components/ChatDemo';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { isTtsSupported, speakText, stopSpeaking } from '@/lib/tts';

interface PublicBotSettings {
  assistantName: string;
  welcomeMessage: string;
  voiceEnabled: boolean;
  voiceName: string;
  voiceRate: number;
  voiceVolume: number;
  defaultLanguage: string;
}

const MUTE_KEY = 'sahayak_voice_muted';
const PUBLIC_SLUG = 'sahayak-demo';

/** Minimal colorful geometric mascot icon for Sahayak AI navbar branding */
function SahayakMark() {
  return (
    <span className="relative flex h-7 w-7 items-center justify-center rounded border border-[#30323A] bg-[#101116]">
      <span className="h-3.5 w-4 rounded-[3px] border border-[#00E5FF] bg-[#08090D] flex items-center justify-center gap-0.5">
        <span className="h-1 w-1 rounded-full bg-[#00E5FF]" />
        <span className="h-1 w-1 rounded-full bg-[#A855F7]" />
      </span>
      <span className="absolute -right-px -top-px h-1.5 w-1.5 rounded-full bg-[#FF4FD8]" />
    </span>
  );
}

const features = [
  {
    code: '01',
    icon: FileText,
    title: 'RAG-Powered Intelligence',
    desc: 'Semantic vector search retrieves uploaded PDFs, DOCX, and TXT files first so every answer stays strictly grounded and cited.',
    tone: 'cyan' as const,
  },
  {
    code: '02',
    icon: MessageCircle,
    title: 'AI Customer Support',
    desc: 'Multi-turn, context-aware conversations that answer instantaneously and label whether answers came from docs or AI.',
    tone: 'blue' as const,
  },
  {
    code: '03',
    icon: Users,
    title: 'Smart Lead Management',
    desc: 'Detects purchase intent, requests permission first, and scores HOT, WARM, and COLD opportunities in your CRM.',
    tone: 'purple' as const,
  },
  {
    code: '04',
    icon: Languages,
    title: 'Multilingual AI',
    desc: 'Natural conversations in English, Hindi, Marathi, Spanish, French, Arabic, and German with preserved context.',
    tone: 'green' as const,
  },
  {
    code: '05',
    icon: TrendingUp,
    title: 'Sentiment Analysis',
    desc: 'Tracks Positive, Neutral, Negative, Frustrated, and Angry messages in real time to flag urgent customer needs.',
    tone: 'amber' as const,
  },
  {
    code: '06',
    icon: Headphones,
    title: 'Human Support Escalation',
    desc: 'Escalates complex or sensitive threads as prioritized tickets so your agents respond inside the exact conversation.',
    tone: 'red' as const,
  },
];

const pipeline = [
  { code: 'STEP 01', icon: MessageCircle, label: 'User Question', sub: 'Any language', tone: 'blue' as const },
  { code: 'STEP 02', icon: Cpu, label: 'Query Processing', sub: 'Intent & sentiment', tone: 'cyan' as const },
  { code: 'STEP 03', icon: Search, label: 'Knowledge Base Search', sub: 'Vector similarity', tone: 'purple' as const },
  { code: 'STEP 04', icon: Database, label: 'Context Retrieval', sub: 'Top-K chunks', tone: 'cyan' as const },
  { code: 'STEP 05', icon: ShieldCheck, label: 'AI Response', sub: 'COMPANY_KNOWLEDGE', tone: 'green' as const },
];

const pricingPlans = [
  {
    name: 'Starter',
    price: '$19',
    desc: 'For early startups launching grounded AI support.',
    features: ['250 AI conversations / mo', 'Up to 20 knowledge base docs', 'Website embed widget', 'Email support'],
    highlight: false,
  },
  {
    name: 'Growth',
    price: '$49',
    desc: 'For growing teams capturing leads and scaling globally.',
    features: ['1,000 AI conversations / mo', 'Unlimited documents & chunks', 'Automated lead capture CRM', 'Multilingual + sentiment AI'],
    highlight: true,
  },
  {
    name: 'Pro',
    price: '$99',
    desc: 'For high-volume support with smart human escalation.',
    features: ['5,000 AI conversations / mo', 'Slack & WhatsApp channels', 'Priority human escalation', 'Full analytics & reports'],
    highlight: false,
  },
];

export default function LandingPage() {
  const { startup } = useAuth();
  const activeSlug = startup?.slug || PUBLIC_SLUG;
  const [demoRobotState, setDemoRobotState] = useState<RobotState>('idle');
  const [heroRobotState, setHeroRobotState] = useState<RobotState>('idle');
  const [botSettings, setBotSettings] = useState<PublicBotSettings | null>(null);
  const [showGreetingBubble, setShowGreetingBubble] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const greetedOnMountRef = useRef(false);
  const speakingRef = useRef(false);

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  const fetchLatestBotSettings = async (): Promise<PublicBotSettings | null> => {
    try {
      const data = await apiRequest<Partial<PublicBotSettings>>(
        `/startups/public/${encodeURIComponent(activeSlug)}`,
        { skipAuth: true }
      );
      if (!data?.welcomeMessage) return null;
      return {
        assistantName: data.assistantName?.trim() || 'Sahayak',
        welcomeMessage: data.welcomeMessage.trim(),
        voiceEnabled: data.voiceEnabled ?? true,
        voiceName: data.voiceName ?? '',
        voiceRate: data.voiceRate ?? 1,
        voiceVolume: data.voiceVolume ?? 1,
        defaultLanguage: data.defaultLanguage || 'English',
      };
    } catch {
      return null;
    }
  };

  const speakGreeting = (cfg: PublicBotSettings, isAuto: boolean) => {
    if (!isTtsSupported()) return;
    stopSpeaking();
    setAutoplayBlocked(false);
    setShowGreetingBubble(true);

    // Wait briefly if browser hasn't populated voices yet
    const startSpeak = () => {
      speakText(
        cfg.welcomeMessage,
        {
          enabled: true,
          voiceName: cfg.voiceName,
          rate: cfg.voiceRate,
          volume: cfg.voiceVolume,
          lang: cfg.defaultLanguage,
        },
        {
          onStart: () => {
            speakingRef.current = true;
            setIsSpeaking(true);
            setAutoplayBlocked(false);
            setHeroRobotState('speaking');
          },
          onEnd: () => {
            speakingRef.current = false;
            setIsSpeaking(false);
            setHeroRobotState('idle');
          },
          onBlocked: () => {
            speakingRef.current = false;
            setIsSpeaking(false);
            setHeroRobotState('idle');
            if (isAuto) setAutoplayBlocked(true);
          },
          onError: () => {
            speakingRef.current = false;
            setIsSpeaking(false);
            setHeroRobotState('idle');
          },
        }
      );
    };

    if (window.speechSynthesis.getVoices().length === 0) {
      const onVoices = () => {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
        startSpeak();
      };
      window.speechSynthesis.addEventListener('voiceschanged', onVoices);
      window.setTimeout(() => {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
        if (!speakingRef.current) startSpeak();
      }, 300);
    } else {
      startSpeak();
    }
  };

  // TRIGGER 1 & 2: Auto-greet once per genuine Home page entry or full refresh
  useEffect(() => {
    let active = true;

    const initGreeting = async () => {
      const cfg = await fetchLatestBotSettings();
      if (!active || !cfg) return;
      setBotSettings(cfg);
      setShowGreetingBubble(true);

      if (greetedOnMountRef.current) return;
      greetedOnMountRef.current = true;

      let isMuted = false;
      try {
        isMuted = localStorage.getItem(MUTE_KEY) === 'true';
      } catch {
        isMuted = false;
      }

      if (cfg.voiceEnabled && !isMuted && isTtsSupported()) {
        speakGreeting(cfg, true);
      }
    };

    initGreeting();

    return () => {
      active = false;
      speakingRef.current = false;
      stopSpeaking();
    };
  }, [activeSlug]);

  // TRIGGER 3: Click hero robot to replay (or cleanly stop if already speaking)
  const handleHeroRobotClick = async () => {
    if (speakingRef.current || isSpeaking) {
      stopSpeaking();
      speakingRef.current = false;
      setIsSpeaking(false);
      setHeroRobotState('idle');
      return;
    }
    const latest = (await fetchLatestBotSettings()) ?? botSettings;
    if (!latest) return;
    setBotSettings(latest);
    setMuted(false);
    try {
      localStorage.setItem(MUTE_KEY, 'false');
    } catch {
      // ignore
    }
    speakGreeting(latest, false);
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTE_KEY, String(next));
      } catch {
        // ignore
      }
      if (next) {
        stopSpeaking();
        speakingRef.current = false;
        setIsSpeaking(false);
        setAutoplayBlocked(false);
        setHeroRobotState('idle');
      }
      return next;
    });
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      <AmbientBackground intensity="hero" />

      {/* THIN TECHNICAL NAVBAR WITH VERTICAL SEPARATORS */}
      <header className="sticky top-0 z-40 border-b border-night-700 bg-night-950/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1440px] items-stretch justify-between">
          {/* Brand */}
          <a href="#" className="flex items-center gap-2.5 border-r border-night-700 px-5 sm:px-6">
            <SahayakMark />
            <span className="font-mono text-xs font-semibold tracking-[0.18em] text-ink">SAHAYAK AI</span>
          </a>

          {/* Center nav links */}
          <nav className="hidden items-stretch lg:flex">
            {[
              ['Home', () => window.scrollTo({ top: 0, behavior: 'smooth' })],
              ['Features', () => scrollTo('features')],
              ['Solutions', () => scrollTo('solutions')],
              ['RAG Pipeline', () => scrollTo('pipeline')],
              ['Pricing', () => scrollTo('pricing')],
              ['Contact', () => scrollTo('contact')],
            ].map(([label, handler]) => (
              <button
                key={label as string}
                onClick={handler as () => void}
                className="flex items-center border-r border-night-700 px-5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted transition-colors hover:bg-night-900 hover:text-accent-cyan"
              >
                {label as string}
              </button>
            ))}
          </nav>

          {/* Right actions */}
          <div className="flex items-center divide-x divide-night-700 border-l border-night-700">
            <div className="flex items-center px-3">
              <ThemeToggle />
            </div>
            <Link
              to="/login"
              className="hidden h-full items-center px-5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted transition-colors hover:bg-night-900 hover:text-ink sm:flex"
            >
              Sign In
            </Link>
            <button
              onClick={() => scrollTo('demo')}
              className="flex h-full items-center gap-2 bg-ink px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-night-950 transition-colors hover:bg-[#00E5FF] hover:text-[#08090D]"
            >
              Launch Chat <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* HERO — MINIMAL BLACK + CENTRAL RIGGED 3D ROBOT MASCOT */}
      <section className="relative border-b border-night-700">
        <div className="mx-auto grid max-w-[1440px] items-center lg:grid-cols-12">
          {/* Left typography column */}
          <div className="px-6 py-16 sm:px-10 lg:col-span-6 lg:border-r lg:border-night-700 lg:py-24">
            <Reveal>
              <div className="inline-flex items-center gap-2.5 border border-night-700 bg-night-900 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]" />
                INTELLIGENT AI FOR BUSINESS
              </div>
            </Reveal>

            <Reveal delay={0.08}>
              <p className="mt-8 font-mono text-xs uppercase tracking-[0.28em] text-ink-muted">
                UNLEASH THE POWER OF
              </p>
              <h1 className="mt-2 font-display text-6xl font-bold leading-[0.95] tracking-tight sm:text-7xl lg:text-[5.25rem]">
                <span className="block text-ink">Intelligent</span>
                <span className="rgb-stroke-text block">AI Support</span>
              </h1>
            </Reveal>

            <Reveal delay={0.16}>
              <p className="mt-7 max-w-lg text-base leading-relaxed text-ink-muted">
                Meet Sahayak AI – Your intelligent business assistant. Automate customer conversations, discover company knowledge and manage leads with AI-powered intelligence.
              </p>
            </Reveal>

            <Reveal delay={0.24}>
              <div className="mt-9 flex flex-wrap gap-3">
                <button onClick={() => scrollTo('demo')} className="btn-primary !px-6 !py-3 font-mono text-xs uppercase tracking-[0.12em]">
                  <MessageCircle className="h-4 w-4" /> Start Chatting
                </button>
                <button onClick={() => scrollTo('features')} className="btn-secondary !px-6 !py-3 font-mono text-xs uppercase tracking-[0.12em]">
                  Explore Platform <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </Reveal>

            <Reveal delay={0.32}>
              <div className="mt-12 grid grid-cols-3 divide-x divide-night-700 border-t border-night-700 pt-6">
                {[
                  ['24/7', 'AUTONOMOUS'],
                  ['RAG', 'GROUNDED'],
                  ['30+', 'LANGUAGES'],
                ].map(([val, lbl]) => (
                  <div key={lbl} className="px-4 first:pl-0">
                    <p className="font-display text-2xl font-bold">{val}</p>
                    <p className="font-mono text-[10px] tracking-[0.16em] text-ink-muted">{lbl}</p>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>

          {/* Right/center-right 3D Mascot Stage (Clickable to speak/stop greeting!) */}
          <div className="relative px-4 py-10 sm:px-8 lg:col-span-6 lg:py-8">
            <div className="relative mx-auto max-w-[600px]">
              {/* Real interactive rigged GLB 3D mascot */}
              <motion.button
                type="button"
                onClick={handleHeroRobotClick}
                whileTap={{ scale: 0.985 }}
                aria-label={
                  isSpeaking
                    ? `Stop ${botSettings?.assistantName ?? 'Sahayak'} from speaking`
                    : `Click to hear ${botSettings?.assistantName ?? 'Sahayak'} speak welcome message`
                }
                title={isSpeaking ? 'Click to stop speaking' : 'Click to hear welcome message'}
                className="block w-full cursor-pointer rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00E5FF]"
              >
                <LazyRobot3D state={heroRobotState} height={520} scale={0.98} interactive />
              </motion.button>

              {/* Greeting speech bubble showing the exact saved DB welcome message */}
              <AnimatePresence>
                {showGreetingBubble && botSettings?.welcomeMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.3 }}
                    className="glass-card glass-card-strong flowing-border relative z-20 mx-auto -mt-6 mb-4 max-w-md p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${isSpeaking ? 'animate-pulse bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]' : 'bg-ok'}`} />
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#00E5FF]">
                          {botSettings.assistantName} {isSpeaking ? '· SPEAKING' : '· READY'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={toggleMute}
                          title={muted ? 'Unmute voice' : 'Mute voice'}
                          className="rounded p-1 text-ink-muted hover:bg-white/5 hover:text-ink"
                        >
                          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-[#00E5FF]" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowGreetingBubble(false)}
                          title="Hide greeting"
                          className="rounded p-1 text-ink-muted hover:bg-white/5 hover:text-ink"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink">{botSettings.welcomeMessage}</p>
                    {autoplayBlocked && !muted && (
                      <button
                        type="button"
                        onClick={handleHeroRobotClick}
                        className="btn-primary mt-3 w-full !py-2 font-mono text-[11px] uppercase tracking-[0.12em]"
                      >
                        <Volume2 className="h-3.5 w-3.5" /> Tap to hear {botSettings.assistantName}
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Technical floating info panels */}
              <motion.div
                className="absolute left-0 top-8 hidden sm:block"
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
              >
                <div className="glass-card relative border-night-700 px-3.5 py-2.5">
                  <TechCorners />
                  <p className="font-mono text-[10px] font-semibold tracking-[0.15em] text-[#00E5FF]">COMPANY KNOWLEDGE</p>
                  <p className="mt-0.5 text-xs text-ink-muted">RAG Vector Index Active</p>
                </div>
              </motion.div>

              <motion.div
                className="absolute right-0 top-20 hidden sm:block"
                animate={{ y: [0, 7, 0] }}
                transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
              >
                <div className="glass-card relative border-night-700 px-3.5 py-2.5">
                  <TechCorners />
                  <p className="font-mono text-[10px] font-semibold tracking-[0.15em] text-[#A855F7]">AI RESPONSE</p>
                  <p className="mt-0.5 text-xs text-ink-muted">Intelligent answer generated</p>
                </div>
              </motion.div>

              <motion.div
                className="absolute bottom-14 left-2 hidden sm:block"
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 5.0, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
              >
                <div className="glass-card relative border-night-700 px-3.5 py-2.5">
                  <TechCorners />
                  <p className="font-mono text-[10px] font-semibold tracking-[0.15em] text-[#FFE66D]">NEW LEAD</p>
                  <p className="mt-0.5 text-xs text-ink-muted">Lead successfully captured</p>
                </div>
              </motion.div>

              <motion.div
                className="absolute bottom-10 right-2 hidden sm:block"
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
              >
                <div className="glass-card relative border-night-700 px-3.5 py-2.5">
                  <TechCorners />
                  <p className="font-mono text-[10px] font-semibold tracking-[0.15em] text-[#FF4FD8]">HUMAN SUPPORT</p>
                  <p className="mt-0.5 text-xs text-ink-muted">Smart escalation available</p>
                </div>
              </motion.div>
            </div>
            <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              [ MOVE CURSOR TO TRACK · CLICK ROBOT TO {isSpeaking ? 'STOP' : 'HEAR'} GREETING ]
            </p>
          </div>
        </div>
      </section>

      {/* FEATURES — SHARP GRID */}
      <section id="features" className="border-b border-night-700">
        <div className="mx-auto max-w-[1440px] px-6 py-20 sm:px-10">
          <Reveal>
            <SectionHeading
              eyebrow="FEATURES"
              title="Engineered for accurate AI operations"
              subtitle="Minimal interface. Serious retrieval-augmented intelligence underneath."
            />
          </Reveal>
          <div className="mt-12 grid border-l border-t border-night-700 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={i * 0.04}>
                <div className="group relative h-full border-b border-r border-night-700 bg-night-950/60 p-7 transition-colors hover:bg-night-800/80">
                  <div className="flex items-center justify-between">
                    <IconBadge tone={f.tone}><f.icon className="h-4 w-4" /></IconBadge>
                    <span className="font-mono text-[10px] text-ink-muted">{f.code}</span>
                  </div>
                  <h3 className="mt-6 font-display text-lg font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS — RAG PIPELINE */}
      <section id="pipeline" className="border-b border-night-700 bg-night-900/50">
        <div className="mx-auto max-w-[1440px] px-6 py-20 sm:px-10">
          <Reveal>
            <SectionHeading
              eyebrow="HOW IT WORKS"
              title="RAG-first retrieval pipeline"
              subtitle="Every customer query searches your startup knowledge base before falling back to general AI."
            />
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {pipeline.map((step, i) => (
              <Reveal key={step.label} delay={i * 0.05}>
                <div className="relative h-full">
                  <GlowCard corners className="flex h-full flex-col p-5">
                    <span className="font-mono text-[10px] tracking-[0.16em] text-ink-muted">{step.code}</span>
                    <div className="mt-4">
                      <IconBadge tone={step.tone}><step.icon className="h-4 w-4" /></IconBadge>
                    </div>
                    <p className="mt-4 font-display text-sm font-semibold">{step.label}</p>
                    <p className="mt-1 font-mono text-[10px] text-ink-muted">{step.sub}</p>
                  </GlowCard>
                  {i < pipeline.length - 1 && (
                    <ArrowRight className="hidden lg:block absolute -right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#00E5FF]" />
                  )}
                </div>
              </Reveal>
            ))}
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <GlowCard corners className="flex items-start gap-4 p-5">
              <IconBadge tone="purple"><Brain className="h-4 w-4" /></IconBadge>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-sm font-semibold">No matching document? General AI Fallback</p>
                  <Badge tone="purple">GENERAL_AI</Badge>
                </div>
                <p className="mt-1 text-xs text-ink-muted">Answers general questions cleanly and clearly marks the answer source.</p>
              </div>
            </GlowCard>
            <GlowCard corners className="flex items-start gap-4 p-5">
              <IconBadge tone="red"><Headphones className="h-4 w-4" /></IconBadge>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-sm font-semibold">Missing company fact or urgent sentiment?</p>
                  <Badge tone="amber">HUMAN_SUPPORT</Badge>
                </div>
                <p className="mt-1 text-xs text-ink-muted">Never invents pricing or policies — opens a support ticket automatically.</p>
              </div>
            </GlowCard>
          </div>
        </div>
      </section>

      {/* LIVE DEMO */}
      <section id="demo" className="border-b border-night-700">
        <div className="mx-auto max-w-[1440px] px-6 py-20 sm:px-10">
          <Reveal>
            <SectionHeading
              eyebrow="LIVE DEMO"
              title="Interact with Sahayak AI"
              subtitle="Powered directly by the live backend RAG engine — watch the 3D mascot react as you chat."
            />
          </Reveal>
          <div className="mt-10 grid items-center gap-8 lg:grid-cols-12">
            <div className="hidden lg:col-span-5 lg:block">
              <div className="glass-card flowing-border p-5">
                <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em]">
                  <span className="text-ink-muted">MASCOT RIG</span>
                  <span className="text-[#00E5FF]">● {demoRobotState}</span>
                </div>
                <LazyRobot3D state={demoRobotState} height={380} scale={0.9} interactive />
              </div>
            </div>
            <div className="lg:col-span-7">
              {startup?.slug && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-cyan/25 bg-accent-cyan/5 px-3.5 py-2 text-xs">
                  <span className="text-ink-muted">
                    Connected to <strong className="text-ink">{startup.name}</strong>&apos;s knowledge base
                  </span>
                  <Link to={`/c/${startup.slug}`} className="font-mono text-[11px] text-accent-cyan hover:underline">
                    Open /c/{startup.slug} →
                  </Link>
                </div>
              )}
              <ChatDemo
                mode="public"
                startupSlug={activeSlug}
                autoSpeakGreeting={false}
                onRobotStateChange={setDemoRobotState}
              />
            </div>
          </div>
        </div>
      </section>

      {/* SOLUTIONS — KB, LEADS, ANALYTICS */}
      <section id="solutions" className="border-b border-night-700 bg-night-900/40">
        <div className="mx-auto max-w-[1440px] px-6 py-20 sm:px-10">
          <Reveal>
            <SectionHeading eyebrow="SOLUTIONS" title="Complete business workspace" />
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { icon: Database, tone: 'cyan' as const, label: 'KNOWLEDGE BASE', title: 'Document Center', desc: 'Upload PDF, DOCX, and TXT files with extraction, chunking, embeddings, reprocessing, and cascading deletion.', to: '/app/knowledge' },
              { icon: Users, tone: 'purple' as const, label: 'LEAD MANAGEMENT', title: 'Smart CRM', desc: 'Consent-first capture, HOT/WARM/COLD scoring, grid & table views, status workflows, and activity timeline.', to: '/app/leads' },
              { icon: BarChart3, tone: 'blue' as const, label: 'ANALYTICS', title: 'Real-Time Insights', desc: 'Live MongoDB metrics: autonomy rate, sentiment distribution, RAG source split, FAQs, and multilingual trends.', to: '/app/analytics' },
            ].map((item) => (
              <GlowCard key={item.title} corners className="flex h-full flex-col p-7">
                <div className="flex items-center justify-between">
                  <IconBadge tone={item.tone}><item.icon className="h-4 w-4" /></IconBadge>
                  <span className="font-mono text-[10px] tracking-[0.15em] text-ink-muted">{item.label}</span>
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold">{item.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">{item.desc}</p>
                <Link to={item.to} className="mt-6 inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.1em] text-accent-cyan hover:underline">
                  Open module <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </GlowCard>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="border-b border-night-700">
        <div className="mx-auto max-w-[1440px] px-6 py-20 sm:px-10">
          <Reveal>
            <SectionHeading eyebrow="PRICING" title="Transparent plans that scale with you" align="center" />
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {pricingPlans.map((plan) => (
              <GlowCard
                key={plan.name}
                corners
                className={`flex h-full flex-col p-7 ${plan.highlight ? 'flowing-border' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">{plan.name}</p>
                  {plan.highlight && <Badge tone="cyan">Popular</Badge>}
                </div>
                <p className="mt-4 font-display text-4xl font-bold">
                  {plan.price}
                  <span className="text-sm font-normal text-ink-muted"> / month</span>
                </p>
                <p className="mt-2 text-sm text-ink-muted">{plan.desc}</p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm text-ink-muted">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#00E5FF]" /> {feat}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/register"
                  className={`${plan.highlight ? 'btn-primary' : 'btn-secondary'} mt-7 w-full font-mono text-xs uppercase tracking-[0.12em]`}
                >
                  Get Started
                </Link>
              </GlowCard>
            ))}
          </div>
        </div>
      </section>

      {/* CONTACT / FINAL CTA */}
      <section id="contact" className="mx-auto max-w-[1440px] px-6 py-20 sm:px-10">
        <Reveal>
          <div className="glass-card flowing-border relative p-12 text-center sm:p-16">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#00E5FF]">
              SAHAYAK AI — INTELLIGENT BUSINESS INFRASTRUCTURE
            </p>
            <h2 className="mt-4 font-display text-3xl font-bold sm:text-5xl">
              Give Your Business an <span className="rgb-stroke-text">Intelligent Assistant.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm text-ink-muted">
              Deploy a grounded RAG chatbot, capture qualified leads, and escalate critical conversations — all inside one dark-studio command center.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/register" className="btn-primary !px-6 !py-3 font-mono text-xs uppercase tracking-[0.12em]">
                <Sparkles className="h-4 w-4" /> Create Workspace
              </Link>
              <a href="mailto:admin@sahayak.ai" className="btn-secondary !px-6 !py-3 font-mono text-xs uppercase tracking-[0.12em]">
                <Mail className="h-4 w-4" /> Contact Team
              </a>
            </div>
          </div>
        </Reveal>

        <footer className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-night-700 pt-8 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:flex-row">
          <div className="flex items-center gap-2.5">
            <SahayakMark />
            <span>SAHAYAK AI — YOUR SMART BUSINESS ASSISTANT</span>
          </div>
          <span>© 2026 SAHAYAK AI</span>
        </footer>
      </section>
    </div>
  );
}
