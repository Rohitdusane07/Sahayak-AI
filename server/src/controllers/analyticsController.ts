import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import { Conversation, DocumentModel, Lead, Message, SupportTicket } from '../models/index.js';

function resolveDateRange(query: Record<string, unknown>): {
  range: string;
  start: Date;
  end: Date;
  daysCount: number;
} {
  const rawRange = String(query.range ?? '7d').toLowerCase();
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (rawRange === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return { range: 'today', start, end, daysCount: 1 };
  }
  if (rawRange === '30d') {
    return { range: '30d', start: new Date(now.getTime() - 29 * 86_400_000), end, daysCount: 30 };
  }
  if (rawRange === '90d') {
    return { range: '90d', start: new Date(now.getTime() - 89 * 86_400_000), end, daysCount: 90 };
  }
  if (rawRange === 'custom' && query.from && query.to) {
    const fromDate = new Date(String(query.from));
    const toDate = new Date(String(query.to));
    if (!Number.isNaN(fromDate.getTime()) && !Number.isNaN(toDate.getTime()) && fromDate <= toDate) {
      toDate.setHours(23, 59, 59, 999);
      const diffDays = Math.min(180, Math.max(1, Math.ceil((toDate.getTime() - fromDate.getTime()) / 86_400_000)));
      return { range: 'custom', start: fromDate, end: toDate, daysCount: diffDays };
    }
  }
  return { range: '7d', start: new Date(now.getTime() - 6 * 86_400_000), end, daysCount: 7 };
}

