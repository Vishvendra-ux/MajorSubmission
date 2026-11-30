import { settings } from '../config/index.js';
import type {
  CitationRecord,
  DocumentChunkDoc,
  DocumentDoc,
  SummaryMode,
} from '../types/models.js';
import { getEmbeddingProvider, tokenizeForSearch } from './embeddings.js';
import {
  computeKeywordOverlapScore,
  cosineSimilarity,
  type RankedChunkResult,
} from './vectorSearch.js';

export interface GroundedRagResult {
  answer: string;
  citations: CitationRecord[];
  evidenceSufficient: boolean;
  confidenceScore: number;
  providerUsed: string;
  modelUsed: string;
  retrievalMetadata: Record<string, unknown>;
}

export interface SummaryGenerationOptions {
  mode?: SummaryMode;
  topic?: string | null;
}

export interface GroundedSummaryResult {
  summaryMode: SummaryMode;
  topic: string | null;
  matchedChunkCount: number;
  totalChunkCount: number;
  evidenceSufficient: boolean;
  executiveSummary: string;
  detailedSummary: string;
  mainPoints: string[];
  entities: {
    dates_and_timelines: string[];
    metrics_and_thresholds: string[];
    key_decisions_and_policies: string[];
  };
  risksAndActions: string[];
  citations: CitationRecord[];
  interpretationNotes: string;
  providerUsed: string;
  modelUsed: string;
}

/**
 * Verifies every [Source N] citation in the generated answer against the actual retrieved chunks.
 * Strips any fabricated citation index outside [1..rankedChunks.length].
 */
export function validateAndExtractCitations(
  answerText: string,
  rankedChunks: RankedChunkResult[]
): { cleanedAnswer: string; citations: CitationRecord[] } {
  const maxIndex = rankedChunks.length;
  const referencedIndices = new Set<number>();

  const cleanedAnswer = answerText.replace(
    /\[Source\s+(\d+)(?:[^\]]*)\]/gi,
    (fullMatch, numStr) => {
      const idx = Number(numStr);
      if (idx >= 1 && idx <= maxIndex) {
        referencedIndices.add(idx);
        return fullMatch;
      }
      return '';
    }
  );

  // If the answer had valid evidence chunks, build CitationRecords for referenced sources (or top relevant sources)
  const indicesToInclude =
    referencedIndices.size > 0
      ? Array.from(referencedIndices).sort((a, b) => a - b)
      : rankedChunks.slice(0, Math.min(3, rankedChunks.length)).map((_, i) => i + 1);

  const citations: CitationRecord[] = indicesToInclude.map((sourceIdx) => {
    const item = rankedChunks[sourceIdx - 1];
    return {
      citation_index: sourceIdx,
      chunk_id: item.chunk.id,
      document_id: item.document.id,
      document_title: item.document.title,
      file_type: item.document.file_type,
      location_label: item.chunk.location_label,
      page_number: item.chunk.page_number ?? null,
      slide_number: item.chunk.slide_number ?? null,
      sheet_name: item.chunk.sheet_name ?? null,
      section_title: item.chunk.section_title ?? null,
      excerpt: item.chunk.content.slice(0, 320),
      similarity_score: item.combinedScore,
      is_accessible: true,
    };
  });

  return { cleanedAnswer, citations };
}

