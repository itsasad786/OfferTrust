import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import PDFDocument from 'pdfkit';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { env } from '../config/env.js';

const execFileAsync = promisify(execFile);

export interface ExtractedPdfClaims {
  companyName?: string;
  roleTitle?: string;
  baseSalary?: number;
  annualBonus?: number;
  equityTotal?: number;
  signingBonus?: number;
  startDate?: string;
  expiresAt?: string;
}

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  extractionMethod: 'pdf-parse' | 'tesseract-ocr' | 'metadata-only';
  metadata: {
    producer?: string;
    creator?: string;
    creationDate?: string;
    modDate?: string;
  };
  claims: ExtractedPdfClaims;
}

function parseMoneyValue(raw: string): number | undefined {
  const cleaned = raw.replace(/[$,\s]/g, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.round(n);
}

export function extractClaimsFromText(text: string): ExtractedPdfClaims {
  const claims: ExtractedPdfClaims = {};
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    if (!claims.baseSalary && /base\s*salary|annual\s*base|salary\s*:/i.test(line)) {
      const m = line.match(/\$\s?[\d,]{4,9}/);
      if (m) claims.baseSalary = parseMoneyValue(m[0]);
    }
    if (!claims.annualBonus && /(annual|target|performance)\s*bonus/i.test(line)) {
      const m = line.match(/\$\s?[\d,]{3,9}/);
      if (m) claims.annualBonus = parseMoneyValue(m[0]);
    }
    if (!claims.equityTotal && /(equity|rsu|stock\s*options?|grant)/i.test(line)) {
      const m = line.match(/\$\s?[\d,]{4,10}/);
      if (m) claims.equityTotal = parseMoneyValue(m[0]);
    }
    if (!claims.signingBonus && /sign[-\s]*(on|ing)\s*bonus/i.test(line)) {
      const m = line.match(/\$\s?[\d,]{3,9}/);
      if (m) claims.signingBonus = parseMoneyValue(m[0]);
    }
    if (!claims.roleTitle && /(position|role|title)\s*:/i.test(line)) {
      claims.roleTitle = line.split(':').slice(1).join(':').trim().slice(0, 100);
    }
    if (!claims.companyName && /(company|employer|organization|issued\s*by)\s*:/i.test(line)) {
      claims.companyName = line.split(':').slice(1).join(':').trim().slice(0, 100);
    }
    if (!claims.startDate && /start\s*date\s*:/i.test(line)) {
      const m = line.match(/\d{4}-\d{2}-\d{2}/);
      if (m) claims.startDate = m[0];
    }
    if (!claims.expiresAt && /(expir|deadline|valid\s*until)\s*[:a-z\s]*/i.test(line)) {
      const m = line.match(/\d{4}-\d{2}-\d{2}/);
      if (m) claims.expiresAt = m[0];
    }
  }

  return claims;
}

async function runTesseractOcrFallback(pdfBuffer: Buffer): Promise<string> {
  // Check if tesseract binary is available; gracefully handle if image conversion isn't present
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'offertrust-ocr-'));
  const pdfPath = path.join(tempDir, 'input.pdf');
  try {
    await fs.writeFile(pdfPath, pdfBuffer);
    // Attempt direct tesseract invocation if rasterized image or supported input, with strict timeout
    const { stdout } = await execFileAsync(env.tesseractCmd, [pdfPath, 'stdout', '--psm', '6'], {
      timeout: 8000,
    });
    return stdout?.trim() ?? '';
  } catch {
    return '';
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function extractPdfInformation(buffer: Buffer): Promise<PdfExtractionResult> {
  let text = '';
  let pageCount = 1;
  let info: Record<string, unknown> = {};

  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      verbosity: 0,
    });
    const pdfDoc = await loadingTask.promise;
    pageCount = pdfDoc.numPages || 1;
    const meta = await pdfDoc.getMetadata().catch(() => null);
    info = (meta?.info as Record<string, unknown>) ?? {};

    const pageTexts: string[] = [];
    for (let pageNum = 1; pageNum <= pageCount; pageNum += 1) {
      const page = await pdfDoc.getPage(pageNum);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = '';
      let lastY: number | null = null;
      for (const item of content.items) {
        if ('str' in item) {
          const y = Array.isArray(item.transform) ? item.transform[5] : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 3) {
            if (currentLine.trim()) lines.push(currentLine.trim());
            currentLine = item.str;
          } else {
            currentLine += (currentLine && item.str && !currentLine.endsWith(' ') ? ' ' : '') + item.str;
          }
          if (y !== null) lastY = y;
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      pageTexts.push(lines.join('\n'));
    }
    text = pageTexts.join('\n').trim();
  } catch {
    text = '';
  }

  let extractionMethod: PdfExtractionResult['extractionMethod'] = 'pdf-parse';
  if (text.length < 40) {
    const ocrText = await runTesseractOcrFallback(buffer);
    if (ocrText.length > text.length) {
      text = ocrText;
      extractionMethod = 'tesseract-ocr';
    } else if (text.length === 0) {
      extractionMethod = 'metadata-only';
    }
  }

  return {
    text,
    pageCount,
    extractionMethod,
    metadata: {
      producer: typeof info.Producer === 'string' ? info.Producer : undefined,
      creator: typeof info.Creator === 'string' ? info.Creator : undefined,
      creationDate: typeof info.CreationDate === 'string' ? info.CreationDate : undefined,
      modDate: typeof info.ModDate === 'string' ? info.ModDate : undefined,
    },
    claims: extractClaimsFromText(text),
  };
}

