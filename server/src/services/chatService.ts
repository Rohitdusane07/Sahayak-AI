import crypto from 'node:crypto';
import type { Types } from 'mongoose';
import {
  ChatbotSettings,
  Conversation,
  Lead,
  Message,
  Startup,
  SupportTicket,
  type AnswerSource,
  type IConversation,
  type IMessage,
  type ISourceRef,
  type SentimentLabel,
} from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { generateLlmResponse } from './aiProvider.js';
import { stem, tokenize } from './embeddingService.js';
import { detectLanguage, normalizeLanguageName } from './languageService.js';
import { analyzeLeadIntent } from './leadService.js';
import { isCompanySpecificQuestion, retrieveRelevantChunks } from './ragService.js';
import { analyzeSentiment } from './sentimentService.js';

export interface ProcessChatInput {
  startupId: Types.ObjectId | string;
  conversationId?: string;
  sessionId?: string;
  customerId?: Types.ObjectId | string | null;
  customerName?: string;
  customerEmail?: string;
  message: string;
  language?: string;
  channel?: 'Website' | 'WhatsApp' | 'Slack' | 'Email' | 'API';
}

export interface ProcessChatOutput {
  conversationId: string;
  sessionId: string;
  answer: string;
  source: AnswerSource;
  sourceDocuments: Array<{
    documentId: string;
    documentName: string;
    chunkIndex: number;
    score: number;
    excerpt: string;
  }>;
  confidence: number;
  sentiment: SentimentLabel;
  sentimentScore: number;
  language: string;
  timestamp: string;
  latencyMs: number;
  handedOffToHuman: boolean;
  ticketId: string | null;
  leadId: string | null;
  leadPrompted: boolean;
  userMessage: ReturnType<typeof serializeMessage>;
  assistantMessage: ReturnType<typeof serializeMessage>;
}

const HUMAN_REQUEST_RE = /\b(talk to (a )?human|human agent|speak to (a )?(person|human|agent|manager)|real person|live agent|support agent|connect me to (support|human|agent)|escalate|customer care executive|इंसान से बात|एजेंट से बात|माणसाशी बोला|प्रतिनिधीशी बोला)\b/i;