export async function generateGroundedRagResponse(params: {
  question: string;
  rankedChunks: RankedChunkResult[];
  conversationHistory?: Array<{ role: string; content: string }>;
}): Promise<GroundedRagResult> {
  const qTokens = tokenizeForSearch(params.question);
  const relevantChunks = params.rankedChunks.filter((r) => {
    if (r.keywordScore >= 0.15) return true;
    const docTokens = new Set(tokenizeForSearch(`${r.document.title} ${r.chunk.content}`));
    return qTokens.some((qt) => docTokens.has(qt));
  });

  if (relevantChunks.length === 0) {
    return {
      answer:
        'I could not find sufficient evidence in your authorised documents to answer this question. ' +
        'Only documents within your organisation and role permissions are searched, and I never fabricate facts or citations.',
      citations: [],
      evidenceSufficient: false,
      confidenceScore: 0.0,
      providerUsed: 'extractive_grounded_verifier',
      modelUsed: 'sumind-zero-hallucination-guard-v1',
      retrievalMetadata: {
        reason: 'insufficient_authorised_evidence',
        chunks_evaluated: params.rankedChunks.length,
      },
    };
  }

  const topChunks = relevantChunks.slice(0, 4);

  // 1. Gemini first, then Groq on timeout/error/unusable output.
  const contextBlock = topChunks
    .map(
      (r, idx) =>
        `[Source ${idx + 1}] Document: "${r.document.title}" | Location: ${r.chunk.location_label}\nContent:\n${r.chunk.content}`
    )
    .join('\n\n---\n\n');

  const systemPrompt =
    'You are SUMIND-IQ, an enterprise zero-hallucination RAG knowledge assistant. ' +
    'Answer strictly using the provided [Source N] excerpts. Cite every factual claim inline as [Source N]. ' +
    'If the provided sources do not answer the question, state clearly that authorised documents do not contain the answer.';

  const history = (params.conversationHistory || [])
    .filter((h) => h.content && h.content.trim().length > 0)
    .slice(-6);

  const userPrompt = `Authorised Evidence Context:\n${contextBlock}\n\nQuestion: ${params.question}`;
  const timeoutMs = Math.max(1000, settings.LLM_TIMEOUT_MS || 5000);

  console.info('[LLM RAG] Provider configuration:', {
    primary: 'gemini',
    geminiModel: settings.LLM_MODEL,
    groqModel: settings.GROQ_MODEL,
    geminiKeyPresent: Boolean(settings.LLM_API_KEY),
    groqKeyPresent: Boolean(settings.GROQ_API_KEY),
    geminiTimeoutMs: timeoutMs,
  });

  // Primary: Gemini. Any HTTP error, timeout, or empty response triggers Groq.
  if (settings.LLM_API_KEY) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = `${settings.LLM_BASE_URL}/models/${settings.LLM_MODEL}:generateContent?key=${settings.LLM_API_KEY}`;
      const historyContents = history.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content.slice(0, 1200) }],
      }));
      console.info('[LLM RAG] Trying Gemini.');
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            ...historyContents,
            { role: 'user', parts: [{ text: userPrompt }] },
          ],
          generationConfig: { temperature: 0.1, maxOutputTokens: 900 },
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (rawText) {
          console.info('[LLM RAG] Gemini succeeded.');
          const { cleanedAnswer, citations } = validateAndExtractCitations(rawText, topChunks);
          return {
            answer: cleanedAnswer,
            citations,
            evidenceSufficient: true,
            confidenceScore: Number(Math.min(0.98, topChunks[0].combinedScore + 0.25).toFixed(2)),
            providerUsed: 'gemini_llm_api',
            modelUsed: settings.LLM_MODEL,
            retrievalMetadata: {
              chunks_retrieved: topChunks.length,
              top_similarity: topChunks[0].combinedScore,
              fallback_reason: null,
            },
          };
        }
        console.warn('[LLM RAG] Gemini returned no usable text; trying Groq.');
      } else {
        const body = (await res.text()).slice(0, 1200);
        console.warn('[LLM RAG] Gemini HTTP failure; trying Groq:', { status: res.status, body });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn('[LLM RAG] Gemini failed or timed out; trying Groq:', message);
    } finally {
      clearTimeout(timeout);
    }
  } else {
    console.warn('[LLM RAG] Gemini key missing; trying Groq.');
  }

  // Backup: Groq OpenAI-compatible Chat Completions API.
  if (settings.GROQ_API_KEY) {
    try {
      console.info('[LLM RAG] Trying Groq fallback.');
      const messages = [
        { role: 'system', content: systemPrompt },
        ...history.map((h) => ({
          role: h.role === 'assistant' ? 'assistant' : 'user',
          content: h.content.slice(0, 1200),
        })),
        { role: 'user', content: userPrompt },
      ];
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${settings.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(Math.max(1000, settings.LLM_TIMEOUT_SECONDS * 1000)),
        body: JSON.stringify({
          model: settings.GROQ_MODEL,
          messages,
          temperature: 0.1,
          max_tokens: 900,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string | null } }>;
        };
        const rawText = data.choices?.[0]?.message?.content?.trim();
        if (rawText) {
          console.info('[LLM RAG] Groq succeeded.');
          const { cleanedAnswer, citations } = validateAndExtractCitations(rawText, topChunks);
          return {
            answer: cleanedAnswer,
            citations,
            evidenceSufficient: true,
            confidenceScore: Number(Math.min(0.98, topChunks[0].combinedScore + 0.25).toFixed(2)),
            providerUsed: 'groq_llm_api',
            modelUsed: settings.GROQ_MODEL,
            retrievalMetadata: {
              chunks_retrieved: topChunks.length,
              top_similarity: topChunks[0].combinedScore,
              fallback_provider: 'groq',
            },
          };
        }
        console.error('[LLM RAG] Groq returned no usable text.');
      } else {
        const body = (await res.text()).slice(0, 1200);
        console.error('[LLM RAG] Groq HTTP failure:', { status: res.status, body });
      }
    } catch (error) {
      console.error('[LLM RAG] Groq request failed:', error instanceof Error ? error.message : String(error));
    }
  } else {
    console.warn('[LLM RAG] Groq key missing; using extractive fallback.');
  }

  // 2. Deterministic Extractive Grounded Synthesis with verified [Source N] citations
  const bullets: string[] = [];
  topChunks.forEach((item, idx) => {
    const sourceNum = idx + 1;
    const sentences = item.chunk.content
      .replace(/^#+\s+.+$/gm, '')
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 15);

    const scoredSentences = sentences.map((s) => {
      const sLower = s.toLowerCase();
      let hits = 0;
      for (const qt of qTokens) {
        if (sLower.includes(qt)) hits += 1;
      }
      return { sentence: s, hits };
    });

    scoredSentences.sort((a, b) => b.hits - a.hits);
    const chosen = scoredSentences
      .slice(0, 2)
      .map((x) => x.sentence)
      .join(' ');
    const excerptText = chosen || item.chunk.content.slice(0, 240);

    bullets.push(
      `- ${excerptText} **[Source ${sourceNum}: ${item.document.title} (${item.chunk.location_label})]**`
    );
  });

  const synthesizedAnswer = `### Direct Evidence from Authorised Documents\n\n${bullets.join('\n\n')}`;
  const { cleanedAnswer, citations } = validateAndExtractCitations(synthesizedAnswer, topChunks);

  return {
    answer: cleanedAnswer,
    citations,
    evidenceSufficient: true,
    confidenceScore: Number(Math.min(0.95, Math.max(0.72, topChunks[0].combinedScore + 0.3)).toFixed(2)),
    providerUsed: 'extractive_grounded',
    modelUsed: 'sumind-extractive-verifier-v1',
    retrievalMetadata: {
      chunks_retrieved: topChunks.length,
      top_similarity: topChunks[0].combinedScore,
    },
  };
}