export function generateOfficialOfferPdf(input: {
  offerCode: string;
  passportToken: string;
  companyName: string;
  companyDomain: string;
  candidateName: string;
  candidateEmail: string;
  roleTitle: string;
  department: string;
  level: string;
  location: string;
  workMode: string;
  baseSalary: number;
  annualBonus: number;
  equityTotal: number;
  equityVestingYears: number;
  signingBonus: number;
  startDate: string;
  expiresAt: string;
  clauses: string[];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 54 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(20).fillColor('#0F172A').text(input.companyName, { continued: false });
    doc.fontSize(10).fillColor('#64748B').text(`${input.companyDomain} · Official Employment Offer`);
    doc.moveDown(1);

    doc
      .fontSize(11)
      .fillColor('#1E293B')
      .text(`Offer ID: ${input.offerCode}`)
      .text(`Passport Token: ${input.passportToken}`)
      .text(`Issued Date: ${new Date().toISOString().slice(0, 10)}`);
    doc.moveDown(1);

    doc.fontSize(12).fillColor('#0F172A').text(`Dear ${input.candidateName},`);
    doc.moveDown(0.5);
    doc
      .fontSize(10.5)
      .fillColor('#334155')
      .text(
        `Company: ${input.companyName} is pleased to extend this formal offer of employment for the position of:`
      );
    doc.moveDown(0.5);

    doc
      .fontSize(10.5)
      .fillColor('#0F172A')
      .text(`Position: ${input.roleTitle} (${input.level})`)
      .text(`Department: ${input.department}`)
      .text(`Location: ${input.location} (${input.workMode})`)
      .text(`Candidate Email: ${input.candidateEmail}`)
      .text(`Start Date: ${input.startDate}`)
      .text(`Offer Expiration: ${input.expiresAt}`);

    doc.moveDown(1);
    doc.fontSize(12).fillColor('#0F172A').text('Compensation Summary');
    doc.moveDown(0.3);
    doc
      .fontSize(10.5)
      .fillColor('#334155')
      .text(`Base Salary: $${input.baseSalary.toLocaleString()} USD / year`)
      .text(`Annual Bonus: $${input.annualBonus.toLocaleString()} USD`)
      .text(
        `Equity Grant: $${input.equityTotal.toLocaleString()} USD over ${input.equityVestingYears} years`
      )
      .text(`Signing Bonus: $${input.signingBonus.toLocaleString()} USD`);

    if (input.clauses.length > 0) {
      doc.moveDown(1);
      doc.fontSize(12).fillColor('#0F172A').text('Key Offer Clauses');
      doc.moveDown(0.3);
      for (const clause of input.clauses) {
        doc.fontSize(10).fillColor('#334155').text(`• ${clause}`);
      }
    }

    doc.moveDown(1.5);
    doc
      .fontSize(9)
      .fillColor('#64748B')
      .text(
        `Verify authenticity using OfferTrust Passport ${input.passportToken} (${input.offerCode}).`
      );

    doc.end();
  });
}
