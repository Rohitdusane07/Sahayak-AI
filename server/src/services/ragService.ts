import mongoose, { type Types } from 'mongoose';
import { env } from '../config/env.js';
import { DocumentChunk } from '../models/index.js';
import { logger } from '../utils/logger.js';
import { cosineSimilarity, createLocalEmbedding, generateEmbedding, LOCAL_EMBEDDING_MODEL, stem, tokenize } from './embeddingService.js';

export interface RetrievedChunk {
  chunkId: string;
  documentId: Types.ObjectId;
  documentName: string;
  chunkIndex: number;
  content: string;
  score: number;
}

export interface RetrievalResult {
  chunks: RetrievedChunk[];
  topScore: number;
  threshold: number;
  hasRelevantContext: boolean;
  totalStartupChunks: number;
  queryModel: string;
}

const COMPANY_SPECIFIC_PATTERNS = [
  /\b(your|our|company|startup|sahayak|acme)\b.*\b(price|pricing|cost|plan|fee|refund|return|policy|cancel|guarantee|warranty|discount|coupon|hours|timing|open|close|sla|uptime|address|office|location|phone|email|contract|terms|invoice|billing|shipping|delivery|enterprise|starter|growth|pro)\b/i,
  /\b(what is your|what are your|tell me about your|about your company|do you offer|do you support|do you have|do you sell|what products do you|what services do you|how much is|how much does|can i get a refund|refund policy|cancellation policy|return policy|money back|pricing plan|business hours|support hours|contact number|office address|secret roadmap|internal policy|warranty period)\b/i,
  /(तुमची|आमची|आपकी|आपका).*(किंमत|कीमत|मूल्य|प्लान|रिफंड|परतावा|वेळ|समय|पता|नंबर|पॉलिसी|ऑफिस)/,
  /\b(invoice|billing dispute|duplicate charge|my order|my account|custom contract|seat pricing)\b/i,
];

const GENERAL_KNOWLEDGE_PATTERNS = [
  /\b(what is|who is|who invented|explain|define|how does|why is|difference between|write a|capital of|meaning of|history of|tutorial)\b/i,
  /\b(python|javascript|typescript|react|mongodb|docker|machine learning|rag|ai|llm|api|rest|http|seo|marketing|weather|math|calculate|translate)\b/i,
];

export function isCompanySpecificQuestion(text: string): boolean {
  const cleaned = text.trim();
  if (COMPANY_SPECIFIC_PATTERNS.some((re) => re.test(cleaned))) return true;
  // Direct policy/pricing questions even without "your"
  if (/\b(refund policy|pricing plans?|cancellation policy|support hours|business hours|money[- ]back|office location|headquarters|ceo name|founder name|warranty terms|private beta|internal sla)\b/i.test(cleaned)) {
    return true;
  }
  return false;
}

export function looksLikeGeneralQuestion(text: string): boolean {
  return GENERAL_KNOWLEDGE_PATTERNS.some((re) => re.test(text));
}

