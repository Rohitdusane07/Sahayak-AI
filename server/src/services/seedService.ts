import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { ensureUploadDir } from '../middleware/upload.js';
import {
  ChatbotSettings,
  Conversation,
  DocumentModel,
  Lead,
  Message,
  Startup,
  SupportTicket,
  User,
} from '../models/index.js';
import { logger } from '../utils/logger.js';
import { indexTextIntoChunks } from './documentService.js';

export const DEMO_STARTUP_SLUG = 'sahayak-demo';

const SEED_DOCS = [
  {
    name: 'Product-Pricing-2026.txt',
    content: `Sahayak AI Pricing Plans (2026):

Starter Plan: $19/month. Includes 250 AI conversations per month, up to 20 knowledge base documents, email support, and website chat widget embedding.

Growth Plan: $49/month. Includes 1,000 AI conversations per month, unlimited documents in your knowledge base, automated lead capture, multilingual support (English, Hindi, Marathi, Spanish, French, Arabic, German), and sentiment detection.

Pro Plan: $99/month. Includes 5,000 AI conversations per month, unlimited documents, Slack and WhatsApp integrations, priority human escalation routing, and advanced analytics reports.

Enterprise Plan: Custom pricing starting at $299/month for 50+ seats, dedicated vector index isolation, SSO, custom SLA, and onboarding assistance.

Billing: Customers on any plan can upgrade or downgrade mid-cycle. Prorated charges are applied automatically. Annual billing offers a 20% discount.`,
  },
  {
    name: 'Support-And-Refund-Policy.txt',
    content: `Support Hours & Refund Policy:

Human Support Hours: Our human support team is available Monday to Friday, 9:00 AM to 6:00 PM IST. The Sahayak AI assistant is available 24/7.

Refund Policy: We offer a 14-day money-back guarantee on all paid plans. If you are not satisfied within 14 days of purchase, contact our team with your invoice number and we will process a full refund — no questions asked.

Cancellation: You can cancel your subscription anytime from Settings. Access remains active until the end of the current billing period.`,
  },
  {
    name: 'Security-And-Integrations.txt',
    content: `Security, Privacy & Integrations Guide:

Data Security: All uploaded company documents are encrypted at rest and in transit (TLS 1.3). Your documents are NEVER used to train shared AI models. Every startup workspace has strict multi-tenant data isolation and GDPR-compliant deletion.

Website Integration: Embed Sahayak AI on any website with a single script tag in under 10 minutes.

Messaging Integrations: Connect natively to Slack, WhatsApp Business API, and Email webhooks from the dashboard settings.`,
  },
];

