import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const LOCAL_EMBEDDING_DIM = 256;
export const LOCAL_EMBEDDING_MODEL = 'local-semantic-v1';

// Cross-lingual & domain synonym canonicalization so local embeddings also capture meaning
const CONCEPT_GROUPS: Array<{ tag: string; terms: string[] }> = [
  { tag: 'company', terms: ['company', 'about', 'profile', 'overview', 'business', 'startup', 'organization', 'organisation', 'firm', 'brand', 'mission', 'founder', 'founded', 'retailer', 'store', 'who', 'कंपनी', 'व्यवसाय', 'संस्था', 'प्रोफाइल'] },
  { tag: 'products', terms: ['product', 'products', 'service', 'services', 'offer', 'offers', 'offering', 'sell', 'sells', 'selling', 'catalog', 'catalogue', 'item', 'items', 'feature', 'features', 'solution', 'solutions', 'model', 'models', 'sku', 'laptop', 'laptops', 'monitor', 'monitors', 'keyboard', 'speaker', 'accessories', 'electronics', 'उत्पाद', 'सेवा', 'सेवाएं', 'उत्पादने'] },
  { tag: 'warranty', terms: ['warranty', 'warranties', 'guarantee', 'repair', 'repairs', 'replacement', 'defect', 'defects', 'coverage', 'covered', 'वारंटी', 'गॅरंटी'] },
  { tag: 'location', terms: ['location', 'located', 'address', 'office', 'headquarters', 'hq', 'city', 'india', 'based', 'showroom', 'branch', 'पता', 'कार्यालय', 'ठिकाण'] },
  { tag: 'contact', terms: ['contact', 'reach', 'email', 'mail', 'phone', 'telephone', 'number', 'helpline', 'hotline', 'call', 'support', 'संपर्क', 'ईमेल', 'फोन', 'नंबर'] },
  { tag: 'pricing', terms: ['price', 'pricing', 'cost', 'costs', 'plan', 'plans', 'tier', 'subscription', 'fee', 'fees', 'monthly', 'annual', 'dollar', 'usd', 'inr', 'starter', 'growth', 'pro', 'enterprise', 'कीमत', 'मूल्य', 'प्लान', 'शुल्क', 'किंमत', 'दर', 'खर्च', 'precio', 'prix', 'preis'] },
  { tag: 'refund', terms: ['refund', 'refunds', 'return', 'returns', 'cancel', 'cancellation', 'moneyback', 'guarantee', 'chargeback', 'invoice', 'billing', 'रिफंड', 'वापसी', 'रद्द', 'परतावा', 'बिल', 'reembolso', 'remboursement', 'annuler'] },
  { tag: 'hours', terms: ['hour', 'hours', 'timing', 'timings', 'schedule', 'open', 'available', 'availability', 'weekend', 'support', 'monday', 'friday', 'समय', 'उपलब्ध', 'वेळ', 'सुरू'] },
  { tag: 'security', terms: ['security', 'secure', 'privacy', 'private', 'gdpr', 'encrypt', 'encrypted', 'encryption', 'compliance', 'soc2', 'isolation', 'data', 'safe', 'सुरक्षा', 'गोपनीयता', 'डेटा', 'डेटासुरक्षा'] },
  { tag: 'integration', terms: ['integrate', 'integration', 'integrations', 'embed', 'script', 'slack', 'whatsapp', 'email', 'webhook', 'api', 'install', 'setup', 'connect', 'website', 'widget', 'एकीकरण', 'वेबसाइट', 'जोड़ें', 'जोडायचे'] },
  { tag: 'onboarding', terms: ['onboard', 'onboarding', 'start', 'getting', 'upload', 'document', 'documents', 'pdf', 'docx', 'txt', 'guide', 'tutorial', 'train', 'index', 'knowledge', 'अपलोड', 'दस्तावेज', 'कागदपत्रे', 'गाइड'] },
  { tag: 'human', terms: ['human', 'agent', 'person', 'representative', 'manager', 'call', 'escalate', 'escalation', 'speak', 'talk', 'team', 'इंसान', 'एजेंट', 'प्रतिनिधी', 'माणूस', 'संपर्क'] },
  { tag: 'language', terms: ['language', 'languages', 'multilingual', 'translate', 'translation', 'hindi', 'marathi', 'english', 'spanish', 'french', 'arabic', 'भाषा', 'हिन्दी', 'मराठी', 'अनुवाद'] },
  { tag: 'lead', terms: ['buy', 'purchase', 'demo', 'trial', 'quote', 'contact', 'sales', 'interested', 'upgrade', 'seats', 'खरीदना', 'डेमो', 'खरेदी', 'ट्रायल', 'संपर्क'] },
  { tag: 'delivery', terms: ['delivery', 'shipping', 'ship', 'sla', 'fast', 'uptime', 'response', 'speed', 'latency', 'डिलीवरी', 'वितरण'] },
  { tag: 'password', terms: ['password', 'reset', 'login', 'signin', 'account', 'forgot', 'auth', 'पासवर्ड', 'लॉगिन', 'खाता'] },
];