function buildLocalizedWrapper(kind: 'escalation_human' | 'escalation_angry' | 'unavailable' | 'lead_ask' | 'lead_thanks' | 'handoff_active', lang: string, extra?: string): string {
  if (lang === 'हिन्दी') {
    switch (kind) {
      case 'escalation_human':
        return 'मैंने आपकी बातचीत हमारी मानव सहायता टीम (Human Support) को सौंप दी है। एक सहायता एजेंट शीघ्र ही आपसे जुड़ेंगे।';
      case 'escalation_angry':
        return 'असुविधा के लिए हमें खेद है। मैंने आपकी समस्या को उच्च प्राथमिकता के साथ हमारी सहायता टीम को भेज दिया है ताकि वे तुरंत आपकी मदद कर सकें।';
      case 'unavailable':
        return 'क्षमा करें, मेरे पास इस कंपनी-विशिष्ट जानकारी का विवरण अभी उपलब्ध ज्ञान आधार (Knowledge Base) में नहीं है। मैं गलत जानकारी नहीं देना चाहता — क्या मैं आपको हमारी मानव सहायता टीम से जोड़ दूँ?';
      case 'lead_ask':
        return '\n\nयदि आप चाहें तो हमारी टीम आपसे संपर्क कर सकती है — कृपया अपना नाम और ईमेल या फोन नंबर साझा करें।';
      case 'lead_thanks':
        return `धन्यवाद${extra ? ` ${extra}` : ''}! मैंने आपकी जानकारी सुरक्षित रूप से सहेज ली है और हमारी टीम जल्द ही आपसे संपर्क करेगी।`;
      case 'handoff_active':
        return 'यह बातचीत पहले ही एक मानव सहायता एजेंट को सौंपी जा चुकी है। आपका संदेश टीम को भेज दिया गया है।';
    }
  }
  if (lang === 'मराठी') {
    switch (kind) {
      case 'escalation_human':
        return 'मी तुमचा संवाद आमच्या मानव सहाय्य टीमकडे (Human Support) सुपूर्द केला आहे. एक सहाय्य प्रतिनिधी लवकरच तुमच्याशी संपर्क साधतील.';
      case 'escalation_angry':
        return 'झालेल्या गैरसोयीबद्दल आम्हाला दिलगीर आहोत. मी तुमची तक्रार उच्च प्राधान्याने आमच्या सहाय्य टीमकडे पाठवली आहे जेणेकरून ते त्वरित मदत करतील.';
      case 'unavailable':
        return 'क्षमस्व, या कंपनी-विशिष्ट प्रश्नाचे उत्तर सध्या आमच्या नॉलेज बेसमध्ये उपलब्ध नाही. चुकीची माहिती देण्याऐवजी, मी तुमचा संवाद आमच्या मानव सहाय्य टीमकडे पाठवू का?';
      case 'lead_ask':
        return '\n\nतुमच्या आवडीनुसार आमची टीम तुम्हाला मदत करू शकते — कृपया तुमचे नाव आणि ईमेल किंवा फोन नंबर शेअर करा.';
      case 'lead_thanks':
        return `धन्यवाद${extra ? ` ${extra}` : ''}! मी तुमची माहिती सुरक्षितपणे नोंदवली आहे. आमची टीम लवकरच तुमच्याशी संपर्क साधेल.`;
      case 'handoff_active':
        return 'हा संवाद आधीच आमच्या मानव सहाय्य प्रतिनिधीकडे सुपूर्द केला आहे. तुमचा संदेश टीमपर्यंत पोहोचवला आहे.';
    }
  }
  switch (kind) {
    case 'escalation_human':
      return "I've escalated this conversation to our human support team with the full chat context. A support agent will follow up with you shortly — please feel free to share any extra details here in the meantime.";
    case 'escalation_angry':
      return "I'm truly sorry for the frustrating experience. I've flagged this as a high-priority ticket for our human support team so an agent can step in and help resolve this quickly.";
    case 'unavailable':
      return "I don't have verified information about that specific company detail in our knowledge base right now, and I don't want to guess. I've offered to escalate this to our human support team so they can give you an accurate answer.";
    case 'lead_ask':
      return "\n\nIf you'd like our team to follow up with a tailored quote or demo, feel free to share your name along with your email or phone number (completely optional).";
    case 'lead_thanks':
      return `Thank you${extra ? `, ${extra}` : ''}! I've recorded your inquiry and contact details so our team can reach out shortly.`;
    case 'handoff_active':
      return 'This conversation is currently being handled by our human support team. Your message has been added to the ticket so the assigned agent sees it right away.';
  }
}

function mergeSoftWrappedLines(text: string): string[] {
  const rawLines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const blocks: string[] = [];
  for (const line of rawLines) {
    const looksLikeNewBlock =
      /^(?:[-*•]|\d+[.)]|NT-|SKU\b|Q\d|FAQ\b)/i.test(line) ||
      /^[A-Za-z][A-Za-z\s/&()-]{1,30}:\s/.test(line) ||
      (line.length <= 42 && !/[.!?]$/.test(line) && /^[A-Z]/.test(line));
    const prev = blocks[blocks.length - 1];
    const prevEndsComplete = prev ? /[.!?:]$/.test(prev) : true;
    const prevIsHeadingOrRow = prev
      ? (/^NT-|^SKU\b|\bIn stock$|\bLimited stock$|\bOut of stock$/i.test(prev) || (prev.length <= 42 && !/[.!?]$/.test(prev)))
      : false;
    if (!prev || looksLikeNewBlock || prevEndsComplete || prevIsHeadingOrRow) {
      blocks.push(line);
    } else {
      blocks[blocks.length - 1] = `${prev} ${line}`;
    }
  }
  return blocks;
}

