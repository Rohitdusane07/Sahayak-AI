import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from './PageHeader';
import { GlowCard, StatCard, Badge, IconBadge, SkeletonCard } from '@/components/ui';
import { RobotAvatar } from '@/components/ChatDemo';
import { useTheme } from '@/context/ThemeContext';
import {
  MessagesSquare, Users, CheckCircle2, FileText, Zap, Smile,
  TrendingUp, Plus, ArrowRight, AlertCircle, RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts';
import { apiRequest, timeAgo } from '@/lib/api';

interface OverviewAnalytics {
  overview: {
    totalConversations: number;
    activeConversations: number;
    resolvedConversations: number;
    totalLeads: number;
    newLeads: number;
    hotLeads: number;
    warmLeads: number;
    coldLeads: number;
    totalDocuments: number;
    documentStatus: { uploaded: number; processing: number; completed: number; failed: number };
    aiResponseRate: number;
    positiveSentimentPct: number;
    avgResponseTimeMs: number;
    openTickets: number;
    resolvedTickets: number;
  };
  sentimentDistribution: Array<{ name: string; value: number; count: number; color: string }>;
  topFaqs: Array<{ q: string; count: number }>;
  dailyTrends: Array<{ day: string; chats: number; leads: number }>;
}

interface RecentConv {
  id: string;
  customerName: string;
  lastMessagePreview: string;
  sentiment: string;
  lastMessageAt: string;
}

interface RecentLead {
  id: string;
  name: string;
  company: string;
  priority: 'HOT' | 'WARM' | 'COLD';
  createdAt: string;
}

interface RecentDoc {
  id: string;
  name: string;
  size: string;
  status: 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
}

const chartTooltip = {
  contentStyle: { background: '#17233B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, fontSize: 12 },
  labelStyle: { color: '#94A3B8' },
};

export default function OverviewPage() {
  const { isDark } = useTheme();
  const [analytics, setAnalytics] = useState<OverviewAnalytics | null>(null);
  const [recentConvs, setRecentConvs] = useState<RecentConv[]>([]);
  const [recentLeads, setRecentLeads] = useState<RecentLead[]>([]);
  const [recentDocs, setRecentDocs] = useState<RecentDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setError('');
    try {
      const [a, c, l, d] = await Promise.all([
        apiRequest<OverviewAnalytics>('/analytics/overview'),
        apiRequest<{ items: RecentConv[] }>('/conversations?limit=4'),
        apiRequest<{ items: RecentLead[] }>('/leads?limit=4'),
        apiRequest<{ items: RecentDoc[] }>('/documents?limit=3'),
      ]);
      setAnalytics(a);
      setRecentConvs(c.items);
      setRecentLeads(l.items);
      setRecentDocs(d.items);
    } catch (err) {
      if (!silent) setError((err as Error).message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
    // Controlled live refresh every 20s only while tab is visible
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadAll(true);
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <div className="grid gap-6 xl:grid-cols-3">
          <SkeletonCard className="h-80 xl:col-span-2" />
          <SkeletonCard className="h-80" />
        </div>
      </div>
    );
  }

  const themedTooltip = {
    contentStyle: {
      background: isDark ? 'rgba(17,24,43,0.92)' : 'rgba(255,255,255,0.95)',
      border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(37,99,235,0.18)',
      borderRadius: 12,
      fontSize: 12,
      color: isDark ? '#F8FAFC' : '#172033',
      backdropFilter: 'blur(12px)',
    },
    labelStyle: { color: isDark ? '#94A3B8' : '#475569' },
  };
  const axisStroke = isDark ? '#94A3B8' : '#475569';
  const gridStroke = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(23,32,51,0.1)';

  const ov = analytics?.overview;
  const sentimentData = analytics?.sentimentDistribution ?? [];
  const activityData = analytics?.dailyTrends ?? [];
  const faqData = analytics?.topFaqs ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        subtitle="Real-time MongoDB snapshot of your AI assistant, leads, documents, and tickets."
        action={
          <button type="button" onClick={() => loadAll(false)} className="btn-secondary !px-3.5 !py-2 !text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-3 rounded border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" /> {error}</span>
          <button type="button" onClick={() => loadAll(false)} className="btn-secondary !px-3 !py-1 !text-xs">Retry</button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total Conversations" value={String(ov?.totalConversations ?? 0)} delta={`${ov?.activeConversations ?? 0} active`} icon={<MessagesSquare className="h-5 w-5" />} tone="blue" />
        <StatCard label="Total Leads" value={String(ov?.totalLeads ?? 0)} delta={`${ov?.hotLeads ?? 0} hot · ${ov?.newLeads ?? 0} new`} icon={<Users className="h-5 w-5" />} tone="purple" />
        <StatCard label="Support Tickets" value={`${ov?.openTickets ?? 0} open`} delta={`${ov?.resolvedTickets ?? 0} resolved`} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
        <StatCard label="Knowledge Base Docs" value={String(ov?.totalDocuments ?? 0)} delta={`${ov?.documentStatus.completed ?? 0} ready`} icon={<FileText className="h-5 w-5" />} tone="cyan" />
        <StatCard label="AI Response Rate" value={`${ov?.aiResponseRate ?? 0}%`} icon={<Zap className="h-5 w-5" />} tone="amber" />
        <StatCard label="Positive Sentiment" value={`${ov?.positiveSentimentPct ?? 0}%`} icon={<Smile className="h-5 w-5" />} tone="red" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <GlowCard className="p-6 xl:col-span-2">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold">Chatbot Activity</h3>
              <p className="text-sm text-ink-muted">Conversations and leads captured over the last 7 days</p>
            </div>
            <IconBadge tone="cyan"><TrendingUp className="h-5 w-5" /></IconBadge>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradChats" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#22D3EE" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="day" stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip {...themedTooltip} />
                <Area type="monotone" dataKey="chats" name="Conversations" stroke="#3B82F6" strokeWidth={2.5} fill="url(#gradChats)" />
                <Area type="monotone" dataKey="leads" name="Leads" stroke="#22D3EE" strokeWidth={2.5} fill="url(#gradLeads)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlowCard>

        <GlowCard className="p-6">
          <h3 className="font-display text-lg font-semibold">Customer Sentiment</h3>
          <p className="text-sm text-ink-muted">Across all stored conversations</p>
          <div className="mt-4 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={sentimentData} dataKey="count" innerRadius={55} outerRadius={85} paddingAngle={4} strokeWidth={0}>
                  {sentimentData.map((s) => (
                    <Cell key={s.name} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip {...themedTooltip} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-2">
            {sentimentData.map((s) => (
              <div key={s.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-ink-muted">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} /> {s.name}
                </span>
                <span className="font-semibold">{s.value}% ({s.count})</span>
              </div>
            ))}
          </div>
        </GlowCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <GlowCard className="p-6 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold">Recent Conversations</h3>
            <Link className="flex items-center gap-1 text-xs font-semibold text-accent-cyan hover:underline" to="/app/conversations">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-3">
            {recentConvs.length === 0 ? (
              <p className="text-sm text-ink-muted">No conversations recorded yet.</p>
            ) : (
              recentConvs.map((c) => (
                <div key={c.id} className="flex items-center gap-4 rounded-xl border border-white/5 bg-night-900/50 p-3.5 transition-colors hover:border-white/15">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-night-700 font-display text-sm font-bold">
                    {c.customerName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{c.customerName} <span className="font-normal text-ink-muted">— "{c.lastMessagePreview}"</span></p>
                    <p className="text-xs text-ink-muted">{timeAgo(c.lastMessageAt)}</p>
                  </div>
                  <Badge tone={c.sentiment === 'Positive' ? 'green' : c.sentiment === 'Neutral' ? 'blue' : 'red'}>{c.sentiment}</Badge>
                </div>
              ))
            )}
          </div>
        </GlowCard>

        <GlowCard className="p-6">
          <h3 className="font-display text-lg font-semibold">Lead Activity</h3>
          <div className="mt-4 space-y-3">
            {recentLeads.length === 0 ? (
              <p className="text-sm text-ink-muted">No leads captured yet.</p>
            ) : (
              recentLeads.map((l) => {
                const tone = l.priority === 'HOT' ? 'red' : l.priority === 'WARM' ? 'amber' : 'blue';
                const label = l.priority === 'HOT' ? 'Hot' : l.priority === 'WARM' ? 'Warm' : 'Cold';
                return (
                  <div key={l.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-night-900/50 p-3">
                    <IconBadge tone={tone}>
                      <Users className="h-4 w-4" />
                    </IconBadge>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{l.name}</p>
                      <p className="truncate text-xs text-ink-muted">{l.company || 'Prospect'} · {timeAgo(l.createdAt)}</p>
                    </div>
                    <Badge tone={tone}>{label} Lead</Badge>
                  </div>
                );
              })
            )}
          </div>
          <button onClick={() => navigate('/app/leads')} className="btn-secondary mt-4 w-full">
            <Plus className="h-4 w-4" /> Manage leads
          </button>
        </GlowCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <GlowCard className="p-6">
          <h3 className="font-display text-lg font-semibold">Frequently Asked Questions</h3>
          <p className="text-sm text-ink-muted">Top questions from real customer messages</p>
          <div className="mt-6 h-56">
            {faqData.length === 0 ? (
              <p className="text-sm text-ink-muted">Not enough question data yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={faqData} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                  <XAxis allowDecimals={false} type="number" stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="q" width={150} stroke={axisStroke} fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip {...themedTooltip} cursor={{ fill: 'rgba(59,130,246,0.08)' }} />
                  <Bar dataKey="count" name="Times asked" fill="#3B82F6" radius={[0, 8, 8, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </GlowCard>

        <div className="space-y-6">
          <GlowCard className="flex items-center gap-5 p-6">
            <RobotAvatar size={56} />
            <div className="flex-1">
              <h3 className="font-display text-lg font-semibold">Sahayak is live</h3>
              <p className="text-sm text-ink-muted">
                Handling {ov?.aiResponseRate ?? 100}% of conversations autonomously · avg reply {ov?.avgResponseTimeMs ?? 0} ms.
              </p>
            </div>
            <Badge tone="green">Healthy</Badge>
          </GlowCard>

          <GlowCard className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Recent Document Uploads</h3>
              <Link className="flex items-center gap-1 text-xs font-semibold text-accent-cyan hover:underline" to="/app/documents">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="space-y-3">
              {recentDocs.length === 0 ? (
                <p className="text-sm text-ink-muted">No documents uploaded yet.</p>
              ) : (
                recentDocs.map((d) => (
                  <div key={d.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-night-900/50 p-3">
                    <IconBadge tone="cyan"><FileText className="h-4 w-4" /></IconBadge>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{d.name}</p>
                      <p className="text-xs text-ink-muted">{d.size}</p>
                    </div>
                    <Badge tone={d.status === 'COMPLETED' ? 'green' : d.status === 'FAILED' ? 'red' : 'amber'}>
                      {d.status === 'COMPLETED' ? 'Indexed' : d.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </GlowCard>
        </div>
      </div>
    </div>
  );
}