export async function retrieveRelevantChunks(options: {
  startupId: Types.ObjectId | string;
  query: string;
  topK?: number;
  threshold?: number;
}): Promise<RetrievalResult> {
  const topK = options.topK ?? env.ragTopK;
  const threshold = options.threshold ?? env.ragSimilarityThreshold;
  const startupObjectId = new mongoose.Types.ObjectId(options.startupId.toString());

  const totalStartupChunks = await DocumentChunk.countDocuments({ startupId: startupObjectId });
  if (totalStartupChunks === 0) {
    return {
      chunks: [],
      topScore: 0,
      threshold,
      hasRelevantContext: false,
      totalStartupChunks: 0,
      queryModel: LOCAL_EMBEDDING_MODEL,
    };
  }

  const { vector: queryVec, model: queryModel } = await generateEmbedding(options.query, 'RETRIEVAL_QUERY');

  // Optional MongoDB Atlas $vectorSearch path when configured
  if (env.useAtlasVectorSearch && queryModel !== LOCAL_EMBEDDING_MODEL) {
    try {
      const atlasResults = await DocumentChunk.aggregate([
        {
          $vectorSearch: {
            index: env.atlasVectorIndexName,
            path: 'embedding',
            queryVector: queryVec,
            numCandidates: Math.max(50, topK * 10),
            limit: topK,
            filter: { startupId: startupObjectId },
          },
        },
        {
          $project: {
            documentId: 1,
            documentName: 1,
            chunkIndex: 1,
            content: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ]);

      const ranked: RetrievedChunk[] = atlasResults.map((row) => ({
        chunkId: row._id.toString(),
        documentId: row.documentId,
        documentName: row.documentName,
        chunkIndex: row.chunkIndex,
        content: row.content,
        score: Number((row.score ?? 0).toFixed(4)),
      }));
      const relevant = ranked.filter((r) => r.score >= threshold);
      return {
        chunks: relevant,
        topScore: ranked[0]?.score ?? 0,
        threshold,
        hasRelevantContext: relevant.length > 0,
        totalStartupChunks,
        queryModel,
      };
    } catch (err) {
      logger.warn('Atlas $vectorSearch failed, falling back to MongoDB cosine search.', (err as Error).message);
    }
  }

  // Persistent MongoDB vector retrieval with exact cosine similarity (strictly isolated by startupId)
  const storedChunks = await DocumentChunk.find({ startupId: startupObjectId })
    .select('_id documentId documentName chunkIndex content embedding embeddingModel')
    .lean();

  const queryRawTokens = tokenize(options.query);
  const queryStemSet = new Set(queryRawTokens.map(stem));
  const queryTokenList = Array.from(queryStemSet);

  // Build query-to-chunk lexical boost so exact terms, product names, and document names rank reliably
  function computeLexicalBoost(documentName: string, content: string): number {
    if (queryTokenList.length === 0) return 0;
    const contentTokens = new Set(tokenize(content).map(stem));
    const docNameTokens = new Set(tokenize(documentName.replace(/[_.-]+/g, ' ')).map(stem));

    let contentHits = 0;
    let docNameHits = 0;
    for (const qt of queryTokenList) {
      if (contentTokens.has(qt)) contentHits += 1;
      if (docNameTokens.has(qt)) docNameHits += 1;
    }

    if (contentHits === 0 && docNameHits === 0) return 0;
    const contentRatio = contentHits / queryTokenList.length;
    const docRatio = docNameHits / queryTokenList.length;

    // Slight bonus if exact multi-word content match or section header match appears
    let phraseBonus = 0;
    const lowerContent = content.toLowerCase();
    for (let i = 0; i < queryRawTokens.length - 1; i++) {
      const pair = `${queryRawTokens[i]} ${queryRawTokens[i + 1]}`;
      if (lowerContent.includes(pair)) {
        phraseBonus = 0.08;
        break;
      }
    }

    // Penalize pure single generic word overlap when query had many other unmatched words
    const minBoost = contentHits === 1 && queryTokenList.length >= 3 && docNameHits === 0 ? 0.06 : 0.24 * contentRatio;
    return Math.min(0.42, minBoost + 0.14 * docRatio + phraseBonus);
  }

  let localQueryVec: number[] | null = null;
  const scored: RetrievedChunk[] = [];

  for (const chunk of storedChunks) {
    let vectorScore = 0;
    if (queryModel !== LOCAL_EMBEDDING_MODEL && chunk.embeddingModel === queryModel && chunk.embedding.length === queryVec.length) {
      vectorScore = cosineSimilarity(queryVec, chunk.embedding);
    } else {
      // Re-score local semantic vector dynamically against filename + content so existing chunks
      // immediately benefit from upgraded concept groups without needing re-upload.
      if (!localQueryVec) localQueryVec = createLocalEmbedding(options.query);
      vectorScore = cosineSimilarity(localQueryVec, createLocalEmbedding(`${chunk.documentName}\n${chunk.content}`));
    }

    const boost = computeLexicalBoost(chunk.documentName, chunk.content);
    const score = Math.min(1, vectorScore + boost);

    scored.push({
      chunkId: chunk._id.toString(),
      documentId: chunk.documentId,
      documentName: chunk.documentName,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      score: Number(score.toFixed(4)),
    });
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, topK);
  const relevant = top.filter((c) => c.score >= threshold);

  return {
    chunks: relevant,
    topScore: top[0]?.score ?? 0,
    threshold,
    hasRelevantContext: relevant.length > 0,
    totalStartupChunks,
    queryModel,
  };
}