function synthesizeLocalRagAnswer(query: string, chunks: Array<{ content: string; documentName: string }>, lang: string): string {
  const queryLower = query.toLowerCase();
  const queryStems = Array.from(new Set(tokenize(query).map(stem)));
  const isAboutQuery = /\b(about|overview|who are you|what is your company|tell me about)\b/i.test(queryLower);
  const isContactQuery = /\b(contact|reach|email|phone|number|call|support)\b/i.test(queryLower);
  const isPricingQuery = /\b(price|pricing|cost|plan|plans|fee|how much|inr|usd)\b/i.test(queryLower);

  const prioritizedChunks = [...chunks].sort((a, b) => {
    let aBonus = 0;
    let bBonus = 0;
    if (isAboutQuery) {
      if (/profile|about|overview/i.test(a.documentName) || /about the company/i.test(a.content)) aBonus += 2;
      if (/profile|about|overview/i.test(b.documentName) || /about the company/i.test(b.content)) bBonus += 2;
    }
    if (isContactQuery) {
      if (/@|\+\d{2}|business hours|support email|support phone/i.test(a.content)) aBonus += 2;
      if (/@|\+\d{2}|business hours|support email|support phone/i.test(b.content)) bBonus += 2;
    }
    if (isPricingQuery) {
      if (/pricing|price sheet|sku/i.test(a.documentName) || /NT-[A-Z]{2}-\d+/i.test(a.content)) aBonus += 2;
      if (/pricing|price sheet|sku/i.test(b.documentName) || /NT-[A-Z]{2}-\d+/i.test(b.content)) bBonus += 2;
    }
    return bBonus - aBonus;
  });

  const seen = new Set<string>();
  const units: string[] = [];

  for (const chunk of prioritizedChunks.slice(0, 4)) {
    const blocks = mergeSoftWrappedLines(chunk.content);
    for (const block of blocks) {
      const parts = block.length > 260 ? block.split(/(?<=[.!?])\s+/) : [block];
      for (const p of parts) {
        const clean = p.trim();
        if (clean.length < 14 || seen.has(clean)) continue;
        seen.add(clean);
        units.push(clean);
      }
    }
  }

  // Score each unit by stemmed query keyword hits + intent-aware cues + heading context
  const scored = units.map((u, idx) => {
    const uLower = u.toLowerCase();
    const uStems = new Set(tokenize(u).map(stem));
    let hits = 0;
    for (const qs of queryStems) {
      if (uStems.has(qs)) hits += 1;
    }

    const prev = idx > 0 ? units[idx - 1] : '';
    const prevLower = prev.toLowerCase();
    const prevIsHeading = prev.length <= 48 && !/[.!?]$/.test(prev);
    let contextBonus = 0;
    if (prevIsHeading) {
      const prevStems = new Set(tokenize(prev).map(stem));
      for (const qs of queryStems) {
        if (prevStems.has(qs)) contextBonus += 1.2;
      }
      if (isAboutQuery && /\b(about|overview|profile)\b/.test(prevLower)) {
        contextBonus += 3.0;
      }
      if (isContactQuery && /\b(business details|contact|support)\b/.test(prevLower)) {
        contextBonus += 1.8;
      }
    }

    let intentBonus = 0;
    if (isAboutQuery && /\bis (a|an)\b/.test(uLower) && u.length >= 50) {
      intentBonus += 1.8;
    }
    if (isAboutQuery && /\b(source of truth|valid from|discount|student discount)\b/.test(uLower)) {
      intentBonus -= 1.2;
    }
    if (isContactQuery && (/@|\+\d{2}|business hours|support email|support phone|email:|phone:/i.test(u))) {
      intentBonus += 2.6;
    }
    if (isPricingQuery && (/\b(inr|usd|\$\d|₹\d|sku|in stock|limited stock)\b/i.test(u) || /\d{3,}/.test(u))) {
      intentBonus += 1.4;
    }
    if (isPricingQuery && /\b(no discount|do not infer|expired)\b/i.test(uLower)) {
      intentBonus -= 0.8;
    }

    // Slight preference for informative sentences over bare headings
    const infoBonus = u.length >= 45 ? 0.35 : 0;
    return { idx, u, hits: hits + contextBonus + intentBonus + infoBonus, rawHits: hits };
  });

  const ranked = [...scored].sort((a, b) => b.hits - a.hits || a.idx - b.idx);
  const topWithHits = ranked.filter((x) => x.hits >= 1);
  const chosenIndices = new Set<number>();

  for (const item of (topWithHits.length > 0 ? topWithHits.slice(0, 4) : ranked.slice(0, 3))) {
    chosenIndices.add(item.idx);
    // If we picked a short heading or question line, include its immediately following answer line!
    if ((item.u.endsWith('?') || (item.u.length <= 48 && !/[.!?]$/.test(item.u))) && item.idx + 1 < units.length) {
      chosenIndices.add(item.idx + 1);
    }
  }

  const ordered = Array.from(chosenIndices)
    .sort((a, b) => a - b)
    .map((i) => units[i]);

  let body = ordered.join('\n').trim();
  if (body.length > 680) {
    body = body.slice(0, 680);
    const lastBreak = Math.max(body.lastIndexOf('\n'), body.lastIndexOf('. '));
    if (lastBreak > 200) body = body.slice(0, lastBreak + 1).trim();
  }
  if (!body) body = chunks[0].content.slice(0, 420);

  const sourceList = Array.from(new Set(chunks.slice(0, 2).map((c) => c.documentName))).join(', ');

  if (lang === 'हिन्दी') {
    return `हमारी कंपनी के दस्तावेज़ (${sourceList}) के अनुसार:\n\n${body}`;
  }
  if (lang === 'मराठी') {
    return `आमच्या कंपनीच्या कागदपत्रांनुसार (${sourceList}):\n\n${body}`;
  }
  return `Based on our company documentation (${sourceList}):\n\n${body}`;
}

