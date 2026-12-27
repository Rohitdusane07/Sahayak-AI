import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Globe, History, Plus } from 'lucide-react';
import ChatDemo from '@/components/ChatDemo';
import LazyRobot3D from '@/components/LazyRobot3D';
import type { RobotState } from '@/components/Robot3D';
import { PageHeader } from './PageHeader';
import { apiRequest, timeAgo } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface ConversationSummary {
  id: string;
  title: string;
  customerName: string;
  messageCount: number;
  lastMessageAt: string;
  status: string;
}

const LANGS = ['English', 'हिन्दी', 'मराठी', 'Español', 'Français', 'العربية', 'Deutsch'];

export default function ChatbotPage() {
  const { startup } = useAuth();
  const [history, setHistory] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [language, setLanguage] = useState('English');
  const [resetSignal, setResetSignal] = useState(0);
  const [robotState, setRobotState] = useState<RobotState>('idle');

  const loadHistory = useCallback(async () => {
    try {
      const data = await apiRequest<{ items: ConversationSummary[] }>('/conversations?limit=15');
      setHistory(data.items);
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleNewChat = () => {
    setSelectedId(null);
    setRobotState('idle');
    setResetSignal((n) => n + 1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Chatbot"
        subtitle={
          startup?.name
            ? `Searching only ${startup.name}'s isolated documents & FAQs.`
            : "Real-time RAG-first assistant synced with your startup's knowledge base."
        }
        action={
          <div className="flex flex-wrap gap-2">
            {startup?.slug && (
              <a
                href={`/c/${startup.slug}`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary !px-3.5 !text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5 text-accent-cyan" /> Public page
              </a>
            )}
            <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-night-800 px-3 py-2 text-xs text-ink-muted">
              <Globe className="h-4 w-4 text-accent-cyan" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="bg-transparent text-xs text-ink outline-none [&>option]:bg-night-900"
              >
                {LANGS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <button onClick={handleNewChat} className="btn-secondary !px-3.5">
              <Plus className="h-4 w-4" /> New chat
            </button>
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-4">
          {/* Live 3D robot presence panel */}
          <div className="glass-card flowing-border p-4">
            <div className="mb-1 flex items-center justify-between px-1">
              <span className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">Sahayak Core</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-cyan/30 bg-accent-cyan/10 px-2.5 py-0.5 font-mono text-[10px] uppercase text-accent-cyan">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-cyan" />
                {robotState}
              </span>
            </div>
            <LazyRobot3D state={robotState} height={240} scale={0.92} interactive />
          </div>

          <div className="glass-card h-fit p-5">
            <h3 className="flex items-center gap-2 font-display text-base font-semibold">
              <History className="h-4 w-4 text-accent-cyan" /> Conversation History
            </h3>
            <div className="slim-scroll mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
              {history.length === 0 ? (
                <p className="text-xs text-ink-muted">No conversations yet. Send a message to start!</p>
              ) : (
                history.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full rounded-xl border p-3 text-left transition-all ${
                      selectedId === c.id
                        ? 'border-accent-cyan/45 bg-primary-500/15'
                        : 'border-white/[0.06] bg-night-900/55 hover:border-primary-500/35 hover:bg-primary-500/5'
                    }`}
                  >
                    <p className="truncate text-sm font-medium">{c.title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {timeAgo(c.lastMessageAt)} · {c.messageCount} messages
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="xl:col-span-8">
          <ChatDemo
            mode="workspace"
            conversationId={selectedId}
            language={language}
            onLanguageChange={setLanguage}
            onRobotStateChange={setRobotState}
            resetSignal={resetSignal}
            onConversationUpdated={(id) => {
              setSelectedId(id);
              loadHistory();
            }}
          />
        </div>
      </div>
    </div>
  );
}
