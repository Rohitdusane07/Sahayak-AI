import type { SentimentLabel } from '../models/index.js';

export interface SentimentResult {
  label: SentimentLabel;
  score: number; // -1..1
  needsEscalation: boolean;
}

const ANGRY_TERMS = [
  'scam', 'fraud', 'furious', 'angry', 'lawsuit', 'sue', 'terrible', 'horrible', 'worst',
  'ridiculous', 'unacceptable', 'useless', 'cheat', 'stolen', 'robbed', 'garbage', 'trash',
  'disgusting', 'outage', 'bullshit', 'idiots', 'धोखा', 'बेकार', 'बकवास', 'गुस्सा', 'फालतू', 'भयानक',
];

const FRUSTRATED_TERMS = [
  'frustrated', 'frustrating', 'annoyed', 'annoying', 'disappointed', 'upset', 'broken',
  'still not', 'not working', 'failed', 'stuck', 'duplicate charge', 'overcharged', 'waiting forever',
  'no response', 'waste of time', 'sick of', 'tired of', 'परेशान', 'निराश', 'त्रास', 'काहीच काम',
];

const NEGATIVE_TERMS = [
  'bad', 'poor', 'issue', 'problem', 'error', 'bug', 'slow', 'wrong', 'missing',
  'refund', 'cancel', 'complaint', 'unhappy', 'sorry', 'fail', 'unable', 'cannot',
  'गलत', 'समस्या', 'धीमा', 'त्रास', 'अडचण', 'चुकीचे',
];

const POSITIVE_TERMS = [
  'great', 'awesome', 'excellent', 'amazing', 'love', 'helpful', 'perfect', 'thanks',
  'thank you', 'appreciate', 'fantastic', 'wonderful', 'impressed', 'good', 'nice', 'happy',
  'excited', 'interested', 'cool', 'brilliant', 'super', 'धन्यवाद', 'अच्छा', 'उत्तम', 'बढ़िया',
  'छान', 'आभार', 'मस्त', 'gracias', 'merci', 'danke',
];

export function analyzeSentiment(text: string): SentimentResult {
  const lower = text.toLowerCase();
  let score = 0;
  let angryHits = 0;
  let frustratedHits = 0;

  for (const t of ANGRY_TERMS) {
    if (lower.includes(t)) {
      angryHits += 1;
      score -= 0.7;
    }
  }
  for (const t of FRUSTRATED_TERMS) {
    if (lower.includes(t)) {
      frustratedHits += 1;
      score -= 0.45;
    }
  }
  for (const t of NEGATIVE_TERMS) {
    if (lower.includes(t)) score -= 0.2;
  }
  for (const t of POSITIVE_TERMS) {
    if (lower.includes(t)) score += 0.35;
  }

  // Heavy uppercase + multiple exclamation marks intensify negativity
  const exclamations = (text.match(/!/g) ?? []).length;
  const letters = text.replace(/[^A-Za-z]/g, '');
  const upperRatio = letters.length > 8 ? letters.replace(/[^A-Z]/g, '').length / letters.length : 0;
  if (score < 0 && (exclamations >= 2 || upperRatio > 0.6)) {
    score -= 0.25;
  }

  score = Math.max(-1, Math.min(1, Number(score.toFixed(2))));

  if (angryHits >= 1 || score <= -0.85) {
    return { label: 'Angry', score, needsEscalation: true };
  }
  if (frustratedHits >= 1 || score <= -0.45) {
    return { label: 'Frustrated', score, needsEscalation: true };
  }
  if (score <= -0.15) {
    return { label: 'Negative', score, needsEscalation: false };
  }
  if (score >= 0.25) {
    return { label: 'Positive', score, needsEscalation: false };
  }
  return { label: 'Neutral', score, needsEscalation: false };
}
