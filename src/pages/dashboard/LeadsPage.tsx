import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, Flame, ThumbsUp, Snowflake, Mail, Phone, Calendar, MessageSquare, X, Loader2, Trash2, AlertCircle, Plus, LayoutGrid, List } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { GlowCard, Badge } from '@/components/ui';
import { apiRequest, timeAgo } from '@/lib/api';

type LeadStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'WON' | 'LOST';
type Priority = 'HOT' | 'WARM' | 'COLD';

interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  inquiry: string;
  interestedProduct: string;
  createdAt: string;
  status: LeadStatus;
  priority: Priority;
  sentiment: string;
  activity?: Array<{ action: string; note?: string; at: string }>;
}

const priorityMeta: Record<Priority, { label: string; icon: typeof Flame; chip: string }> = {
  HOT: { label: 'Hot', icon: Flame, chip: 'bg-red-500/15 text-red-400 border-red-500/30' },
  WARM: { label: 'Warm', icon: ThumbsUp, chip: 'bg-warn/15 text-warn border-warn/30' },
  COLD: { label: 'Cold', icon: Snowflake, chip: 'bg-primary-500/15 text-primary-300 border-primary-500/30' },
};

const statusTone: Record<LeadStatus, 'blue' | 'cyan' | 'green' | 'amber' | 'red'> = {
  NEW: 'blue', CONTACTED: 'cyan', QUALIFIED: 'amber', WON: 'green', LOST: 'red',
};