function buildLocalGeneralFallback(query: string, lang: string): string {
  const lower = query.toLowerCase();
  if (/rag|retrieval/.test(lower)) {
    const text = 'RAG (Retrieval-Augmented Generation) combines semantic search over your own documents with a language model. First it retrieves the most relevant document chunks, then feeds them as grounded context so answers stay accurate and cite real sources.';
    return lang === 'हिन्दी'
      ? `RAG (Retrieval-Augmented Generation) एक ऐसी तकनीक है जो पहले आपके दस्तावेज़ों में से सही जानकारी खोजती है और फिर उसी के आधार पर सटीक उत्तर तैयार करती है।`
      : lang === 'मराठी'
        ? `RAG (Retrieval-Augmented Generation) ही अशी पद्धत आहे जी आधी तुमच्या कागदपत्रांमधून संबंधित माहिती शोधते आणि त्यावर आधारित अचूक उत्तर देते.`
        : text;
  }
  if (/\b(hello|hi|hey|namaste|नमस्ते|नमस्कार)\b/.test(lower)) {
    return lang === 'हिन्दी'
      ? 'नमस्ते! मैं Sahayak AI हूँ। आप हमारे उत्पादों, मूल्य निर्धारण, या किसी भी सामान्य प्रश्न के बारे में पूछ सकते हैं।'
      : lang === 'मराठी'
        ? 'नमस्कार! मी Sahayak AI आहे. तुम्ही आमच्या उत्पादने, किंमती किंवा कोणत्याही सामान्य प्रश्नांबद्दल विचारू शकता.'
        : "Hello! I'm happy to help. Ask me about our company documents, products, or any general question.";
  }
  if (lang === 'हिन्दी') {
    return `यह मेरी सामान्य जानकारी पर आधारित उत्तर है (यह कंपनी के किसी विशेष दस्तावेज़ में नहीं मिला)। "${query}" के बारे में विस्तृत AI-जनित उत्तर के लिए कृपया सर्वर के .env में GEMINI_API_KEY कॉन्फ़िगर करें।`;
  }
  if (lang === 'मराठी') {
    return `हे माझ्या सामान्य ज्ञानावर आधारित उत्तर आहे (हे कंपनीच्या दस्तऐवजात आढळले नाही). "${query}" बद्दल सविस्तर AI उत्तरासाठी कृपया सर्व्हरच्या .env मध्ये GEMINI_API_KEY कॉन्फिगर करा.`;
  }
  return `I didn't find specific company documentation for "${query}", so here is a general note: Sahayak AI is currently running without an external LLM API key configured (set GEMINI_API_KEY or OPENAI_API_KEY in server/.env for full generative answers). Meanwhile, upload relevant company documents to get exact RAG-grounded answers.`;
}

