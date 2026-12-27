import type { LeadPriority, SentimentLabel } from '../models/index.js';

export interface LeadExtraction {
  hasPurchaseIntent: boolean;
  priority: LeadPriority;
  email: string;
  phone: string;
  name: string;
  company: string;
  interestedProduct: string;
  shouldAskForContact: boolean;
  hasContactInfo: boolean;
}

const HOT_INTENT_TERMS = [
  'buy', 'purchase', 'sign up', 'signup', 'subscribe', 'upgrade', 'book a demo',
  'schedule a demo', 'want to buy', 'ready to start', 'get started', 'enterprise quote',
  'custom quote', 'pricing for', 'seats', 'deploy', 'rollout', 'contract', 'order now',
  'खरीदना', 'खरेदी', 'डेमो बुक', 'ऑर्डर', 'सब्सक्राइब',
];

const WARM_INTENT_TERMS = [
  'interested', 'demo', 'trial', 'compare', 'comparison', 'plan', 'plans', 'pricing',
  'quote', 'contact sales', 'callback', 'call me', 'reach out', 'learn more',
  'रुचि', 'जानकारी', 'ट्रायल', 'संपर्क', 'माहिती',
];

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_RE = /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3,5}[\s-]?\d{3,5}/;
const NAME_RE = /(?:my name is|i am|i'm|this is|name:|मेरा नाम|माझे नाव)\s+([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s'-]{1,40})/i;
const COMPANY_RE = /(?:from|at|company:|company is|work at)\s+([A-Z][A-Za-z0-9&.\-\s]{1,40})/;

export function analyzeLeadIntent(
  text: string,
  awaitingContact: boolean,
  alreadyCaptured: boolean
): LeadExtraction {
  const lower = text.toLowerCase();

  const hotHits = HOT_INTENT_TERMS.filter((t) => lower.includes(t)).length;
  const warmHits = WARM_INTENT_TERMS.filter((t) => lower.includes(t)).length;

  const emailMatch = EMAIL_RE.exec(text);
  const rawPhoneMatch = PHONE_RE.exec(text);
  const phoneDigits = rawPhoneMatch ? rawPhoneMatch[0].replace(/\D/g, '') : '';
  const phone = phoneDigits.length >= 7 && phoneDigits.length <= 15 ? rawPhoneMatch![0].trim() : '';
  const email = emailMatch ? emailMatch[0].toLowerCase() : '';

  const nameMatch = NAME_RE.exec(text);
  let name = nameMatch ? nameMatch[1].trim().split(/[,.!?]/)[0].trim() : '';
  if (!name && awaitingContact && (email || phone)) {
    // Fallback: short leading text before email/phone if user replied "Priya Sharma, priya@acme.io"
    const before = text.split(/[,\n]/)[0]?.replace(EMAIL_RE, '').replace(PHONE_RE, '').trim() ?? '';
    if (before.length >= 2 && before.length <= 40 && !/^(yes|sure|ok|hi|hello)/i.test(before)) {
      name = before;
    }
  }

  const companyMatch = COMPANY_RE.exec(text);
  const company = companyMatch ? companyMatch[1].trim().split(/[,.!?]/)[0].trim() : '';

  const interestedProduct = /enterprise/i.test(text)
    ? 'Enterprise Plan'
    : /growth/i.test(text)
      ? 'Growth Plan'
      : /starter/i.test(text)
        ? 'Starter Plan'
        : /pro\b/i.test(text)
          ? 'Pro Plan'
          : /whatsapp/i.test(text)
            ? 'WhatsApp Integration'
            : /slack/i.test(text)
              ? 'Slack Integration'
              : '';

  const hasContactInfo = Boolean(email || phone);
  const hasPurchaseIntent = hotHits > 0 || warmHits > 0;
  const priority: LeadPriority =
    hotHits > 0 || (awaitingContact && hasContactInfo)
      ? 'HOT'
      : warmHits > 0
        ? 'WARM'
        : 'COLD';

  const shouldAskForContact = !alreadyCaptured && !hasContactInfo && !awaitingContact && (hotHits > 0 || (warmHits >= 1 && /demo|trial|quote|sales|callback|call me|reach out|interested/i.test(lower)));

  return {
    hasPurchaseIntent,
    priority,
    email,
    phone,
    name,
    company,
    interestedProduct,
    shouldAskForContact,
    hasContactInfo,
  };
}

export function classifyLeadPriority(inquiry: string, sentiment: SentimentLabel): LeadPriority {
  const lower = inquiry.toLowerCase();
  if (HOT_INTENT_TERMS.some((t) => lower.includes(t))) return 'HOT';
  if (WARM_INTENT_TERMS.some((t) => lower.includes(t)) || sentiment === 'Positive') return 'WARM';
  return 'COLD';
}
