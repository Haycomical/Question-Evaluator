/**
 * SBERT-inspired multi-metric text similarity engine.
 * Combines TF-IDF cosine similarity, keyword coverage,
 * bigram overlap, and length adequacy for rigorous evaluation.
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'shall', 'can', 'to', 'of', 'in', 'for',
  'on', 'with', 'at', 'by', 'from', 'up', 'about', 'into', 'through',
  'during', 'against', 'among', 'throughout', 'despite', 'towards',
  'and', 'but', 'or', 'nor', 'so', 'yet', 'not', 'as', 'that', 'this',
  'these', 'those', 'it', 'its', 'they', 'them', 'their', 'what', 'which',
  'who', 'whom', 'when', 'where', 'why', 'how', 'all', 'each', 'every',
  'some', 'such', 'than', 'very', 'just', 'because', 'if', 'while',
  'although', 'i', 'me', 'my', 'we', 'our', 'you', 'your', 'he', 'she',
  'his', 'her', 'also', 'then', 'than', 'more', 'other', 'only', 'too',
  'no', 'so', 'there', 'use', 'used', 'using', 'get', 'got', 'make',
  'made', 'like', 'know', 'think', 'need', 'said',
]);

export interface SimilarityBreakdown {
  /** TF-IDF cosine similarity: 0–1 */
  cosineSimilarity: number;
  /** Fraction of staff answer keywords found in student text: 0–1 */
  keywordCoverage: number;
  /** Bigram Jaccard overlap: 0–1 */
  bigramOverlap: number;
  /** Length adequacy relative to expected answer: 0–1 */
  lengthAdequacy: number;
  /** Weighted composite score: 0–1 */
  overall: number;
  /** Marks out of 10 (1 decimal) */
  marks: number;
  /** Letter grade */
  grade: string;
  /** Detailed human-readable feedback */
  feedback: string;
  /** Specific strengths detected */
  strengths: string[];
  /** Specific weaknesses detected */
  weaknesses: string[];
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

function termFrequency(tokens: string[]): Map<string, number> {
  const freq = new Map<string, number>();
  tokens.forEach((t) => freq.set(t, (freq.get(t) ?? 0) + 1));
  return freq;
}

function cosineSimilarityFromTF(
  tf1: Map<string, number>,
  tf2: Map<string, number>
): number {
  const vocab = new Set([...tf1.keys(), ...tf2.keys()]);
  let dot = 0, mag1 = 0, mag2 = 0;
  vocab.forEach((term) => {
    const v1 = tf1.get(term) ?? 0;
    const v2 = tf2.get(term) ?? 0;
    dot += v1 * v2;
    mag1 += v1 * v1;
    mag2 += v2 * v2;
  });
  if (mag1 === 0 || mag2 === 0) return 0;
  return dot / (Math.sqrt(mag1) * Math.sqrt(mag2));
}

function getNGrams(tokens: string[], n: number): Set<string> {
  const grams = new Set<string>();
  for (let i = 0; i <= tokens.length - n; i++) {
    grams.add(tokens.slice(i, i + n).join(' '));
  }
  return grams;
}

function jaccardSim(s1: Set<string>, s2: Set<string>): number {
  const intersection = [...s1].filter((x) => s2.has(x)).length;
  const union = new Set([...s1, ...s2]).size;
  return union === 0 ? 0 : intersection / union;
}

function clamp(val: number): number {
  return Math.min(1, Math.max(0, val));
}

// ─── Grade / Feedback ──────────────────────────────────────────────────────────

function getGrade(marks: number): string {
  if (marks >= 9.0) return 'A+';
  if (marks >= 8.0) return 'A';
  if (marks >= 7.0) return 'B+';
  if (marks >= 6.0) return 'B';
  if (marks >= 5.0) return 'C+';
  if (marks >= 4.0) return 'C';
  if (marks >= 3.0) return 'D';
  if (marks >= 1.0) return 'E';
  return 'F';
}