export async function getAnalytics(req: Request, res: Response) {
  const startupId = new mongoose.Types.ObjectId(req.auth!.startupId!);
  const { range, start, end, daysCount } = resolveDateRange(req.query as Record<string, unknown>);
  const createdFilter = { startupId, createdAt: { $gte: start, $lte: end } };

  const [
    convStatusAgg,
    leadPriorityAgg,
    leadStatusAgg,
    docStatusAgg,
    sentimentAgg,
    languageAgg,
    sourceAgg,
    avgLatencyAgg,
    topFaqAgg,
    unansweredAgg,
    dailyTrendAgg,
    leadsDailyAgg,
    monthlyTrendAgg,
    ticketStatusAgg,
  ] = await Promise.all([
    Conversation.aggregate([{ $match: createdFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Lead.aggregate([{ $match: createdFilter }, { $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Lead.aggregate([{ $match: createdFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    // Document totals reflect the live knowledge base inventory
    DocumentModel.aggregate([{ $match: { startupId } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Conversation.aggregate([{ $match: createdFilter }, { $group: { _id: '$sentiment', count: { $sum: 1 } } }]),
    Conversation.aggregate([
      { $match: createdFilter },
      { $group: { _id: '$language', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    Message.aggregate([
      { $match: { ...createdFilter, role: 'assistant', source: { $exists: true } } },
      { $group: { _id: '$source', count: { $sum: 1 } } },
    ]),
    Message.aggregate([
      { $match: { ...createdFilter, role: 'assistant', latencyMs: { $gt: 0 } } },
      { $group: { _id: null, avgMs: { $avg: '$latencyMs' }, avgConfidence: { $avg: '$confidence' } } },
    ]),
    Message.aggregate([
      { $match: { ...createdFilter, role: 'user' } },
      { $group: { _id: { $toLower: { $trim: { input: '$text' } } }, count: { $sum: 1 }, sample: { $first: '$text' } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
    Message.aggregate([
      { $match: { ...createdFilter, role: 'assistant', isUnanswered: true } },
      { $sort: { createdAt: -1 } },
      { $limit: 5 },
      { $project: { conversationId: 1, text: 1, createdAt: 1 } },
    ]),
    Conversation.aggregate([
      { $match: createdFilter },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          chats: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Lead.aggregate([
      { $match: createdFilter },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
    Conversation.aggregate([
      { $match: { startupId, createdAt: { $gte: new Date(Date.now() - 180 * 86_400_000) } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          conversations: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    SupportTicket.aggregate([{ $match: { startupId } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const toMap = (rows: Array<{ _id: string; count: number }>) => {
    const map: Record<string, number> = {};
    for (const r of rows) map[r._id] = r.count;
    return map;
  };

  const convMap = toMap(convStatusAgg);
  const totalConversations = Object.values(convMap).reduce((a, b) => a + b, 0);
  const activeConversations = convMap.ACTIVE ?? 0;
  const resolvedConversations = convMap.RESOLVED ?? 0;
  const escalatedConversations = convMap.ESCALATED ?? 0;

  const leadMap = toMap(leadPriorityAgg);
  const leadStatusMap = toMap(leadStatusAgg);
  const hotLeads = leadMap.HOT ?? 0;
  const warmLeads = leadMap.WARM ?? 0;
  const coldLeads = leadMap.COLD ?? 0;
  const totalLeads = hotLeads + warmLeads + coldLeads;
  const newLeads = leadStatusMap.NEW ?? 0;
  const wonLeads = leadStatusMap.WON ?? 0;
  const leadConversionRate = totalLeads > 0 ? Number(((wonLeads / totalLeads) * 100).toFixed(1)) : 0;

  const docMap = toMap(docStatusAgg);
  const totalDocuments = Object.values(docMap).reduce((a, b) => a + b, 0);

  const ticketMap = toMap(ticketStatusAgg);
  const openTickets = (ticketMap.OPEN ?? 0) + (ticketMap.ASSIGNED ?? 0) + (ticketMap.IN_PROGRESS ?? 0);
  const resolvedTickets = (ticketMap.RESOLVED ?? 0) + (ticketMap.CLOSED ?? 0);
  const totalTickets = openTickets + resolvedTickets;

  const sentMap = toMap(sentimentAgg);
  const sentimentDistribution = [
    { name: 'Positive', count: sentMap.Positive ?? 0, color: '#22C55E' },
    { name: 'Neutral', count: sentMap.Neutral ?? 0, color: '#3B82F6' },
    { name: 'Negative', count: (sentMap.Negative ?? 0) + (sentMap.Frustrated ?? 0) + (sentMap.Angry ?? 0), color: '#F59E0B' },
  ].map((s) => ({
    ...s,
    value: totalConversations > 0 ? Math.round((s.count / totalConversations) * 100) : 0,
  }));

  const sourceMap = toMap(sourceAgg);
  const totalAiReplies = Object.values(sourceMap).reduce((a, b) => a + b, 0);
  const aiResponseRate =
    totalConversations > 0
      ? Number((((totalConversations - escalatedConversations) / totalConversations) * 100).toFixed(1))
      : 0;
  const humanEscalationRate =
    totalConversations > 0
      ? Number(((escalatedConversations / totalConversations) * 100).toFixed(1))
      : 0;
  const positivePct =
    totalConversations > 0 ? Math.round(((sentMap.Positive ?? 0) / totalConversations) * 100) : 0;

  const dailyMap = new Map(dailyTrendAgg.map((r) => [r._id, r]));
  const leadsDailyMap = new Map(leadsDailyAgg.map((r) => [r._id, r.count]));
  const chartDays = Math.min(daysCount, 30);
  const dailyTrends = [];
  for (let i = chartDays - 1; i >= 0; i--) {
    const dt = new Date(end.getTime() - i * 86_400_000);
    const key = dt.toISOString().slice(0, 10);
    const label =
      chartDays <= 7
        ? dt.toLocaleDateString('en-US', { weekday: 'short' })
        : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const row = dailyMap.get(key);
    dailyTrends.push({
      date: key,
      day: label,
      chats: row?.chats ?? 0,
      resolved: row?.resolved ?? 0,
      leads: leadsDailyMap.get(key) ?? 0,
    });
  }

  const avgResponseTimeMs = Math.round(avgLatencyAgg[0]?.avgMs ?? 0);
  const avgConfidencePct = Math.round((avgLatencyAgg[0]?.avgConfidence ?? 0) * 100);
  const resolutionRate =
    totalConversations > 0 ? Math.round((resolvedConversations / totalConversations) * 100) : 0;

  return res.json({
    success: true,
    data: {
      range: { key: range, from: start.toISOString(), to: end.toISOString() },
      overview: {
        totalConversations,
        activeConversations,
        resolvedConversations,
        escalatedConversations,
        totalLeads,
        newLeads,
        wonLeads,
        leadConversionRate,
        hotLeads,
        warmLeads,
        coldLeads,
        totalDocuments,
        documentStatus: {
          uploaded: docMap.UPLOADED ?? 0,
          processing: docMap.PROCESSING ?? 0,
          completed: docMap.COMPLETED ?? 0,
          failed: docMap.FAILED ?? 0,
        },
        avgResponseTimeMs,
        aiResponseRate,
        humanEscalationRate,
        resolutionRate,
        positiveSentimentPct: positivePct,
        totalTickets,
        openTickets,
        resolvedTickets,
      },
      sentimentDistribution,
      sentimentRaw: sentMap,
      sourceDistribution: {
        COMPANY_KNOWLEDGE: sourceMap.COMPANY_KNOWLEDGE ?? 0,
        GENERAL_AI: sourceMap.GENERAL_AI ?? 0,
        HUMAN_SUPPORT: sourceMap.HUMAN_SUPPORT ?? 0,
        total: totalAiReplies,
      },
      languageUsage: languageAgg.map((l) => ({ lang: l._id || 'English', value: l.count })),
      topFaqs: topFaqAgg.map((f) => ({ q: String(f.sample).slice(0, 42), count: f.count })),
      unansweredCount: unansweredAgg.length,
      recentUnanswered: unansweredAgg,
      dailyTrends,
      monthlyTrends: monthlyTrendAgg.map((m) => ({
        month: m._id,
        conversations: m.conversations,
        resolved: m.resolved,
      })),
      qualityRadar:
        totalConversations === 0
          ? []
          : [
              { metric: 'Accuracy', value: avgConfidencePct },
              { metric: 'Speed', value: avgResponseTimeMs > 0 ? Math.max(40, 100 - Math.round(avgResponseTimeMs / 80)) : 100 },
              { metric: 'Sentiment', value: positivePct },
              { metric: 'Resolution', value: resolutionRate },
              { metric: 'Lead capture', value: Math.min(100, Math.round((totalLeads / totalConversations) * 100)) },
              { metric: 'AI autonomy', value: Math.round(aiResponseRate) },
            ],
    },
  });
}
