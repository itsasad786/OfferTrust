import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { ExtractedPdfClaims, PdfExtractionResult } from './pdfService.js';

export interface AnomalyFinding {
  code: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  message: string;
}

export interface AiAdvisoryResult {
  configured: boolean;
  advisoryOnly: true;
  provider?: 'gemini' | 'openai';
  summary: string;
  riskSignals: string[];
}

export function buildTextShingles(text: string, k = 4): string[] {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length < k) return tokens;
  const set = new Set<string>();
  for (let i = 0; i <= tokens.length - k; i += 1) {
    set.add(tokens.slice(i, i + k).join(' '));
  }
  return Array.from(set).slice(0, 400);
}

export function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export async function analyzeOfferSubmission(input: {
  sha256Hash: string;
  extraction: PdfExtractionResult;
  claimed: {
    companyId: string;
    companyName: string;
    companyDomain: string;
    baseSalary: number;
    annualBonus: number;
    equityTotal: number;
    signingBonus: number;
    roleTitle: string;
  };
}): Promise<{
  findings: AnomalyFinding[];
  shingles: string[];
  exactDuplicateOfferCode: string | null;
  nearDuplicateOfferCode: string | null;
}> {
  const findings: AnomalyFinding[] = [];
  const shingles = buildTextShingles(input.extraction.text);

  // 1. Exact duplicate check by SHA-256
  const exactDoc = await prisma.offerDocument.findFirst({
    where: { sha256Hash: input.sha256Hash },
    include: { offer: true },
  });
  let exactDuplicateOfferCode: string | null = null;
  if (exactDoc) {
    exactDuplicateOfferCode = exactDoc.offer.offerCode;
    findings.push({
      code: 'EXACT_DUPLICATE_HASH',
      severity: 'High',
      message: `Identical PDF SHA-256 fingerprint already exists on offer ${exactDoc.offer.offerCode}.`,
    });
  }

  // 2. Near-duplicate check across existing offers
  let nearDuplicateOfferCode: string | null = null;
  if (shingles.length >= 8) {
    const existingOffers = await prisma.offer.findMany({
      select: { id: true, offerCode: true, textShinglesJson: true, baseSalary: true },
      take: 100,
      orderBy: { createdAt: 'desc' },
    });
    for (const other of existingOffers) {
      if (exactDuplicateOfferCode && other.offerCode === exactDuplicateOfferCode) continue;
      let otherShingles: string[] = [];
      try {
        otherShingles = JSON.parse(other.textShinglesJson) as string[];
      } catch {
        otherShingles = [];
      }
      const sim = jaccardSimilarity(shingles, otherShingles);
      if (sim >= 0.72) {
        nearDuplicateOfferCode = other.offerCode;
        const compDiff = Math.abs(other.baseSalary - input.claimed.baseSalary);
        findings.push({
          code: 'NEAR_DUPLICATE_TEXT',
          severity: compDiff > 5000 ? 'Critical' : 'Medium',
          message: `Document text is ${Math.round(sim * 100)}% similar to existing offer ${other.offerCode}${
            compDiff > 5000 ? ' with altered compensation figures' : ''
          }.`,
        });
        break;
      }
    }
  }

  // 3. Extracted vs Claimed inconsistency checks
  const ext: ExtractedPdfClaims = input.extraction.claims;
  if (ext.baseSalary && input.claimed.baseSalary > 0) {
    const deltaPct = Math.abs(ext.baseSalary - input.claimed.baseSalary) / ext.baseSalary;
    if (deltaPct > 0.05) {
      findings.push({
        code: 'EXTRACTED_BASE_MISMATCH',
        severity: 'High',
        message: `Claimed base salary ($${input.claimed.baseSalary.toLocaleString()}) differs from PDF-extracted base ($${ext.baseSalary.toLocaleString()}).`,
      });
    }
  }

  if (ext.signingBonus && Math.abs(ext.signingBonus - input.claimed.signingBonus) > 1000) {
    findings.push({
      code: 'EXTRACTED_SIGNING_MISMATCH',
      severity: 'Medium',
      message: `Claimed signing bonus ($${input.claimed.signingBonus.toLocaleString()}) differs from PDF text ($${ext.signingBonus.toLocaleString()}).`,
    });
  }

  // 4. Document metadata / structure anomalies
  if (input.extraction.extractionMethod === 'metadata-only') {
    findings.push({
      code: 'UNREADABLE_PDF_TEXT',
      severity: 'Medium',
      message: 'No readable text layer extracted (scanned or flattened PDF). Manual HR/employer review required.',
    });
  }
  const producer = input.extraction.metadata.producer?.toLowerCase() ?? '';
  if (producer.includes('photoshop') || producer.includes('gimp') || producer.includes('canva')) {
    findings.push({
      code: 'IMAGE_EDITOR_PRODUCER',
      severity: 'High',
      message: `PDF metadata indicates raster/design tool producer (${input.extraction.metadata.producer}).`,
    });
  }

  // 5. Blacklist check (domain or hash)
  const blacklisted = await prisma.blacklistEntry.findFirst({
    where: {
      status: 'active',
      OR: [
        { entityValue: input.sha256Hash },
        { entityValue: input.claimed.companyDomain.toLowerCase() },
        { entityValue: input.claimed.companyName },
      ],
    },
  });
  if (blacklisted) {
    findings.push({
      code: 'BLACKLIST_MATCH',
      severity: 'Critical',
      message: `Matches active TrustOps blacklist entry ${blacklisted.entryCode}: ${blacklisted.reason}`,
    });
  }

  // 6. Company KYB check
  const org = await prisma.organization.findUnique({ where: { id: input.claimed.companyId } });
  if (!org || org.kybStatus !== 'verified') {
    findings.push({
      code: 'UNVERIFIED_ISSUER_ORG',
      severity: 'Medium',
      message: `${input.claimed.companyName} has not completed organization KYB verification yet.`,
    });
  }

  return {
    findings,
    shingles,
    exactDuplicateOfferCode,
    nearDuplicateOfferCode,
  };
}