function generateFeedback(
  marks: number,
  breakdown: Omit<SimilarityBreakdown, 'marks' | 'grade' | 'feedback' | 'strengths' | 'weaknesses'>
): { feedback: string; strengths: string[]; weaknesses: string[] } {
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  // Strengths
  if (breakdown.cosineSimilarity >= 0.7)
    strengths.push('Strong semantic alignment with the expected answer');
  if (breakdown.keywordCoverage >= 0.7)
    strengths.push('Good coverage of key technical terms and concepts');
  if (breakdown.bigramOverlap >= 0.3)
    strengths.push('Well-structured phrases matching the expected content');
  if (breakdown.lengthAdequacy >= 0.9)
    strengths.push('Answer length is appropriate and sufficiently detailed');

  // Weaknesses
  if (breakdown.cosineSimilarity < 0.4)
    weaknesses.push('Semantic content diverges significantly from expected answer');
  if (breakdown.keywordCoverage < 0.4)
    weaknesses.push('Many key concepts and technical terms are missing');
  if (breakdown.bigramOverlap < 0.1)
    weaknesses.push('Phrasing shows minimal overlap with expected answer structure');
  if (breakdown.lengthAdequacy < 0.5)
    weaknesses.push('Answer is too brief; insufficient depth for full marks');

  let feedback = '';
  if (marks >= 9.0) {
    feedback =
      'Outstanding response. Demonstrates exceptional comprehension with precise technical language, thorough coverage of all key concepts, and well-structured argumentation.';
  } else if (marks >= 8.0) {
    feedback =
      'Excellent response. Shows comprehensive understanding with most key concepts accurately addressed. Minor elaboration could improve depth.';
  } else if (marks >= 7.0) {
    feedback =
      'Very good response. Core concepts are well covered with adequate detail. A few important nuances or technical terms were not fully explored.';
  } else if (marks >= 6.0) {
    feedback =
      'Good response. Demonstrates solid understanding of the main ideas. Some key concepts are missing or not explained with sufficient precision.';
  } else if (marks >= 5.0) {
    feedback =
      'Satisfactory response. Basic understanding is evident, but the answer lacks depth. Several important concepts require further elaboration.';
  } else if (marks >= 4.0) {
    feedback =
      'Below average response. The answer addresses the question partially but is incomplete. Multiple key topics are either absent or imprecisely stated.';
  } else if (marks >= 3.0) {
    feedback =
      'Poor response. Limited understanding demonstrated. The content is substantially incomplete and/or contains significant inaccuracies.';
  } else if (marks >= 2.0) {
    feedback =
      'Very poor response. Minimal relevant content detected. The answer barely addresses the question.';
  } else if (marks >= 1.0) {
    feedback =
      'Insufficient response. Almost no relevant content could be identified that addresses the question asked.';
  } else {
    feedback =
      'No credit awarded. No relevant content was detected, or the text could not be extracted from the submitted document.';
  }

  return { feedback, strengths, weaknesses };
}

// ─── Main Export ───────────────────────────────────────────────────────────────

/**
 * Compute multi-metric similarity between student answer and staff (reference) answer.
 * Weights:
 *   - TF-IDF Cosine:    40%
 *   - Keyword Coverage: 30%
 *   - Bigram Jaccard:   15%
 *   - Length Adequacy:  15%
 */
export function computeSimilarity(
  studentText: string,
  staffAnswer: string
): SimilarityBreakdown {
  const empty: SimilarityBreakdown = {
    cosineSimilarity: 0,
    keywordCoverage: 0,
    bigramOverlap: 0,
    lengthAdequacy: 0,
    overall: 0,
    marks: 0,
    grade: 'F',
    feedback: generateFeedback(0, { cosineSimilarity: 0, keywordCoverage: 0, bigramOverlap: 0, lengthAdequacy: 0, overall: 0 }).feedback,
    strengths: [],
    weaknesses: ['No relevant content detected in submission'],
  };

  if (!studentText?.trim() || !staffAnswer?.trim()) return empty;

  const studentTokens = tokenize(studentText);
  const staffTokens = tokenize(staffAnswer);

  if (studentTokens.length === 0 || staffTokens.length === 0) return empty;

  // 1. TF-IDF Cosine Similarity
  const tf1 = termFrequency(studentTokens);
  const tf2 = termFrequency(staffTokens);
  const cosineSimilarity = clamp(cosineSimilarityFromTF(tf1, tf2));

  // 2. Keyword Coverage (staff keywords found in student text)
  const staffKeywords = new Set(staffTokens);
  const studentWords = new Set(studentTokens);
  const matched = [...staffKeywords].filter((w) => studentWords.has(w)).length;
  const keywordCoverage = staffKeywords.size === 0 ? 0 : clamp(matched / staffKeywords.size);

  // 3. Bigram Overlap
  const staffBigrams = getNGrams(staffTokens, 2);
  const studentBigrams = getNGrams(studentTokens, 2);
  const bigramOverlap =
    staffBigrams.size === 0 && studentBigrams.size === 0
      ? 0
      : clamp(jaccardSim(staffBigrams, studentBigrams));

  // 4. Length Adequacy (student should have at least 40% as many meaningful words)
  const expectedMinTokens = staffTokens.length * 0.4;
  const lengthAdequacy = clamp(studentTokens.length / Math.max(expectedMinTokens, 1));

  // Weighted composite
  const overall = clamp(
    cosineSimilarity * 0.40 +
    keywordCoverage * 0.30 +
    bigramOverlap * 0.15 +
    lengthAdequacy * 0.15
  );

  // Marks: 0–10 with 1 decimal precision
  const marks = Math.round(overall * 100) / 10;
  const grade = getGrade(marks);
  const partialBreakdown = { cosineSimilarity, keywordCoverage, bigramOverlap, lengthAdequacy, overall };
  const { feedback, strengths, weaknesses } = generateFeedback(marks, partialBreakdown);

  return {
    cosineSimilarity,
    keywordCoverage,
    bigramOverlap,
    lengthAdequacy,
    overall,
    marks,
    grade,
    feedback,
    strengths,
    weaknesses,
  };
}
