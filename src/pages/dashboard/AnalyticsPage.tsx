import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from './PageHeader';
import { GlowCard, StatCard, SkeletonCard } from '@/components/ui';
import { useTheme } from '@/context/ThemeContext';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, Radar, BarChart, Bar, Cell, Legend,
} from 'recharts';
import { MessagesSquare, Zap, SmilePlus, Handshake, FileText, Brain, Headphones, AlertCircle, RefreshCw, Calendar } from 'lucide-react';
import { apiRequest } from '@/lib/api';

const languageColors = ['#00E5FF', '#3B82F6', '#A855F7', '#22C55E', '#FFE66D', '#FF4FD8'];

type RangeKey = 'today' | '7d' | '30d' | '90d' | 'custom';

interface AnalyticsData {
  overview: {
    totalConversations: number;
    activeConversations: number;
    resolvedConversations: number;
    totalLeads: number;
    newLeads: number;
    wonLeads: number;
    leadConversionRate: number;
    hotLeads: number;
    warmLeads: number;
    coldLeads: number;
    totalDocuments: number;
    documentStatus: { uploaded: number; processing: number; completed: number; failed: number };
    aiResponseRate: number;
    positiveSentimentPct: number;
    humanEscalationRate: number;
    avgResponseTimeMs: number;
    openTickets: number;
    resolvedTickets: number;
  };
  sourceDistribution: {
    COMPANY_KNOWLEDGE: number;
    GENERAL_AI: number;
    HUMAN_SUPPORT: number;
    total: number;
  };
  dailyTrends: Array<{ day: string; chats: number; resolved: number; leads: number }>;
  languageUsage: Array<{ lang: string; value: number }>;
  qualityRadar: Array<{ metric: string; value: number }>;
}

