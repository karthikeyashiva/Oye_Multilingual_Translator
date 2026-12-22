// Extract text from documents (TXT, PDF, DOCX, DOC, MD, CSV, JSON)
// PDF uses pdfjs-dist loaded dynamically; DOCX uses mammoth loaded dynamically.
// Scanned PDFs fall back to OCR via Tesseract.js.

import { extractTextFromImage } from './ocr';

export interface ExtractOptions {
  /** source language code for OCR fallback (default 'en') */
  ocrLang?: string;
  /** progress callback: (stage label, 0..1) */
  onProgress?: (stage: string, progress: number) => void;
}

export async function extractTextFromFile(
  file: File,
  options?: ExtractOptions
): Promise<string> {
  const name = file.name.toLowerCase();
  const type = file.type;

  if (name.endsWith('.txt') || type === 'text/plain') {
    options?.onProgress?.('Reading text file…', 1);
    return file.text();
  }

  if (name.endsWith('.pdf') || type === 'application/pdf') {
    return extractFromPdf(file, options);
  }

  if (
    name.endsWith('.docx') ||
    type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    options?.onProgress?.('Reading DOCX…', 0.5);
    return extractFromDocx(file);
  }

  // Legacy .doc (binary) — mammoth does not support it; inform the user.
  if (name.endsWith('.doc') || type === 'application/msword') {
    throw new Error(
      'Legacy .doc files are not supported. Please convert your file to .docx, .pdf, or .txt and try again.'
    );
  }

  if (name.endsWith('.md') || name.endsWith('.csv') || name.endsWith('.json')) {
    options?.onProgress?.('Reading file…', 1);
    return file.text();
  }

  throw new Error(
    `Unsupported file format "${file.name}". Please upload TXT, PDF, DOCX, MD, CSV, or JSON files.`
  );
}

async function extractFromPdf(file: File, options?: ExtractOptions): Promise<string> {
  const onProgress = options?.onProgress;
  try {
    const pdfjs = await import('pdfjs-dist');
    const workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
    pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;

    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress?.(`Extracting page ${i} of ${pdf.numPages}…`, i / (pdf.numPages + 1));
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((item: any) => (typeof item.str === 'string' ? item.str : ''))
        .join(' ');
      fullText += pageText + '\n\n';
    }

    if (fullText.trim()) {
      onProgress?.('Text extracted.', 1);
      return fullText.trim();
    }

    // No text layer → likely a scanned PDF. Fall back to OCR.
    onProgress?.('No text layer found — running OCR…', 0);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return await ocrPdfPages(pdf as any, options?.ocrLang || 'en', onProgress);
  } catch (e) {
    if (e instanceof Error && e.message.includes('OCR')) throw e;
    throw new Error('Could not read this PDF. It may be corrupted or password-protected.');
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyPdfDocument = any;

async function ocrPdfPages(
  pdf: AnyPdfDocument,
  ocrLang: string,
  onProgress?: (stage: string, progress: number) => void
): Promise<string> {
  const numPages = pdf.numPages;
  let fullText = '';

  for (let i = 1; i <= numPages; i++) {
    onProgress?.(`OCR page ${i} of ${numPages}…`, i / (numPages + 1));
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) continue;
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: context, viewport, canvas } as never).promise;
    const dataUrl = canvas.toDataURL('image/png');
    const pageText = await extractTextFromImage(dataUrl, ocrLang);
    if (pageText) fullText += pageText + '\n\n';
  }

  if (!fullText.trim()) {
    throw new Error(
      'No readable text was found in this PDF, even with OCR. The document may contain only images that are not text-based.'
    );
  }

  onProgress?.('OCR complete.', 1);
  return fullText.trim();
}

async function extractFromDocx(file: File): Promise<string> {
  try {
    const mammoth = await import('mammoth/mammoth.browser');
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    const text = (result.value || '').trim();
    if (!text) {
      throw new Error('No extractable text found in this document.');
    }
    return text;
  } catch (e) {
    if (e instanceof Error && e.message.includes('extractable text')) throw e;
    throw new Error('Could not read this DOCX file. It may be corrupted.');
  }
}