export function serializeMessage(msg: IMessage) {
  return {
    id: msg._id.toString(),
    conversationId: msg.conversationId.toString(),
    role: msg.role,
    senderName: msg.senderName ?? '',
    text: msg.text,
    source: msg.source ?? undefined,
    sourceDocuments: (msg.sourceDocuments ?? []).map((s) => ({
      documentId: s.documentId.toString(),
      documentName: s.documentName,
      chunkIndex: s.chunkIndex,
      score: s.score,
      excerpt: s.excerpt,
    })),
    confidence: msg.confidence ?? undefined,
    sentiment: msg.sentiment ?? undefined,
    sentimentScore: msg.sentimentScore ?? undefined,
    language: msg.language ?? 'English',
    intent: msg.intent ?? '',
    latencyMs: msg.latencyMs ?? 0,
    createdAt: msg.createdAt,
  };
}

export function serializeConversation(conv: IConversation) {
  return {
    id: conv._id.toString(),
    startupId: conv.startupId.toString(),
    sessionId: conv.sessionId,
    customerName: conv.customerName,
    customerEmail: conv.customerEmail ?? '',
    title: conv.title,
    channel: conv.channel,
    language: conv.language,
    status: conv.status,
    sentiment: conv.sentiment,
    lastSource: conv.lastSource ?? undefined,
    messageCount: conv.messageCount,
    lastMessagePreview: conv.lastMessagePreview,
    handedOffToHuman: conv.handedOffToHuman,
    assignedAgentId: conv.assignedAgentId ? conv.assignedAgentId.toString() : null,
    escalationReason: conv.escalationReason ?? '',
    leadId: conv.leadId ? conv.leadId.toString() : null,
    lastMessageAt: conv.lastMessageAt,
    resolvedAt: conv.resolvedAt ?? null,
    createdAt: conv.createdAt,
  };
}