export default function AnalyticsPage() {
  const { isDark } = useTheme();
  const [range, setRange] = useState<RangeKey>('7d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    if (range === 'custom' && (!customFrom || !customTo)) return;
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams({ range });
      if (range === 'custom') {
        params.set('from', customFrom);
        params.set('to', customTo);
      }
      const res = await apiRequest<AnalyticsData>(`/analytics?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError((err as Error).message || 'Could not load analytics.');
    } finally {
      setLoading(false);
    }
  }, [range, customFrom, customTo]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const themedTooltip = {
    contentStyle: {
      background: isDark ? '#101116' : '#FFFFFF',
      border: isDark ? '1px solid #30323A' : '1px solid #D8DCE5',
      borderRadius: 6,
      fontSize: 12,
      color: isDark ? '#F5F5F7' : '#0F1117',
    },
    labelStyle: { color: isDark ? '#A1A1AA' : '#5C6270' },
  };
  const axisStroke = isDark ? '#A1A1AA' : '#5C6270';
  const gridStroke = isDark ? 'rgba(48,50,58,0.6)' : 'rgba(15,17,23,0.08)';

  const ov = data?.overview;
  const trends = (data?.dailyTrends ?? []).map((t) => ({
    label: t.day,
    conversations: t.chats,
    resolved: t.resolved,
    leads: t.leads,
  }));
  const languageUsage = data?.languageUsage ?? [];
  const qualityRadar = data?.qualityRadar ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Reports"
        subtitle="Calculated directly from MongoDB records for the selected period."
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              ['today', 'Today'],
              ['7d', '7 Days'],
              ['30d', '30 Days'],
              ['90d', '90 Days'],
              ['custom', 'Custom'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`rounded px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  range === key
                    ? 'border border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                    : 'border border-night-700 bg-night-900 text-ink-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      {range === 'custom' && (
        <div className="glass-card flex flex-wrap items-center gap-3 p-4">
          <Calendar className="h-4 w-4 text-[#00E5FF]" />
          <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="input-dark !w-auto !py-1.5 text-xs" />
          <span className="text-xs text-ink-muted">to</span>
          <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="input-dark !w-auto !py-1.5 text-xs" />
          <button type="button" onClick={loadAnalytics} className="btn-secondary !px-3 !py-1.5 !text-xs">Apply</button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" /> {error}</span>
          <button type="button" onClick={loadAnalytics} className="btn-secondary !px-3 !py-1 !text-xs">
            <RefreshCw className="h-3 w-3" /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <SkeletonCard className="h-80" />
            <SkeletonCard className="h-80" />
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Conversations" value={String(ov?.totalConversations ?? 0)} icon={<MessagesSquare className="h-4 w-4" />} tone="blue" />
            <StatCard label="AI autonomy rate" value={`${ov?.aiResponseRate ?? 0}%`} icon={<Zap className="h-4 w-4" />} tone="cyan" />
            <StatCard label="Positive sentiment" value={`${ov?.positiveSentimentPct ?? 0}%`} icon={<SmilePlus className="h-4 w-4" />} tone="green" />
            <StatCard label="Lead conversion" value={`${ov?.leadConversionRate ?? 0}%`} delta={`${ov?.wonLeads ?? 0} won`} icon={<Handshake className="h-4 w-4" />} tone="purple" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <GlowCard corners className="p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Lead Breakdown</p>
              <p className="mt-2 font-display text-lg font-bold">
                {ov?.hotLeads ?? 0} Hot · {ov?.warmLeads ?? 0} Warm · {ov?.coldLeads ?? 0} Cold
              </p>
            </GlowCard>
            <GlowCard corners className="p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Knowledge Base Status</p>
              <p className="mt-2 font-display text-lg font-bold">
                {ov?.documentStatus.completed ?? 0} Indexed · {(ov?.documentStatus.processing ?? 0) + (ov?.documentStatus.uploaded ?? 0)} Pending · {ov?.documentStatus.failed ?? 0} Failed
              </p>
            </GlowCard>
            <GlowCard corners className="p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Support Tickets</p>
              <p className="mt-2 font-display text-lg font-bold">
                {ov?.openTickets ?? 0} Open · {ov?.resolvedTickets ?? 0} Resolved
              </p>
            </GlowCard>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <GlowCard corners className="p-6">
              <h3 className="font-display text-lg font-semibold">Conversations & Leads Trend</h3>
              <p className="text-xs text-ink-muted">Total, resolved conversations, and captured leads</p>
              <div className="mt-6 h-72">
                {ov?.totalConversations === 0 && ov?.totalLeads === 0 ? (
                  <div className="flex h-full items-center justify-center rounded border border-dashed border-night-700 text-xs text-ink-muted">
                    No conversation or lead activity in this date range yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trends} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="label" stroke={axisStroke} fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} stroke={axisStroke} fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip {...themedTooltip} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="conversations" name="Conversations" stroke="#00E5FF" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#22C55E" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="leads" name="Leads" stroke="#A855F7" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </GlowCard>

            <GlowCard corners className="p-6">
              <h3 className="font-display text-lg font-semibold">Answer Quality Scorecard</h3>
              <p className="text-xs text-ink-muted">
                Escalation rate: {ov?.humanEscalationRate ?? 0}% · Avg response: {ov?.avgResponseTimeMs ?? 0} ms
              </p>
              <div className="mt-6 h-72">
                {qualityRadar.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded border border-dashed border-night-700 text-xs text-ink-muted">
                    Start chatting to generate real quality metrics.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={qualityRadar} outerRadius="72%">
                      <PolarGrid stroke={gridStroke} />
                      <PolarAngleAxis dataKey="metric" tick={{ fill: axisStroke, fontSize: 11 }} />
                      <Radar dataKey="value" stroke="#00E5FF" fill="#00E5FF" fillOpacity={0.22} strokeWidth={2} />
                      <Tooltip {...themedTooltip} />
                    </RadarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </GlowCard>

            <GlowCard corners className="p-6 xl:col-span-2">
              <h3 className="font-display text-lg font-semibold">AI Response Source Distribution</h3>
              <p className="text-xs text-ink-muted">Real counts across RAG company knowledge, general AI fallback, and human support</p>
              {(() => {
                const sd = data?.sourceDistribution ?? { COMPANY_KNOWLEDGE: 0, GENERAL_AI: 0, HUMAN_SUPPORT: 0, total: 0 };
                const denom = sd.total || 1;
                const items = [
                  { label: 'COMPANY_KNOWLEDGE (RAG)', count: sd.COMPANY_KNOWLEDGE, pct: sd.total ? Math.round((sd.COMPANY_KNOWLEDGE / denom) * 100) : 0, icon: FileText, bar: 'from-[#00E5FF] to-[#3B82F6]', text: 'text-[#00E5FF]' },
                  { label: 'GENERAL_AI (Fallback)', count: sd.GENERAL_AI, pct: sd.total ? Math.round((sd.GENERAL_AI / denom) * 100) : 0, icon: Brain, bar: 'from-[#A855F7] to-[#FF4FD8]', text: 'text-[#A855F7]' },
                  { label: 'HUMAN_SUPPORT (Escalated)', count: sd.HUMAN_SUPPORT, pct: sd.total ? Math.round((sd.HUMAN_SUPPORT / denom) * 100) : 0, icon: Headphones, bar: 'from-[#FFE66D] to-[#FF4FD8]', text: 'text-amber-400' },
                ];
                return (
                  <div className="mt-4 grid gap-4 md:grid-cols-3">
                    {items.map((item) => (
                      <div key={item.label} className="rounded border border-night-700 bg-night-900/60 p-4">
                        <div className="flex items-center justify-between text-xs">
                          <span className={`flex items-center gap-1.5 font-mono text-[10px] ${item.text}`}>
                            <item.icon className="h-3.5 w-3.5" /> {item.label}
                          </span>
                          <span className="font-mono font-semibold text-ink">{item.count}</span>
                        </div>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-sm bg-night-700">
                          <div className={`h-full bg-gradient-to-r ${item.bar}`} style={{ width: `${item.pct}%` }} />
                        </div>
                        <p className="mt-1.5 text-[11px] text-ink-muted">{item.pct}% of replies</p>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </GlowCard>

            <GlowCard corners className="p-6 xl:col-span-2">
              <h3 className="font-display text-lg font-semibold">Multilingual Usage</h3>
              <p className="text-xs text-ink-muted">Conversations by detected/selected language</p>
              <div className="mt-6 h-64">
                {languageUsage.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded border border-dashed border-night-700 text-xs text-ink-muted">
                    No multilingual conversations recorded yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={languageUsage} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="lang" stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip {...themedTooltip} cursor={{ fill: 'rgba(0,229,255,0.06)' }} />
                      <Bar dataKey="value" name="Conversations" radius={[4, 4, 0, 0]} barSize={36}>
                        {languageUsage.map((entry, i) => (
                          <Cell key={entry.lang} fill={languageColors[i % languageColors.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </GlowCard>
          </div>
        </>
      )}
    </div>
  );
}