export const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'to', 'of', 'and', 'or', 'in', 'on', 'at', 'for', 'with', 'about',
  'as', 'by', 'from', 'that', 'this', 'it', 'its', 'my', 'your', 'our',
  'we', 'you', 'they', 'i', 'me', 'us', 'do', 'does', 'did', 'can',
  'could', 'would', 'should', 'what', 'which', 'who', 'when', 'where',
  'why', 'how', 'please', 'tell', 'give', 'have', 'has', 'had', 'will',
  'there', 'any', 'all', 'some', 'more', 'very', 'just', 'like',
  'है', 'हैं', 'का', 'की', 'के', 'में', 'से', 'को', 'पर', 'और', 'या', 'क्या', 'मुझे', 'आप', 'आपकी', 'मेरा',
  'आहे', 'आहेत', 'चा', 'ची', 'चे', 'मध्ये', 'ला', 'आणि', 'किंवा', 'काय', 'मला', 'तुमची', 'माझ्या',
]);

function hashString(str: string, seed = 0): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function stem(token: string): string {
  if (/[^\x00-\x7F]/.test(token)) return token;
  if (token.length > 5 && token.endsWith('ing')) return token.slice(0, -3);
  if (token.length > 5 && token.endsWith('tion')) return token.slice(0, -4);
  if (token.length > 4 && token.endsWith('ies')) return token.slice(0, -3) + 'y';
  if (token.length > 4 && token.endsWith('es')) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1);
  if (token.length > 4 && token.endsWith('ed')) return token.slice(0, -2);
  return token;
}

function addFeature(vec: Float64Array, feature: string, weight: number) {
  const idx = hashString(feature, 17) % LOCAL_EMBEDDING_DIM;
  const sign = (hashString(feature, 53) & 1) === 0 ? 1 : -1;
  vec[idx] += sign * weight;
}

export function createLocalEmbedding(text: string): number[] {
  const vec = new Float64Array(LOCAL_EMBEDDING_DIM);
  const rawTokens = tokenize(text);
  const tokens = rawTokens.map(stem);

  const matchedConcepts = new Set<string>();
  for (const token of rawTokens) {
    for (const group of CONCEPT_GROUPS) {
      if (group.terms.includes(token) || group.terms.includes(stem(token))) {
        matchedConcepts.add(group.tag);
      }
    }
  }

  for (const concept of matchedConcepts) {
    addFeature(vec, `concept:${concept}`, 5.5);
  }

  for (const t of tokens) {
    addFeature(vec, `tok:${t}`, 1.5);
    if (t.length >= 4) {
      for (let i = 0; i <= t.length - 3; i++) {
        addFeature(vec, `tri:${t.slice(i, i + 3)}`, 0.25);
      }
    }
  }

  for (let i = 0; i < tokens.length - 1; i++) {
    addFeature(vec, `bi:${tokens[i]}_${tokens[i + 1]}`, 0.8);
  }

  // L2 normalize
  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) vec[i] /= norm;
  }

  return Array.from(vec, (v) => Number(v.toFixed(6)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function generateEmbedding(
  text: string,
  taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' = 'RETRIEVAL_DOCUMENT'
): Promise<{ vector: number[]; model: string }> {
  const clean = text.trim().slice(0, 8000);
  if (!clean) {
    return { vector: createLocalEmbedding('empty'), model: LOCAL_EMBEDDING_MODEL };
  }

  try {
    if (env.llmProvider === 'gemini' && env.geminiApiKey) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        env.geminiEmbeddingModel
      )}:embedContent?key=${encodeURIComponent(env.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: `models/${env.geminiEmbeddingModel}`,
          content: { parts: [{ text: clean }] },
          taskType,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) {
        const json = (await res.json()) as { embedding?: { values?: number[] } };
        if (json.embedding?.values?.length) {
          return { vector: json.embedding.values, model: env.geminiEmbeddingModel };
        }
      } else {
        logger.warn(`Gemini embedding request failed (${res.status}), falling back to local embeddings.`);
      }
    }

    if (env.llmProvider === 'openai' && env.openaiApiKey) {
      const res = await fetch(`${env.openaiBaseUrl}/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: env.openaiEmbeddingModel,
          input: clean,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: Array<{ embedding?: number[] }> };
        const vec = json.data?.[0]?.embedding;
        if (vec?.length) {
          return { vector: vec, model: env.openaiEmbeddingModel };
        }
      } else {
        logger.warn(`OpenAI embedding request failed (${res.status}), falling back to local embeddings.`);
      }
    }
  } catch (err) {
    logger.warn('External embedding API unreachable, using local semantic embeddings.', (err as Error).message);
  }

  return { vector: createLocalEmbedding(clean), model: LOCAL_EMBEDDING_MODEL };
}