export async function runAdvisoryAiAnalysis(input: {
  extractedText: string;
  claimedSummary: string;
  findings: AnomalyFinding[];
}): Promise<AiAdvisoryResult> {
  const prompt = [
    'You are an advisory document analyst for OfferTrust.',
    'Analyze the extracted offer text and claimed summary for structural inconsistencies or unusual phrasing.',
    'Never declare an offer genuinely verified and never recommend automatic blacklisting.',
    `Claimed: ${input.claimedSummary}`,
    `Deterministic findings: ${JSON.stringify(input.findings)}`,
    `Text excerpt: ${input.extractedText.slice(0, 1500)}`,
    'Respond concisely in JSON: {"summary": string, "riskSignals": string[]}',
  ].join('\n');

  if (env.geminiApiKey) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          env.geminiApiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const raw = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        return {
          configured: true,
          advisoryOnly: true,
          provider: 'gemini',
          summary: raw.slice(0, 600) || 'Gemini advisory analysis completed.',
          riskSignals: input.findings.map((f) => f.message),
        };
      }
    } catch {
      // Fall through cleanly
    }
  }

  if (env.openaiApiKey) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.1,
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const raw = json.choices?.[0]?.message?.content ?? '';
        return {
          configured: true,
          advisoryOnly: true,
          provider: 'openai',
          summary: raw.slice(0, 600) || 'OpenAI advisory analysis completed.',
          riskSignals: input.findings.map((f) => f.message),
        };
      }
    } catch {
      // Fall through cleanly
    }
  }

  return {
    configured: false,
    advisoryOnly: true,
    summary:
      'External LLM advisory is unconfigured (set GEMINI_API_KEY or OPENAI_API_KEY in .env). Deterministic structural checks remain active.',
    riskSignals: input.findings.map((f) => f.message),
  };
}
