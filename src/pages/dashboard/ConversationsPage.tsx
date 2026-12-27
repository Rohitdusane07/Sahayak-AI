import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, MessagesSquare, Bot, User, Loader2, X, CheckCircle2, Trash2 } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { GlowCard, Badge, StatCard } from '@/components/ui';
import { apiRequest, timeAgo } from '@/lib/api';

interface ConversationItem {
  id: string;
  customerName: string;
  channel: string;
  language: string;
  messageCount: number;
  lastSource?: string;
  sentiment: string;
  status: 'ACTIVE' | 'RESOLVED' | 'ESCALATED';
  lastMessageAt: string;
  lastMessagePreview: string;
}

interface ConvMessage {
  id: string;
  role: 'user' | 'assistant' | 'agent';
  text: string;
  source?: string;
  sentiment?: string;
  createdAt: string;
}

const sentimentTone = { Positive: 'green', Neutral: 'blue', Negative: 'amber', Frustrated: 'red', Angry: 'red' } as const;
const sourceLabel: Record<string, string> = {
  COMPANY_KNOWLEDGE: 'Company Knowledge',
  GENERAL_AI: 'AI Knowledge',
  HUMAN_SUPPORT: 'Human Support',
};

export default function ConversationsPage() {
  const [items, setItems] = useState<ConversationItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, escalated: 0, handledByAiPct: 100 });
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'RESOLVED' | 'ESCALATED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<ConvMessage[]>([]);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (query.trim()) params.set('search', query.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const data = await apiRequest<{ items: ConversationItem[]; summary: typeof summary }>(
        `/conversations?${params.toString()}`
      );
      setItems(data.items);
      setSummary(data.summary);
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openTranscript = async (conv: ConversationItem) => {
    setSelected(conv);
    setMessages([]);
    try {
      const data = await apiRequest<{ conversation: ConversationItem; messages: ConvMessage[] }>(
        `/conversations/${conv.id}`
      );
      setMessages(data.messages);
    } catch {
      // ignore
    }
  };

  const resolveConv = async (id: string) => {
    await apiRequest(`/conversations/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'RESOLVED' }),
    });
    setSelected(null);
    await load();
  };

  const deleteConv = async (id: string) => {
    await apiRequest(`/conversations/${id}`, { method: 'DELETE' });
    setSelected(null);
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Conversation History" subtitle="Every chat Sahayak has handled, across all channels and languages." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total conversations" value={String(summary.total)} icon={<MessagesSquare className="h-5 w-5" />} tone="blue" />
        <StatCard label="Escalated to human" value={String(summary.escalated)} icon={<User className="h-5 w-5" />} tone="amber" />
        <StatCard label="Handled without human" value={`${summary.handledByAiPct}%`} icon={<Bot className="h-5 w-5" />} tone="green" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-52 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-night-800 px-3.5 py-2.5">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-ink-muted/60"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'ACTIVE', 'RESOLVED', 'ESCALATED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                statusFilter === st ? 'border border-primary-500/40 bg-primary-500/20 text-primary-300' : 'border border-white/10 text-ink-muted hover:text-ink'
              }`}
            >
              {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12 text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-accent-cyan" /> Loading conversations…
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <GlowCard key={c.id} className="flex cursor-pointer flex-wrap items-center gap-4 p-5">
              <div onClick={() => openTranscript(c)} className="flex flex-1 flex-wrap items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500/40 to-accent-purple/40 font-display text-sm font-bold">
                  {c.customerName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1 basis-64">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{c.customerName}</p>
                    <Badge tone="purple">{c.channel}</Badge>
                    <Badge tone="blue">{c.language}</Badge>
                    <Badge tone={c.status === 'RESOLVED' ? 'green' : c.status === 'ESCALATED' ? 'amber' : 'cyan'}>{c.status}</Badge>
                  </div>
                  <p className="mt-1 truncate text-sm text-ink-muted">"{c.lastMessagePreview}"</p>
                  <p className="mt-1 text-xs text-ink-muted/70">{timeAgo(c.lastMessageAt)} · {c.messageCount} messages</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <Badge tone={sentimentTone[c.sentiment as keyof typeof sentimentTone] ?? 'blue'}>{c.sentiment}</Badge>
                  <span className="text-[11px] text-ink-muted">{c.lastSource ? sourceLabel[c.lastSource] ?? c.lastSource : '—'}</span>
                </div>
              </div>
            </GlowCard>
          ))}
          {items.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 p-12 text-center text-sm text-ink-muted">
              No conversations match your search.
            </div>
          )}
        </div>
      )}

      {createPortal(
        <AnimatePresence>
          {selected && (
            <>
              <motion.div
                className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setSelected(null)}
              />
              <motion.aside
                className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-lg flex-col border-l border-white/10 bg-night-900 p-6 shadow-2xl"
                initial={{ x: 520 }} animate={{ x: 0 }} exit={{ x: 520 }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              >
                <div className="flex items-start justify-between border-b border-white/10 pb-4">
                  <div>
                    <h3 className="font-display text-lg font-bold">{selected.customerName}</h3>
                    <p className="text-xs text-ink-muted">{selected.channel} · {selected.language} · {selected.status}</p>
                  </div>
                  <button onClick={() => setSelected(null)} className="rounded-lg p-2 text-ink-muted hover:bg-white/5"><X className="h-5 w-5" /></button>
                </div>
                <div className="slim-scroll my-4 flex-1 space-y-3 overflow-y-auto pr-1">
                  {messages.map((m) => (
                    <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.role === 'user' ? 'bg-primary-600 text-white' : 'border border-white/10 bg-night-800'}`}>
                        {m.text}
                      </div>
                      <span className="mt-1 text-[10px] text-ink-muted/70">
                        {m.role}{m.source ? ` · ${sourceLabel[m.source] ?? m.source}` : ''} · {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 border-t border-white/10 pt-4">
                  {selected.status !== 'RESOLVED' && (
                    <button onClick={() => resolveConv(selected.id)} className="btn-primary flex-1 !px-3">
                      <CheckCircle2 className="h-4 w-4" /> Mark resolved
                    </button>
                  )}
                  <button onClick={() => deleteConv(selected.id)} className="btn-secondary !px-3 !text-red-400 hover:!border-red-400/40">
                    <Trash2 className="h-4 w-4" /> Delete
                  </button>
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
