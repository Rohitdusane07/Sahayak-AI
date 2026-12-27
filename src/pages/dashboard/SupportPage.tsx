import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Headphones, AlertTriangle, Check, Clock, ArrowUpRight, Loader2, Send, UserPlus, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { GlowCard, Badge, StatCard } from '@/components/ui';
import { apiRequest, timeAgo } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface Ticket {
  id: string;
  subject: string;
  customerName: string;
  reason: string;
  priority: 'URGENT' | 'HIGH' | 'NORMAL';
  status: 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  assignedAgentName: string;
  createdAt: string;
}

const statusTone = { OPEN: 'amber', ASSIGNED: 'blue', IN_PROGRESS: 'blue', RESOLVED: 'green', CLOSED: 'green' } as const;
const statusLabel = { OPEN: 'Waiting', ASSIGNED: 'Assigned', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved', CLOSED: 'Closed' } as const;
const priorityTone = { URGENT: 'red', HIGH: 'amber', NORMAL: 'blue' } as const;

export default function SupportPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'open' | 'resolved'>('open');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [summary, setSummary] = useState({ waiting: 0, inProgress: 0, resolved: 0, open: 0, avgFirstResponseMin: 0 });
  const [loading, setLoading] = useState(true);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({ name: '', email: '', password: '' });
  const [inviting, setInviting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<{ items: Ticket[]; summary: typeof summary }>(
        `/support?group=${tab}&limit=50`
      );
      setTickets(data.items);
      setSummary(data.summary);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const takeOver = async (id: string) => {
    await apiRequest(`/support/${id}/assign`, { method: 'POST', body: JSON.stringify({}) });
    await load();
  };

  const sendReply = async (id: string) => {
    if (!replyText.trim()) return;
    await apiRequest(`/support/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ message: replyText.trim(), sendToCustomer: true }),
    });
    setReplyText('');
    setReplyingId(null);
    await load();
  };

  const resolveTicket = async (id: string) => {
    await apiRequest(`/support/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'RESOLVED', resolutionNote: 'Resolved by human support agent.' }),
    });
    await load();
  };

  const inviteAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setInviting(true);
    try {
      await apiRequest('/users/team/invite', {
        method: 'POST',
        body: JSON.stringify(inviteForm),
      });
      setInviteForm({ name: '', email: '', password: '' });
      setShowInvite(false);
      setFeedback({ type: 'ok', text: 'Support agent account created.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Human Support"
        subtitle="Queries Sahayak flagged for your team, with full conversation context."
        action={
          user?.role === 'STARTUP_ADMIN' ? (
            <button onClick={() => setShowInvite(true)} className="btn-primary !px-3.5 !py-2">
              <UserPlus className="h-4 w-4" /> Invite agent
            </button>
          ) : undefined
        }
      />

      {feedback && (
        <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${feedback.type === 'ok' ? 'border-ok/30 bg-ok/10 text-ok' : 'border-red-500/30 bg-red-500/10 text-red-300'}`}>
          {feedback.type === 'ok' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          {feedback.text}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Awaiting response" value={String(summary.waiting)} icon={<Clock className="h-5 w-5" />} tone="amber" />
        <StatCard label="In progress" value={String(summary.inProgress)} icon={<ArrowUpRight className="h-5 w-5" />} tone="blue" />
        <StatCard label="Avg. first response" value={`${summary.avgFirstResponseMin} min`} icon={<Check className="h-5 w-5" />} tone="green" />
      </div>

      <div className="flex gap-2">
        {([
          ['open', 'Open', summary.open],
          ['resolved', 'Resolved', summary.resolved],
        ] as const).map(([key, label, count]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              tab === key ? 'border border-primary-500/40 bg-primary-500/20 text-primary-300' : 'border border-white/10 text-ink-muted hover:text-ink'
            }`}
          >
            {label} ({count})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12 text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-accent-cyan" /> Loading tickets…
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket, i) => (
            <motion.div key={ticket.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <GlowCard className="p-5">
                <div className="flex flex-wrap items-center gap-4">
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${ticket.priority === 'URGENT' ? 'bg-red-500/15 text-red-400' : 'bg-warn/15 text-warn'}`}>
                    {ticket.priority === 'URGENT' ? <AlertTriangle className="h-5 w-5" /> : <Headphones className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="font-semibold">{ticket.subject}</p>
                    <p className="mt-0.5 text-sm text-ink-muted">{ticket.customerName} · {ticket.reason}</p>
                    <p className="mt-0.5 text-xs text-ink-muted/70">
                      {timeAgo(ticket.createdAt)}{ticket.assignedAgentName ? ` · Assigned to ${ticket.assignedAgentName}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Badge tone={priorityTone[ticket.priority]}>{ticket.priority}</Badge>
                    <Badge tone={statusTone[ticket.status]}>{statusLabel[ticket.status]}</Badge>
                    {ticket.status === 'OPEN' && (
                      <button onClick={() => takeOver(ticket.id)} className="btn-secondary !px-3.5 !py-2 !text-xs">Take over</button>
                    )}
                    {ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED' && (
                      <>
                        <button onClick={() => setReplyingId(replyingId === ticket.id ? null : ticket.id)} className="btn-secondary !px-3.5 !py-2 !text-xs">Reply</button>
                        <button onClick={() => resolveTicket(ticket.id)} className="btn-primary !px-3.5 !py-2 !text-xs">Resolve</button>
                      </>
                    )}
                  </div>
                </div>
                {replyingId === ticket.id && (
                  <div className="mt-4 flex gap-2 border-t border-white/5 pt-4">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply to the customer…"
                      className="input-dark flex-1"
                    />
                    <button onClick={() => sendReply(ticket.id)} className="btn-primary !px-4">
                      <Send className="h-4 w-4" /> Send
                    </button>
                  </div>
                )}
              </GlowCard>
            </motion.div>
          ))}
          {tickets.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 p-12 text-center text-sm text-ink-muted">
              Nothing here — all caught up. Sahayak is handling everything on its own.
            </div>
          )}
        </div>
      )}
      {createPortal(
        <AnimatePresence>
          {showInvite && (
            <motion.div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowInvite(false)}
            >
              <motion.form
                onSubmit={inviteAgent}
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                className="slim-scroll max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-white/10 bg-night-900 p-6 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold">Invite Support Agent</h3>
                  <button type="button" onClick={() => setShowInvite(false)} className="rounded-lg p-1.5 text-ink-muted hover:bg-white/5"><X className="h-4 w-4" /></button>
                </div>
                <input required placeholder="Agent full name" value={inviteForm.name} onChange={(e) => setInviteForm((s) => ({ ...s, name: e.target.value }))} className="input-dark" />
                <input required type="email" placeholder="Agent email" value={inviteForm.email} onChange={(e) => setInviteForm((s) => ({ ...s, email: e.target.value }))} className="input-dark" />
                <input required type="password" minLength={6} placeholder="Temporary password (min 6 chars)" value={inviteForm.password} onChange={(e) => setInviteForm((s) => ({ ...s, password: e.target.value }))} className="input-dark" />
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowInvite(false)} className="btn-secondary !px-4">Cancel</button>
                  <button disabled={inviting} type="submit" className="btn-primary !px-4">{inviting && <Loader2 className="h-4 w-4 animate-spin" />} Create agent</button>
                </div>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