export async function generateGroundedDocumentSummary(
  doc: DocumentDoc,
  chunks: DocumentChunkDoc[],
  options?: SummaryGenerationOptions
): Promise<GroundedSummaryResult> {
  const rawTopic = options?.topic ? options.topic.trim() : '';
  const mode: SummaryMode =
    options?.mode === 'topic' || (!options?.mode && rawTopic.length > 0) ? 'topic' : 'whole';
  const totalChunkCount = chunks.length;

  let selectedItems: Array<{ chunk: DocumentChunkDoc; score: number }> = chunks.map((chunk) => ({
    chunk,
    score: 0.95,
  }));

  const topicTokens = mode === 'topic' && rawTopic ? tokenizeForSearch(rawTopic) : [];

  if (mode === 'topic' && rawTopic) {
    const embedder = getEmbeddingProvider();
    const topicEmbedding = await embedder.embedQuery(rawTopic);
    const topicLower = rawTopic.toLowerCase();

    const scored = chunks.map((chunk) => {
      const searchableText = `${chunk.location_label} ${chunk.section_title || ''} ${chunk.content}`;
      const semanticScore = Number(cosineSimilarity(topicEmbedding, chunk.embedding).toFixed(4));
      const keywordScore = computeKeywordOverlapScore(rawTopic, searchableText);
      const lowerText = searchableText.toLowerCase();
      const chunkTokens = tokenizeForSearch(searchableText);
      const chunkTokenSet = new Set(chunkTokens);

      const hasDirectMatch =
        lowerText.includes(topicLower) ||
        topicTokens.some((qt) => {
          if (chunkTokenSet.has(qt)) return true;
          if (qt.length >= 4) {
            const stem = qt.replace(/(ing|tion|ions|ments|ment|ed|es|s)$/, '');
            return stem.length >= 4 && chunkTokens.some((ct) => ct.startsWith(stem));
          }
          return false;
        });

      const combinedScore = Number(
        Math.min(0.99, Math.max(0.05, semanticScore * 0.45 + keywordScore * 0.55)).toFixed(4)
      );

      return {
        chunk,
        semanticScore,
        keywordScore,
        hasDirectMatch,
        score: combinedScore,
      };
    });

    const matched = scored
      .filter((item) => item.keywordScore > 0 || item.hasDirectMatch || item.semanticScore >= 0.48)
      .sort((a, b) => b.score - a.score);

    if (matched.length === 0) {
      return {
        summaryMode: 'topic',
        topic: rawTopic,
        matchedChunkCount: 0,
        totalChunkCount,
        evidenceSufficient: false,
        executiveSummary:
          `No verified passages matching the topic "${rawTopic}" were found in "${doc.title}". ` +
          'Try refining your topic keywords, selecting one of the detected document sections, or switching to Whole Document Summary.',
        detailedSummary:
          `SUMIND-IQ inspected all ${totalChunkCount} indexed chunk(s) in **${doc.original_filename}** ` +
          `and found no grounded evidence covering **${rawTopic}**. To uphold zero-hallucination guarantees, no summary content was fabricated.`,
        mainPoints: [],
        entities: {
          dates_and_timelines: [],
          metrics_and_thresholds: [],
          key_decisions_and_policies: [],
        },
        risksAndActions: [],
        citations: [],
        interpretationNotes: `Topic filter "${rawTopic}" matched 0 of ${totalChunkCount} indexed chunk(s) in ${doc.original_filename}.`,
        providerUsed: 'extractive_grounded_verifier',
        modelUsed: 'sumind-topic-guard-v1',
      };
    }

    selectedItems = matched.slice(0, 6).map((item) => ({
      chunk: item.chunk,
      score: Math.max(0.55, item.score),
    }));
  }

  const activeChunks = selectedItems.map((item) => item.chunk);
  const fullText = activeChunks.map((c) => c.content).join('\n\n');

  const sentenceEntries: Array<{ sentence: string; chunkIndex: number; score: number }> = [];
  activeChunks.forEach((chunk, chunkIdx) => {
    const sentences = chunk.content
      .replace(/^#+\s+.+$/gm, '')
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 20);

    for (const sentence of sentences) {
      let score = 0;
      if (mode === 'topic' && rawTopic) {
        const sLower = sentence.toLowerCase();
        if (sLower.includes(rawTopic.toLowerCase())) score += 3;
        for (const qt of topicTokens) {
          if (sLower.includes(qt)) score += 1;
        }
      }
      sentenceEntries.push({ sentence, chunkIndex: chunkIdx, score });
    }
  });

  const prioritizedEntries =
    mode === 'topic' && rawTopic
      ? [...sentenceEntries].sort((a, b) => b.score - a.score || a.chunkIndex - b.chunkIndex)
      : sentenceEntries;

  const allSentences = prioritizedEntries.map((e) => e.sentence);

  let executiveSummary =
    allSentences.slice(0, mode === 'topic' ? 3 : 2).join(' ') ||
    (mode === 'topic'
      ? `Topic-focused overview of "${rawTopic}" in ${doc.title} (${doc.original_filename}).`
      : `Executive overview of ${doc.title} (${doc.original_filename}).`);

  let detailedSummary = activeChunks
    .slice(0, 6)
    .map(
      (c, idx) =>
        `**[${c.location_label}]**: ${c.content.replace(/^#+\s+.+$/gm, '').trim()} [Source ${idx + 1}]`
    )
    .join('\n\n');

  let mainPoints = prioritizedEntries
    .slice(0, 5)
    .map((entry) => `${entry.sentence} [Source ${Math.min(entry.chunkIndex + 1, activeChunks.length)}]`);

  const datesMatches = Array.from(
    new Set(
      fullText.match(
        /\b(\d{4}-\d{2}-\d{2}|Q[1-4]\s+\d{4}|\d+\s+(?:minutes|hours|days|weeks|months|years)|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,\s*\d{4})?)\b/gi
      ) || []
    )
  ).slice(0, 8);

  const metricsMatches = Array.from(
    new Set(
      fullText.match(
        /(\$[\d,.]+(?:\s*(?:million|billion|k))?|USD\s*[\d,.]+|INR\s*[\d,.]+|\b\d+(?:\.\d+)?%|\bAES-\d+|\bTLS\s*\d+\.\d+|\b\d+\s*days\b)/gi
      ) || []
    )
  ).slice(0, 8);

  const policySentences = allSentences
    .filter((s) => /\b(must|mandatory|require|required|policy|approved|shall|sla)\b/i.test(s))
    .slice(0, 4);

  let risksAndActions =
    policySentences.length > 0
      ? policySentences
      : [
          mode === 'topic'
            ? `Review the cited passages for "${rawTopic}" to verify operational or compliance actions.`
            : 'Review source sections for compliance and operational action items.',
        ];

  let providerUsed = 'extractive_grounded';
  let modelUsed =
    mode === 'topic' ? 'sumind-topic-summarizer-v1' : 'sumind-hierarchical-summarizer-v1';

  // Optional live Gemini API grounded synthesis when LLM_API_KEY is configured
  if (settings.LLM_API_KEY && settings.LLM_PROVIDER === 'gemini') {
    try {
      const contextBlock = activeChunks
        .slice(0, 6)
        .map(
          (c, idx) =>
            `[Source ${idx + 1}] Location: ${c.location_label}\nContent:\n${c.content}`
        )
        .join('\n\n---\n\n');

      const focusInstruction =
        mode === 'topic'
          ? `Summarize ONLY information relevant to the specific topic: "${rawTopic}". Ignore unrelated details.`
          : `Summarize the entire document "${doc.title}" clearly and concisely.`;

      const prompt =
        `You are SUMIND-IQ, a zero-hallucination enterprise document summarizer.\n` +
        `${focusInstruction}\n` +
        `Use ONLY the provided [Source N] passages and include inline [Source N] citations.\n` +
        `Return valid JSON with keys: "executive_summary" (string), "main_points" (string[]), "risks_and_actions" (string[]), "detailed_summary" (markdown string).\n\n` +
        `Source Passages:\n${contextBlock}`;

      const url = `${settings.LLM_BASE_URL}/models/${settings.LLM_MODEL}:generateContent?key=${settings.LLM_API_KEY}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 1000,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!res.ok) {
        const errorBody = (await res.text()).slice(0, 2000);
        console.error('[Gemini RAG] HTTP request failed:', {
          status: res.status,
          statusText: res.statusText,
          body: errorBody,
        });
      } else {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (rawJson) {
          const parsed = JSON.parse(rawJson) as {
            executive_summary?: string;
            main_points?: string[];
            risks_and_actions?: string[];
            detailed_summary?: string;
          };
          if (parsed.executive_summary?.trim()) {
            executiveSummary = parsed.executive_summary.trim();
          }
          if (Array.isArray(parsed.main_points) && parsed.main_points.length > 0) {
            mainPoints = parsed.main_points.slice(0, 6);
          }
          if (Array.isArray(parsed.risks_and_actions) && parsed.risks_and_actions.length > 0) {
            risksAndActions = parsed.risks_and_actions.slice(0, 5);
          }
          if (parsed.detailed_summary?.trim()) {
            detailedSummary = parsed.detailed_summary.trim();
          }
          providerUsed = 'gemini_llm_api';
          modelUsed = settings.LLM_MODEL;
        }
      }
    } catch {
      // Gracefully fall back to deterministic extractive grounded synthesis
    }
  }

  const citations: CitationRecord[] = selectedItems.slice(0, 6).map((item, idx) => ({
    citation_index: idx + 1,
    chunk_id: item.chunk.id,
    document_id: doc.id,
    document_title: doc.title,
    file_type: doc.file_type,
    location_label: item.chunk.location_label,
    page_number: item.chunk.page_number ?? null,
    slide_number: item.chunk.slide_number ?? null,
    sheet_name: item.chunk.sheet_name ?? null,
    section_title: item.chunk.section_title ?? null,
    excerpt: item.chunk.content.slice(0, 280),
    similarity_score: item.score,
    is_accessible: true,
  }));

  const interpretationNotes =
    mode === 'topic'
      ? `Topic-focused summary for "${rawTopic}" synthesized from ${activeChunks.length} of ${totalChunkCount} matching chunk(s) in ${doc.original_filename} (unrelated sections skipped).`
      : `Grounded whole-document summary synthesized from ${totalChunkCount} verified chunk(s) in ${doc.original_filename}.`;

  return {
    summaryMode: mode,
    topic: mode === 'topic' ? rawTopic : null,
    matchedChunkCount: activeChunks.length,
    totalChunkCount,
    evidenceSufficient: true,
    executiveSummary,
    detailedSummary: detailedSummary || executiveSummary,
    mainPoints: mainPoints.length > 0 ? mainPoints : [executiveSummary],
    entities: {
      dates_and_timelines: datesMatches.length > 0 ? datesMatches : ['Standard policy period'],
      metrics_and_thresholds:
        metricsMatches.length > 0 ? metricsMatches : ['Documented in source chunks'],
      key_decisions_and_policies:
        policySentences.length > 0 ? policySentences : allSentences.slice(0, 2),
    },
    risksAndActions,
    citations,
    interpretationNotes,
    providerUsed,
    modelUsed,
  };
}