export async function seedDemoDataIfEmpty(): Promise<void> {
  const existingStartup = await Startup.findOne({ slug: DEMO_STARTUP_SLUG });
  if (existingStartup) {
    logger.info('Demo startup already exists — skipping seed.');
    return;
  }

  logger.info('Seeding initial demo startup, accounts, knowledge base, conversations, leads, and tickets...');

  const adminHash = await bcrypt.hash(env.demoAdminPassword, 10);
  const agentHash = await bcrypt.hash(env.demoAgentPassword, 10);

  const admin = await User.create({
    name: 'Aarav Sharma',
    email: env.demoAdminEmail.toLowerCase(),
    passwordHash: adminHash,
    role: 'STARTUP_ADMIN',
    phone: '+91 98200 12345',
    avatarInitials: 'AS',
  });

  const startup = await Startup.create({
    name: 'Sahayak AI Demo',
    slug: DEMO_STARTUP_SLUG,
    description: 'Intelligent RAG-first business assistant for startups and small businesses.',
    websiteUrl: 'https://sahayak.ai',
    contactEmail: env.demoAdminEmail.toLowerCase(),
    contactPhone: '+91 98200 12345',
    industry: 'SaaS / AI Support',
    businessInfo: '24/7 RAG-powered customer support, lead capture, and human escalation platform.',
    plan: 'Pro',
    monthlyConversationLimit: 1000,
    ownerId: admin._id,
    isPublicChatEnabled: true,
  });

  admin.startupId = startup._id;
  await admin.save();

  const agent = await User.create({
    name: 'Meera Nair',
    email: env.demoAgentEmail.toLowerCase(),
    passwordHash: agentHash,
    role: 'SUPPORT_AGENT',
    startupId: startup._id,
    phone: '+91 98200 54321',
    avatarInitials: 'MN',
  });

  await ChatbotSettings.create({
    startupId: startup._id,
    assistantName: 'Sahayak',
    welcomeMessage:
      "Hello! I'm Sahayak AI, your smart business assistant. Ask me anything about our products, services, or company information. How can I help you today?",
    defaultLanguage: 'English',
    supportedLanguages: ['English', 'हिन्दी', 'मराठी', 'Español', 'Français', 'العربية', 'Deutsch'],
  });

  // Upload & index real sample documents into MongoDB DocumentChunks with real embeddings
  const dir = ensureUploadDir(startup._id.toString());
  for (const d of SEED_DOCS) {
    const filePath = path.join(dir, d.name);
    fs.writeFileSync(filePath, d.content, 'utf8');
    const doc = await DocumentModel.create({
      startupId: startup._id,
      uploadedBy: admin._id,
      filename: d.name,
      originalName: d.name,
      mimeType: 'text/plain',
      extension: 'TXT',
      sizeBytes: Buffer.byteLength(d.content, 'utf8'),
      storagePath: filePath,
      status: 'PROCESSING',
      pageCount: 1,
    });
    const indexed = await indexTextIntoChunks({
      startupId: startup._id,
      documentId: doc._id,
      documentName: doc.originalName,
      rawText: d.content,
    });
    doc.status = 'COMPLETED';
    doc.chunkCount = indexed.chunkCount;
    doc.excerpt = indexed.excerpt;
    doc.embeddingModel = indexed.embeddingModel;
    doc.processedAt = new Date();
    await doc.save();
  }

  // Seed realistic conversations across recent days
  const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);
  const convSeeds = [
    { name: 'Priya Menon', email: 'priya@acme.io', title: 'Growth plan pricing question', channel: 'Website' as const, lang: 'English', status: 'RESOLVED' as const, sentiment: 'Positive' as const, source: 'COMPANY_KNOWLEDGE' as const, days: 0, q: 'What are your pricing plans?', a: 'Our Growth plan is $49/month with 1,000 AI conversations, unlimited documents, and lead capture. Starter starts at $19/month.' },
    { name: 'Daniel Cruz', email: 'd.cruz@hartleygoods.com', title: 'Slack integration setup', channel: 'WhatsApp' as const, lang: 'Español', status: 'RESOLVED' as const, sentiment: 'Neutral' as const, source: 'COMPANY_KNOWLEDGE' as const, days: 1, q: 'Do you integrate with Slack?', a: 'Yes, Sahayak AI connects natively to Slack, WhatsApp Business API, and Email webhooks from settings.' },
    { name: 'Fatima Zahra', email: 'fatima@atlas.fr', title: 'Refund request — invoice #2041', channel: 'Website' as const, lang: 'Français', status: 'ESCALATED' as const, sentiment: 'Frustrated' as const, source: 'HUMAN_SUPPORT' as const, days: 1, q: 'I was charged twice on invoice #2041 and need a refund urgently!', a: "I'm truly sorry for the frustrating experience. I've escalated this as an urgent ticket to our human support team." },
    { name: 'Rohan Deshmukh', email: 'rohan@punetech.in', title: 'मराठी किंमत चौकशी', channel: 'Website' as const, lang: 'मराठी', status: 'ACTIVE' as const, sentiment: 'Positive' as const, source: 'COMPANY_KNOWLEDGE' as const, days: 2, q: 'तुमची किंमत काय आहे?', a: 'आमच्या कंपनीच्या कागदपत्रांनुसार Growth Plan $49/महिना आणि Starter Plan $19/महिना आहे.' },
    { name: 'Ananya Verma', email: 'ananya@zenlabs.in', title: 'डेटा सुरक्षा जानकारी', channel: 'Website' as const, lang: 'हिन्दी', status: 'RESOLVED' as const, sentiment: 'Positive' as const, source: 'COMPANY_KNOWLEDGE' as const, days: 3, q: 'क्या मेरा डेटा सुरक्षित है?', a: 'जी हाँ, सभी दस्तावेज़ एन्क्रिप्टेड हैं और साझा AI मॉडल को प्रशिक्षित करने के लिए उपयोग नहीं किए जाते।' },
    { name: 'Ken Watanabe', email: 'ken@sakura.jp', title: 'What is RAG?', channel: 'Slack' as const, lang: 'English', status: 'RESOLVED' as const, sentiment: 'Neutral' as const, source: 'GENERAL_AI' as const, days: 4, q: 'What is RAG?', a: 'RAG (Retrieval-Augmented Generation) searches your uploaded documents first and feeds relevant excerpts to the AI model for grounded answers.' },
  ];

  const seededConvs = [];
  for (const c of convSeeds) {
    const conv = await Conversation.create({
      startupId: startup._id,
      sessionId: `seed-${c.email}`,
      customerName: c.name,
      customerEmail: c.email,
      title: c.title,
      channel: c.channel,
      language: c.lang,
      status: c.status,
      sentiment: c.sentiment,
      lastSource: c.source,
      messageCount: 2,
      lastMessagePreview: c.q,
      handedOffToHuman: c.status === 'ESCALATED',
      assignedAgentId: c.status === 'ESCALATED' ? agent._id : null,
      escalationReason: c.status === 'ESCALATED' ? 'Billing dispute — duplicate charge' : '',
      lastMessageAt: daysAgo(c.days),
      resolvedAt: c.status === 'RESOLVED' ? daysAgo(c.days) : null,
      createdAt: daysAgo(c.days),
    });
    await Message.create({
      conversationId: conv._id,
      startupId: startup._id,
      role: 'user',
      senderName: c.name,
      text: c.q,
      sentiment: c.sentiment,
      language: c.lang,
      createdAt: daysAgo(c.days),
    });
    await Message.create({
      conversationId: conv._id,
      startupId: startup._id,
      role: 'assistant',
      senderName: 'Sahayak',
      text: c.a,
      source: c.source,
      confidence: c.source === 'COMPANY_KNOWLEDGE' ? 0.89 : c.source === 'GENERAL_AI' ? 0.65 : 1,
      language: c.lang,
      latencyMs: 320 + c.days * 55,
      createdAt: new Date(daysAgo(c.days).getTime() + 1000),
    });
    seededConvs.push(conv);
  }

  // Seed leads
  await Lead.insertMany([
    {
      startupId: startup._id,
      conversationId: seededConvs[0]._id,
      name: 'Oliver Bennett',
      email: 'oliver@nimbuslabs.io',
      phone: '+1 415 555 0132',
      company: 'Nimbus Labs',
      inquiry: 'Needs enterprise pricing for 50 seats and Slack integration rollout next quarter.',
      interestedProduct: 'Enterprise Plan',
      priority: 'HOT',
      status: 'NEW',
      sentiment: 'Positive',
      source: 'CHATBOT',
      consentGiven: true,
      activity: [{ action: 'Lead captured via AI chatbot', at: daysAgo(0) }],
    },
    {
      startupId: startup._id,
      conversationId: seededConvs[1]._id,
      name: 'Sofia Ricci',
      email: 'sofia.r@alpineretail.com',
      phone: '+39 320 555 0184',
      company: 'Alpine Retail',
      inquiry: 'Asked about multilingual support for Italian and German storefronts.',
      interestedProduct: 'Growth Plan',
      priority: 'WARM',
      status: 'CONTACTED',
      sentiment: 'Neutral',
      source: 'CHATBOT',
      consentGiven: true,
      activity: [{ action: 'Contacted via email', at: daysAgo(1) }],
    },
    {
      startupId: startup._id,
      conversationId: seededConvs[3]._id,
      name: 'Rahul Verma',
      email: 'rahul.verma@zenitech.in',
      phone: '+91 98 5555 3041',
      company: 'Zenith Tech',
      inquiry: 'Wants to replace their static FAQ page with Sahayak before product launch.',
      interestedProduct: 'Pro Plan',
      priority: 'HOT',
      status: 'QUALIFIED',
      sentiment: 'Positive',
      source: 'CHATBOT',
      consentGiven: true,
      activity: [{ action: 'Qualified by sales team', at: daysAgo(2) }],
    },
    {
      startupId: startup._id,
      name: 'Emma Laurent',
      email: 'emma@bellecosmetics.fr',
      phone: '+33 6 55 55 92 14',
      company: 'Belle Cosmetics',
      inquiry: 'General question about monthly plans, no timeline mentioned yet.',
      interestedProduct: 'Starter Plan',
      priority: 'COLD',
      status: 'NEW',
      sentiment: 'Neutral',
      source: 'MANUAL',
      consentGiven: true,
      activity: [{ action: 'Lead added manually', by: admin._id, at: daysAgo(4) }],
    },
  ]);

  // Seed support tickets
  await SupportTicket.insertMany([
    {
      startupId: startup._id,
      conversationId: seededConvs[2]._id,
      customerName: 'Fatima Zahra',
      customerEmail: 'fatima@atlas.fr',
      subject: 'Refund for duplicate charge on invoice #2041',
      reason: 'Billing dispute — negative sentiment detected',
      priority: 'URGENT',
      status: 'OPEN',
      createdAt: daysAgo(1),
    },
    {
      startupId: startup._id,
      customerName: 'Rahul Verma',
      customerEmail: 'rahul.verma@zenitech.in',
      subject: 'Custom contract review for 100-seat deal',
      reason: 'Legal terms requested',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      assignedAgentId: agent._id,
      assignedAgentName: agent.name,
      createdAt: daysAgo(2),
    },
    {
      startupId: startup._id,
      customerName: 'Yuki Tanaka',
      customerEmail: 'yuki@sakura-retail.jp',
      subject: 'Bulk import of legacy FAQ documents',
      reason: 'Onboarding assistance',
      priority: 'NORMAL',
      status: 'RESOLVED',
      assignedAgentId: agent._id,
      assignedAgentName: agent.name,
      resolutionNote: 'Imported 24 FAQ documents successfully.',
      resolvedAt: daysAgo(3),
      createdAt: daysAgo(4),
    },
  ]);

  logger.info(`Demo seed complete! Login: ${env.demoAdminEmail} / ${env.demoAdminPassword} (slug: ${DEMO_STARTUP_SLUG})`);
}
