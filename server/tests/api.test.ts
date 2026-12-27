import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { DocumentChunk, DocumentModel } from '../src/models/index.js';

const app = createApp();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sahayak-test-'));

let startupAToken = '';
let startupASlug = '';
let startupADocId = '';
let startupAPricingDocId = '';
let startupBToken = '';

before(async () => {
  process.env.NODE_ENV = 'test';
  await connectDatabase();

  // Register Startup A
  const regA = await request(app).post('/api/auth/register').send({
    name: 'Alice Founder',
    email: 'alice@startup-a.test',
    password: 'Password123!',
    companyName: 'Alpha Cloud',
    industry: 'SaaS',
  });
  assert.equal(regA.status, 201);
  startupAToken = regA.body.data.accessToken;
  startupASlug = regA.body.data.startup.slug;

  // Register Startup B
  const regB = await request(app).post('/api/auth/register').send({
    name: 'Bob Founder',
    email: 'bob@startup-b.test',
    password: 'Password123!',
    companyName: 'Beta Retail',
    industry: 'E-commerce',
  });
  assert.equal(regB.status, 201);
  startupBToken = regB.body.data.accessToken;
});

after(async () => {
  await disconnectDatabase();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Sahayak AI Backend — Full 10-Scenario Verification', () => {
  it('HEALTH: returns ok and connected MongoDB status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.database, 'connected');
  });

  it('TEST 1: upload pricing document & retrieve exact price via RAG', async () => {
    const pricingFile = path.join(tmpDir, 'alpha-pricing.txt');
    fs.writeFileSync(
      pricingFile,
      'Alpha Cloud Pricing: Our Growth Plan costs $79 per month and includes 2,500 AI conversations, unlimited knowledge base uploads, and automated lead capture. The Starter Plan is $29 per month.',
      'utf8'
    );

    const upload = await request(app)
      .post('/api/knowledge-base/upload')
      .set('Authorization', `Bearer ${startupAToken}`)
      .attach('file', pricingFile);

    assert.equal(upload.status, 201);
    assert.equal(upload.body.data.status, 'COMPLETED');
    assert.ok(upload.body.data.chunks >= 1);
    startupAPricingDocId = upload.body.data.id;

    const chat = await request(app)
      .post('/api/chat/public')
      .send({ startupSlug: startupASlug, message: 'What is the pricing of your Growth plan?' });

    assert.equal(chat.status, 200);
    assert.equal(chat.body.data.source, 'COMPANY_KNOWLEDGE');
    assert.match(chat.body.data.answer, /\$79/);
    assert.ok(chat.body.data.sourceDocuments.length >= 1);
    assert.equal(chat.body.data.sourceDocuments[0].documentName, 'alpha-pricing.txt');
  });

  it('TEST 2: general question falls back to GENERAL_AI', async () => {
    const chat = await request(app)
      .post('/api/chat/public')
      .send({ startupSlug: startupASlug, message: 'What is RAG in machine learning?' });

    assert.equal(chat.status, 200);
    assert.equal(chat.body.data.source, 'GENERAL_AI');
    assert.equal(chat.body.data.sourceDocuments.length, 0);
  });

  it('TEST 3: unavailable company-specific info does NOT invent and offers HUMAN_SUPPORT', async () => {
    const chat = await request(app)
      .post('/api/chat/public')
      .send({ startupSlug: startupASlug, message: 'What is your refund policy and office address?' });

    assert.equal(chat.status, 200);
    assert.equal(chat.body.data.source, 'HUMAN_SUPPORT');
    assert.ok(chat.body.data.ticketId, 'Expected a human support ticket to be created');
  });

  it('TEST 4: multiple documents semantic retrieval finds the right source', async () => {
    const secFile = path.join(tmpDir, 'alpha-security.txt');
    fs.writeFileSync(
      secFile,
      'Alpha Cloud Data Security and Privacy: All customer documents are encrypted with AES-256 at rest and TLS 1.3 in transit. Alpha Cloud is fully GDPR compliant and never trains shared AI models on private data.',
      'utf8'
    );

    const upload = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${startupAToken}`)
      .attach('file', secFile);

    assert.equal(upload.status, 201);
    startupADocId = upload.body.data.id;

    const chat = await request(app)
      .post('/api/chat/public')
      .send({ startupSlug: startupASlug, message: 'Is my data encrypted and GDPR compliant?' });

    assert.equal(chat.status, 200);
    assert.equal(chat.body.data.source, 'COMPANY_KNOWLEDGE');
    assert.equal(chat.body.data.sourceDocuments[0].documentName, 'alpha-security.txt');
  });

  it('TEST 5: strict multi-tenant isolation between Startup A and Startup B', async () => {
    const docsB = await request(app)
      .get('/api/documents')
      .set('Authorization', `Bearer ${startupBToken}`);
    assert.equal(docsB.status, 200);
    assert.equal(docsB.body.data.items.length, 0);

    const crossRead = await request(app)
      .get(`/api/documents/${startupAPricingDocId}`)
      .set('Authorization', `Bearer ${startupBToken}`);
    assert.equal(crossRead.status, 404);

    const crossDelete = await request(app)
      .delete(`/api/documents/${startupAPricingDocId}`)
      .set('Authorization', `Bearer ${startupBToken}`);
    assert.equal(crossDelete.status, 404);

    const convsB = await request(app)
      .get('/api/conversations')
      .set('Authorization', `Bearer ${startupBToken}`);
    assert.equal(convsB.status, 200);
    assert.equal(convsB.body.data.items.length, 0);
  });

  it('TEST 6: Hindi and Marathi multilingual queries return appropriate language responses', async () => {
    const hindiChat = await request(app)
      .post('/api/chat/public')
      .send({ startupSlug: startupASlug, message: 'आपके प्लान की कीमत क्या है?' });
    assert.equal(hindiChat.status, 200);
    assert.equal(hindiChat.body.data.language, 'हिन्दी');
    assert.equal(hindiChat.body.data.source, 'COMPANY_KNOWLEDGE');
    assert.match(hindiChat.body.data.answer, /\$79/);

    const marathiChat = await request(app)
      .post('/api/chat/public')
      .send({ startupSlug: startupASlug, message: 'तुमची किंमत काय आहे?' });
    assert.equal(marathiChat.status, 200);
    assert.equal(marathiChat.body.data.language, 'मराठी');
    assert.equal(marathiChat.body.data.source, 'COMPANY_KNOWLEDGE');
  });

  it('TEST 7: purchase intent asks permission first, then captures HOT lead on consent share', async () => {
    const first = await request(app)
      .post('/api/chat/public')
      .send({
        startupSlug: startupASlug,
        message: 'I want to buy the Growth plan for my team, can we schedule a demo?',
      });
    assert.equal(first.status, 200);
    assert.equal(first.body.data.leadPrompted, true);
    assert.equal(first.body.data.leadId, null);

    const second = await request(app)
      .post('/api/chat/public')
      .send({
        startupSlug: startupASlug,
        conversationId: first.body.data.conversationId,
        sessionId: first.body.data.sessionId,
        message: 'Sure, my name is Priya Kulkarni, email priya@kulkarnitech.in, phone +91 98220 11223',
      });
    assert.equal(second.status, 200);
    assert.ok(second.body.data.leadId, 'Expected leadId to be created');

    const leads = await request(app)
      .get('/api/leads')
      .set('Authorization', `Bearer ${startupAToken}`);
    assert.equal(leads.status, 200);
    assert.equal(leads.body.data.summary.HOT, 1);
    assert.equal(leads.body.data.items[0].email, 'priya@kulkarnitech.in');
  });

  it('TEST 8: angry/frustrated message detects sentiment and escalates to human support', async () => {
    const angry = await request(app)
      .post('/api/chat/public')
      .send({
        startupSlug: startupASlug,
        message: 'This is terrible and unacceptable! Your service is broken and I am furious!!',
      });
    assert.equal(angry.status, 200);
    assert.equal(angry.body.data.sentiment, 'Angry');
    assert.equal(angry.body.data.source, 'HUMAN_SUPPORT');
    assert.equal(angry.body.data.handedOffToHuman, true);
    assert.ok(angry.body.data.ticketId);
  });

  it('TEST 9: deleting a document also deletes its chunks and embeddings', async () => {
    const beforeChunks = await DocumentChunk.countDocuments({ documentId: startupADocId });
    assert.ok(beforeChunks >= 1);

    const del = await request(app)
      .delete(`/api/documents/${startupADocId}`)
      .set('Authorization', `Bearer ${startupAToken}`);
    assert.equal(del.status, 200);

    const afterDoc = await DocumentModel.findById(startupADocId);
    const afterChunks = await DocumentChunk.countDocuments({ documentId: startupADocId });
    assert.equal(afterDoc, null);
    assert.equal(afterChunks, 0);
  });

  it('TEST 10: analytics reflect actual database records', async () => {
    const res = await request(app)
      .get('/api/analytics')
      .set('Authorization', `Bearer ${startupAToken}`);
    assert.equal(res.status, 200);
    const ov = res.body.data.overview;
    assert.ok(ov.totalConversations >= 5);
    assert.equal(ov.totalDocuments, 1); // only alpha-pricing.txt remains after deleting alpha-security.txt
    assert.equal(ov.totalLeads, 1);
    assert.equal(ov.hotLeads, 1);
    assert.ok(ov.openTickets >= 2);
  });
});