export async function processChatMessage(input: ProcessChatInput): Promise<ProcessChatOutput> {
  const startedAt = Date.now();
  const startup = await Startup.findById(input.startupId).lean();
  if (!startup) {
    throw new AppError('Startup workspace not found.', 404, 'STARTUP_NOT_FOUND');
  }

  let settings = await ChatbotSettings.findOne({ startupId: startup._id }).lean();
  if (!settings) {
    const created = await ChatbotSettings.create({ startupId: startup._id });
    settings = created.toObject();
  }

  const trimmed = input.message.trim();
  if (!trimmed) {
    throw new AppError('Message cannot be empty.', 400, 'EMPTY_MESSAGE');
  }

  // Locate or create conversation (strictly scoped to startupId)
  let conversation = input.conversationId
    ? await Conversation.findOne({ _id: input.conversationId, startupId: startup._id })
    : null;

  const sessionId = input.sessionId || conversation?.sessionId || crypto.randomUUID();

  const preferredLang = input.language ? normalizeLanguageName(input.language) : conversation?.language || settings.defaultLanguage || 'English';
  const detectedLang = settings.autoTranslate ? detectLanguage(trimmed, preferredLang) : preferredLang;

  if (!conversation) {
    conversation = await Conversation.create({
      startupId: startup._id,
      customerId: input.customerId ?? null,
      sessionId,
      customerName: input.customerName?.trim() || 'Website Visitor',
      customerEmail: input.customerEmail?.trim().toLowerCase() || '',
      title: trimmed.slice(0, 64),
      channel: input.channel ?? 'Website',
      language: detectedLang,
      status: 'ACTIVE',
      sentiment: 'Neutral',
      messageCount: 0,
      lastMessagePreview: trimmed.slice(0, 120),
      lastMessageAt: new Date(),
    });
  } else {
    conversation.language = detectedLang;
  }

  // Sentiment & Lead intent analysis on customer message
  const sentiment = analyzeSentiment(trimmed);
  const leadCheck = analyzeLeadIntent(trimmed, conversation.awaitingLeadContact, Boolean(conversation.leadId));
  const explicitHumanRequest = HUMAN_REQUEST_RE.test(trimmed);

  // Store user message
  const userMessage = await Message.create({
    conversationId: conversation._id,
    startupId: startup._id,
    role: 'user',
    senderName: conversation.customerName,
    text: trimmed,
    sentiment: sentiment.label,
    sentimentScore: sentiment.score,
    language: detectedLang,
    intent: explicitHumanRequest ? 'HUMAN_ESCALATION' : leadCheck.hasPurchaseIntent ? 'PURCHASE_INTENT' : 'GENERAL_QUERY',
  });

  // Retrieve recent conversation history for context preservation across language switches
  const recentHistory = await Message.find({ conversationId: conversation._id, startupId: startup._id })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
  recentHistory.reverse();

  // Handle lead capture ONLY after permission or when customer voluntarily provides email/phone
  let leadId: string | null = conversation.leadId ? conversation.leadId.toString() : null;
  let leadPrompted = false;
  if (settings.autoLeadCapture && leadCheck.hasContactInfo && !conversation.leadId) {
    const newLead = await Lead.create({
      startupId: startup._id,
      conversationId: conversation._id,
      name: leadCheck.name || conversation.customerName || 'Website Visitor',
      email: leadCheck.email,
      phone: leadCheck.phone,
      company: leadCheck.company,
      inquiry: recentHistory
        .filter((m) => m.role === 'user')
        .map((m) => m.text)
        .slice(-3)
        .join(' | ')
        .slice(0, 800),
      interestedProduct: leadCheck.interestedProduct,
      priority: leadCheck.priority,
      status: 'NEW',
      sentiment: sentiment.label,
      source: 'CHATBOT',
      consentGiven: true,
      activity: [{ action: 'Lead captured via AI chatbot', note: `Language: ${detectedLang}`, at: new Date() }],
    });
    leadId = newLead._id.toString();
    conversation.leadId = newLead._id;
    conversation.awaitingLeadContact = false;
    if (leadCheck.name) conversation.customerName = leadCheck.name;
    if (leadCheck.email) conversation.customerEmail = leadCheck.email;
  }

  let answerText = '';
  let source: AnswerSource = 'GENERAL_AI';
  let sourceDocuments: ISourceRef[] = [];
  let confidence = 0.5;
  let isUnanswered = false;
  let ticketId: string | null = null;

  const ensureTicket = async (reason: string, priority: 'URGENT' | 'HIGH' | 'NORMAL') => {
    const existing = await SupportTicket.findOne({
      startupId: startup._id,
      conversationId: conversation!._id,
      status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] },
    });
    if (existing) {
      if (priority === 'URGENT' && existing.priority !== 'URGENT') {
        existing.priority = 'URGENT';
        await existing.save();
      }
      return existing._id.toString();
    }
    const created = await SupportTicket.create({
      startupId: startup._id,
      conversationId: conversation!._id,
      customerName: conversation!.customerName,
      customerEmail: conversation!.customerEmail ?? '',
      subject: trimmed.slice(0, 120),
      reason,
      priority,
      status: 'OPEN',
    });
    return created._id.toString();
  };

  // CASE 0: Already handed off to a human agent
  if (conversation.handedOffToHuman && conversation.status === 'ESCALATED') {
    answerText = buildLocalizedWrapper('handoff_active', detectedLang);
    source = 'HUMAN_SUPPORT';
    confidence = 1;
    ticketId = await ensureTicket(conversation.escalationReason || 'Active human handoff', 'HIGH');
  }
  // CASE 1: Customer voluntarily completed lead contact share
  else if (leadCheck.hasContactInfo && leadId && !conversation.lastSource?.includes('HUMAN') && !explicitHumanRequest) {
    answerText = buildLocalizedWrapper('lead_thanks', detectedLang, leadCheck.name || undefined);
    source = 'COMPANY_KNOWLEDGE';
    confidence = 1;
  }
  // CASE 2: Explicit human escalation OR highly frustrated/angry customer
  else if (explicitHumanRequest || (settings.smartEscalation && sentiment.needsEscalation)) {
    const isAngry = sentiment.label === 'Angry' || sentiment.label === 'Frustrated';
    const reason = explicitHumanRequest
      ? 'Customer explicitly requested human assistance'
      : `Negative customer sentiment detected (${sentiment.label})`;
    answerText = buildLocalizedWrapper(isAngry ? 'escalation_angry' : 'escalation_human', detectedLang);
    source = 'HUMAN_SUPPORT';
    confidence = 1;
    conversation.status = 'ESCALATED';
    conversation.handedOffToHuman = true;
    conversation.escalationReason = reason;
    ticketId = await ensureTicket(reason, isAngry ? 'URGENT' : 'HIGH');
  } else {
    // STEP 3–5: RAG-FIRST semantic search against startup's knowledge base
    const retrieval = await retrieveRelevantChunks({
      startupId: startup._id,
      query: trimmed,
      threshold: settings.similarityThreshold,
    });

    const historyForLlm = recentHistory.slice(-8).map((m) => ({
      role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: m.text,
    }));

    const companyContextBlock = retrieval.chunks
      .map((c, idx) => `[Source ${idx + 1}: ${c.documentName} | score ${c.score}]\n${c.content}`)
      .join('\n\n');

    if (retrieval.hasRelevantContext) {
      // STEP 6: Relevant company documents found → RAG grounded response
      source = 'COMPANY_KNOWLEDGE';
      confidence = Math.min(1, Number(retrieval.topScore.toFixed(2)));
      sourceDocuments = retrieval.chunks.slice(0, 4).map((c) => ({
        documentId: c.documentId,
        documentName: c.documentName,
        chunkIndex: c.chunkIndex,
        score: c.score,
        excerpt: c.content.slice(0, 220),
      }));

      const llmAnswer = await generateLlmResponse({
        systemPrompt: [
          `You are ${settings.assistantName}, an AI business assistant for "${startup.name}".`,
          `Respond in ${detectedLang}. Preserve conversation context even if the customer switched languages.`,
          'Answer STRICTLY from the provided Company Knowledge Base context below.',
          'Do NOT invent pricing, refund policies, dates, features, or commitments not supported by the context.',
          'Cite source document filenames naturally when helpful.',
          '--- COMPANY KNOWLEDGE CONTEXT ---',
          companyContextBlock,
        ].join('\n\n'),
        messages: historyForLlm,
        temperature: 0.2,
      });

      answerText = llmAnswer || synthesizeLocalRagAnswer(trimmed, retrieval.chunks, detectedLang);
    } else if (isCompanySpecificQuestion(trimmed)) {
      // STEP 8: Company-specific question with NO verified context → DO NOT invent! Offer human escalation.
      source = 'HUMAN_SUPPORT';
      confidence = Math.max(0, Number(retrieval.topScore.toFixed(2)));
      isUnanswered = true;
      answerText = buildLocalizedWrapper('unavailable', detectedLang);
      if (settings.smartEscalation) {
        conversation.status = 'ESCALATED';
        conversation.escalationReason = 'Company-specific information unavailable in knowledge base';
        ticketId = await ensureTicket(conversation.escalationReason, 'NORMAL');
      }
    } else if (settings.useAiFallback) {
      // STEP 7: General AI knowledge fallback (clearly labeled GENERAL_AI)
      source = 'GENERAL_AI';
      confidence = 0.65;
      isUnanswered = retrieval.totalStartupChunks > 0 && isCompanySpecificQuestion(trimmed);

      const llmFallback = await generateLlmResponse({
        systemPrompt: [
          `You are ${settings.assistantName}, a helpful AI assistant.`,
          `Respond in ${detectedLang}. Preserve conversation context even if the customer switched languages.`,
          'No relevant company documents were found for this question, so answer using general AI knowledge.',
          `CRITICAL: Never invent specific pricing, refund policies, SLAs, internal rules, or business commitments for "${startup.name}". If the question actually needs company-specific details, say that information is unavailable and offer human support.`,
        ].join('\n\n'),
        messages: historyForLlm,
        temperature: 0.5,
      });

      answerText = llmFallback || buildLocalGeneralFallback(trimmed, detectedLang);
    } else {
      source = 'HUMAN_SUPPORT';
      confidence = 0;
      isUnanswered = true;
      answerText = buildLocalizedWrapper('unavailable', detectedLang);
      ticketId = await ensureTicket('AI fallback disabled and no knowledge match found', 'NORMAL');
    }

    // Politely ASK (never collect without asking) for contact details if customer shows purchase intent
    if (settings.autoLeadCapture && leadCheck.shouldAskForContact && source !== 'HUMAN_SUPPORT') {
      answerText += buildLocalizedWrapper('lead_ask', detectedLang);
      conversation.awaitingLeadContact = true;
      leadPrompted = true;
    }
  }

  const latencyMs = Date.now() - startedAt;

  const assistantMessage = await Message.create({
    conversationId: conversation._id,
    startupId: startup._id,
    role: 'assistant',
    senderName: settings.assistantName,
    text: answerText,
    source,
    sourceDocuments,
    confidence,
    sentiment: 'Neutral',
    language: detectedLang,
    isUnanswered,
    latencyMs,
  });

  // Update conversation metadata
  conversation.messageCount += 2;
  conversation.lastSource = source;
  conversation.lastMessagePreview = trimmed.slice(0, 140);
  conversation.lastMessageAt = new Date();
  // Elevate conversation sentiment if customer is negative/frustrated/angry
  if (sentiment.label === 'Angry' || sentiment.label === 'Frustrated') {
    conversation.sentiment = sentiment.label;
  } else if (conversation.sentiment === 'Neutral' || sentiment.label === 'Positive') {
    conversation.sentiment = sentiment.label;
  }
  await conversation.save();

  return {
    conversationId: conversation._id.toString(),
    sessionId,
    answer: answerText,
    source,
    sourceDocuments: sourceDocuments.map((s) => ({
      documentId: s.documentId.toString(),
      documentName: s.documentName,
      chunkIndex: s.chunkIndex,
      score: s.score,
      excerpt: s.excerpt,
    })),
    confidence,
    sentiment: sentiment.label,
    sentimentScore: sentiment.score,
    language: detectedLang,
    timestamp: assistantMessage.createdAt.toISOString(),
    latencyMs,
    handedOffToHuman: conversation.handedOffToHuman,
    ticketId,
    leadId,
    leadPrompted,
    userMessage: serializeMessage(userMessage),
    assistantMessage: serializeMessage(assistantMessage),
  };
}