const statusLabel: Record<LeadStatus, string> = {
  NEW: 'New', CONTACTED: 'Contacted', QUALIFIED: 'Qualified', WON: 'Won', LOST: 'Lost',
};

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [summary, setSummary] = useState({ HOT: 0, WARM: 0, COLD: 0, total: 0 });
  const [query, setQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'priority' | 'status'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selected, setSelected] = useState<Lead | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newLead, setNewLead] = useState({ name: '', email: '', phone: '', company: '', inquiry: '', priority: 'WARM' as Priority });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLeads = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (priorityFilter !== 'All') params.set('priority', priorityFilter.toUpperCase());
      if (query.trim()) params.set('search', query.trim());
      const data = await apiRequest<{ items: Lead[]; summary: typeof summary }>(`/leads?${params.toString()}`);
      setLeads(data.items);
      setSummary(data.summary);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [priorityFilter, query]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const updateLeadFields = async (id: string, patch: { status?: LeadStatus; priority?: Priority }) => {
    try {
      const updated = await apiRequest<Lead>(`/leads/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setSelected(updated);
      await loadLeads();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const updateStatus = (id: string, status: LeadStatus) => updateLeadFields(id, { status });

  const sortedLeads = [...leads].sort((a, b) => {
    if (sortBy === 'priority') {
      const rank: Record<Priority, number> = { HOT: 0, WARM: 1, COLD: 2 };
      return rank[a.priority] - rank[b.priority];
    }
    if (sortBy === 'status') return a.status.localeCompare(b.status);
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const removeLead = async (id: string) => {
    try {
      await apiRequest(`/leads/${id}`, { method: 'DELETE' });
      setSelected(null);
      await loadLeads();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const createLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLead.name.trim()) return;
    setError('');
    setSaving(true);
    try {
      await apiRequest('/leads', {
        method: 'POST',
        body: JSON.stringify(newLead),
      });
      setNewLead({ name: '', email: '', phone: '', company: '', inquiry: '', priority: 'WARM' });
      setShowAdd(false);
      await loadLeads();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lead Management"
        subtitle="Every conversation automatically becomes a qualified, prioritized lead."
        action={
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex gap-5">
              {(['HOT', 'WARM', 'COLD'] as Priority[]).map((p) => {
                const M = priorityMeta[p];
                return (
                  <div key={p} className="flex items-center gap-2">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${M.chip}`}><M.icon className="h-4 w-4" /></span>
                    <div><p className="font-display text-lg font-bold leading-none">{summary[p]}</p><p className="text-xs text-ink-muted">{M.label}</p></div>
                  </div>
                );
              })}
            </div>
            <button onClick={() => setShowAdd(true)} className="btn-primary !px-3.5 !py-2">
              <Plus className="h-4 w-4" /> Add lead
            </button>
          </div>
        }
      />

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-52 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-night-800 px-3.5 py-2.5">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email, or company…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-ink-muted/60"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Hot', 'Warm', 'Cold'].map((f) => (
            <button
              key={f}
              onClick={() => setPriorityFilter(f)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                priorityFilter === f ? 'border border-primary-500/40 bg-primary-500/20 text-primary-300' : 'border border-white/10 text-ink-muted hover:text-ink'
              }`}
            >
              {f}
            </button>
          ))}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'priority' | 'status')}
            aria-label="Sort leads"
            className="input-dark !w-auto !py-1.5 !text-xs [&>option]:bg-night-900"
          >
            <option value="newest">Sort: Newest</option>
            <option value="priority">Sort: Priority</option>
            <option value="status">Sort: Status</option>
          </select>
          <div className="ml-1 flex rounded-lg border border-white/10 bg-night-800 p-0.5">
            <button onClick={() => setViewMode('grid')} title="Grid view" className={`rounded-md p-1.5 transition-colors ${viewMode === 'grid' ? 'bg-primary-500/25 text-accent-cyan' : 'text-ink-muted hover:text-ink'}`}>
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => setViewMode('table')} title="Table view" className={`rounded-md p-1.5 transition-colors ${viewMode === 'table' ? 'bg-primary-500/25 text-accent-cyan' : 'text-ink-muted hover:text-ink'}`}>
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12 text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-accent-cyan" /> Loading leads…
        </div>
      ) : viewMode === 'table' ? (
        <GlowCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-ink-muted">
                  <th className="px-6 py-4 font-semibold">Lead</th>
                  <th className="px-6 py-4 font-semibold">Company</th>
                  <th className="px-6 py-4 font-semibold">Priority</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 font-semibold">Sentiment</th>
                  <th className="px-6 py-4 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody>
                {sortedLeads.map((lead) => {
                  const M = priorityMeta[lead.priority];
                  return (
                    <tr
                      key={lead.id}
                      onClick={() => setSelected(lead)}
                      className="cursor-pointer border-b border-white/5 transition-colors last:border-0 hover:bg-white/[0.03]"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold">{lead.name}</p>
                        <p className="text-xs text-ink-muted">{lead.email || '—'}</p>
                      </td>
                      <td className="px-6 py-4 text-ink-muted">{lead.company || '—'}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${M.chip}`}>
                          <M.icon className="h-3 w-3" /> {M.label}
                        </span>
                      </td>
                      <td className="px-6 py-4"><Badge tone={statusTone[lead.status]}>{statusLabel[lead.status]}</Badge></td>
                      <td className="px-6 py-4 text-ink-muted">{lead.sentiment}</td>
                      <td className="px-6 py-4 text-ink-muted">{timeAgo(lead.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlowCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {sortedLeads.map((lead) => {
              const M = priorityMeta[lead.priority];
              return (
                <motion.div
                  key={lead.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.25 }}
                >
                  <GlowCard className="flex h-full cursor-pointer flex-col p-5">
                    <div onClick={() => setSelected(lead)} className="flex-1">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-primary-500/40 to-accent-purple/40 font-display text-sm font-bold">
                            {lead.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold">{lead.name}</p>
                            <p className="text-xs text-ink-muted">{timeAgo(lead.createdAt)}</p>
                          </div>
                        </div>
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${M.chip}`}>
                          <M.icon className="h-3 w-3" /> {M.label}
                        </span>
                      </div>
                      <p className="mt-4 line-clamp-2 text-sm text-ink-muted">"{lead.inquiry || 'Interested in Sahayak AI'}"</p>
                      <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3">
                        <Badge tone={statusTone[lead.status]}>{statusLabel[lead.status]}</Badge>
                        <span className="text-xs text-ink-muted">{lead.sentiment} sentiment</span>
                      </div>
                    </div>
                  </GlowCard>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {!loading && leads.length === 0 && (
        <div className="rounded-2xl border border-dashed border-white/10 p-12 text-center text-sm text-ink-muted">
          No leads yet. Your captured leads will appear here.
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
                className="fixed bottom-0 right-0 top-0 z-50 w-full max-w-md overflow-y-auto border-l border-white/10 bg-night-900 p-6 shadow-2xl slim-scroll"
                initial={{ x: 480 }} animate={{ x: 0 }} exit={{ x: 480 }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-primary-500/40 to-accent-purple/40 font-display font-bold">
                      {selected.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold">{selected.name}</h3>
                      <Badge tone={statusTone[selected.status]}>{statusLabel[selected.status]}</Badge>
                    </div>
                  </div>
                  <button onClick={() => setSelected(null)} className="rounded-lg p-2 text-ink-muted hover:bg-white/5"><X className="h-5 w-5" /></button>
                </div>

                <div className="mt-6 space-y-3 text-sm">
                  <p className="flex items-center gap-3 text-ink-muted"><Mail className="h-4 w-4 text-accent-cyan" /> {selected.email || 'Not provided'}</p>
                  <p className="flex items-center gap-3 text-ink-muted"><Phone className="h-4 w-4 text-accent-cyan" /> {selected.phone || 'Not provided'}</p>
                  <p className="flex items-center gap-3 text-ink-muted"><Calendar className="h-4 w-4 text-accent-cyan" /> Created {timeAgo(selected.createdAt)}</p>
                  <p className="flex items-center gap-3 text-ink-muted">
                    {(() => { const M = priorityMeta[selected.priority]; return <M.icon className="h-4 w-4 text-accent-cyan" />; })()}
                    {priorityMeta[selected.priority].label} lead · {selected.sentiment} sentiment
                  </p>
                </div>

                <div className="mt-6 rounded-xl border border-white/10 bg-night-800/70 p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold text-accent-cyan"><MessageSquare className="h-3.5 w-3.5" /> CUSTOMER INQUIRY</p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">"{selected.inquiry || 'No inquiry details recorded.'}"</p>
                </div>

                {selected.activity && selected.activity.length > 0 && (
                  <div className="mt-6">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">Activity Timeline</p>
                    <div className="space-y-3 border-l border-accent-cyan/30 pl-4">
                      {selected.activity.slice().reverse().map((act, idx) => (
                        <div key={idx} className="relative">
                          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-accent-cyan shadow-[0_0_8px_#22D3EE]" />
                          <p className="text-xs font-medium">{act.action}</p>
                          {act.note && <p className="text-[11px] text-ink-muted">{act.note}</p>}
                          <p className="text-[10px] text-ink-muted/70">{timeAgo(act.at)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5">
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-ink-muted">Priority Classification</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['HOT', 'WARM', 'COLD'] as Priority[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => updateLeadFields(selected.id, { priority: p })}
                        className={`rounded border px-2 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                          selected.priority === p
                            ? priorityMeta[p].chip
                            : 'border-night-700 text-ink-muted hover:text-ink'
                        }`}
                      >
                        {priorityMeta[p].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button onClick={() => updateStatus(selected.id, 'CONTACTED')} className="btn-secondary !px-3">Mark Contacted</button>
                  <button onClick={() => updateStatus(selected.id, 'WON')} className="btn-primary !px-3">Mark as Won</button>
                </div>
                <button onClick={() => removeLead(selected.id)} className="btn-secondary mt-3 w-full !text-red-400 hover:!border-red-400/40">
                  <Trash2 className="h-4 w-4" /> Delete lead
                </button>
              </motion.aside>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
      {createPortal(
        <AnimatePresence>
          {showAdd && (
            <motion.div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowAdd(false)}
            >
              <motion.form
                onSubmit={createLead}
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                className="slim-scroll max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-white/10 bg-night-900 p-6 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold">Add Lead</h3>
                  <button type="button" onClick={() => setShowAdd(false)} className="rounded-lg p-1.5 text-ink-muted hover:bg-white/5"><X className="h-4 w-4" /></button>
                </div>
                <input required placeholder="Full name" value={newLead.name} onChange={(e) => setNewLead((s) => ({ ...s, name: e.target.value }))} className="input-dark" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input type="email" placeholder="Email" value={newLead.email} onChange={(e) => setNewLead((s) => ({ ...s, email: e.target.value }))} className="input-dark" />
                  <input placeholder="Phone" value={newLead.phone} onChange={(e) => setNewLead((s) => ({ ...s, phone: e.target.value }))} className="input-dark" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input placeholder="Company" value={newLead.company} onChange={(e) => setNewLead((s) => ({ ...s, company: e.target.value }))} className="input-dark" />
                  <select value={newLead.priority} onChange={(e) => setNewLead((s) => ({ ...s, priority: e.target.value as Priority }))} className="input-dark [&>option]:bg-night-900">
                    <option value="HOT">Hot Lead</option>
                    <option value="WARM">Warm Lead</option>
                    <option value="COLD">Cold Lead</option>
                  </select>
                </div>
                <textarea rows={3} placeholder="Customer inquiry or notes" value={newLead.inquiry} onChange={(e) => setNewLead((s) => ({ ...s, inquiry: e.target.value }))} className="input-dark resize-none" />
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary !px-4">Cancel</button>
                  <button disabled={saving} type="submit" className="btn-primary !px-4">{saving && <Loader2 className="h-4 w-4 animate-spin" />} Save lead</button>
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
