import { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  X,
  Loader2,
  Languages,
  Download,
  AlertCircle,
} from 'lucide-react';
import { LanguageSelector } from '@/components/LanguageSelector';
import { CopyButton, SpeakButton } from '@/components/Buttons';
import { PageHeader, EmptyState } from '@/components/Shared';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { extractTextFromFile } from '@/lib/document';
import { translateText, detectLanguageScript } from '@/lib/translate';
import { getLanguageName, getSpeechCode } from '@/lib/languages';
import { saveHistoryItem } from '@/lib/storage';

export function DocumentTranslationPage() {
  const { settings } = useSettings();
  const { showToast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState(settings.defaultTargetLang);
  const [extractedText, setExtractedText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [detectedLang, setDetectedLang] = useState('');
  const [processing, setProcessing] = useState(false);
  const [stage, setStage] = useState('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (selected.size > 20 * 1024 * 1024) {
      showToast('error', 'File must be under 20MB.');
      return;
    }

    setFile(selected);
    setExtractedText('');
    setTranslatedText('');
    setDetectedLang('');
    setError('');
    setProgress(0);
  };

  const handleClear = () => {
    setFile(null);
    setExtractedText('');
    setTranslatedText('');
    setDetectedLang('');
    setError('');
    setProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleProcess = async () => {
    if (!file) return;
    setProcessing(true);
    setStage('Extracting text...');
    setProgress(0);
    setError('');
    setExtractedText('');
    setTranslatedText('');
    setDetectedLang('');

    try {
      const ocrLang = sourceLang === 'auto' ? 'en' : sourceLang;
      const text = await extractTextFromFile(file, {
        ocrLang,
        onProgress: (s, p) => {
          setStage(s);
          setProgress(Math.round(p * 100));
        },
      });

      if (!text.trim()) {
        throw new Error('No readable text was found in this document.');
      }

      setExtractedText(text);
      const detected = sourceLang === 'auto' ? detectLanguageScript(text) : sourceLang;
      setDetectedLang(detected);

      setStage('Translating...');
      setProgress(0);
      const result = await translateText(text, detected, targetLang);
      setTranslatedText(result.translatedText);
      setProgress(100);

      saveHistoryItem({
        originalText: text,
        translatedText: result.translatedText,
        sourceLang: detected,
        targetLang,
        type: 'document',
      });
      showToast('success', 'Document processed and translated.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to process document.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setProcessing(false);
      setStage('');
    }
  };

  const handleDownload = () => {
    if (!translatedText) return;
    const blob = new Blob([translatedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `translated_${file?.name?.replace(/\.[^.]+$/, '') || 'document'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Translated file downloaded.');
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Document Translation"
        subtitle="Upload PDF, TXT, or DOCX files — extract text and translate into any language"
        icon={FileText}
      />

      {/* Upload */}
      {!file && (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 dark:border-slate-600 dark:bg-slate-800">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-mint-100 dark:bg-mint-300/20">
              <FileText className="h-8 w-8 text-teal-600 dark:text-mint-300" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-700 dark:text-slate-200">
                Upload a document
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Supports PDF, TXT, DOCX, MD, CSV, and JSON up to 20MB
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Scanned PDFs are processed with OCR automatically
              </p>
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
            >
              <Upload className="h-4 w-4" />
              Choose File
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.pdf,.docx,.md,.csv,.json,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      )}

      {/* File info */}
      {file && (
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 dark:bg-slate-700">
              <FileText className="h-5 w-5 text-teal-600 dark:text-mint-300" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {file.name}
              </p>
              <p className="text-xs text-slate-400">
                {(file.size / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-teal-600 transition hover:bg-teal-50 dark:hover:bg-slate-700"
              title="Replace file"
            >
              Replace
            </button>
            <button
              onClick={handleClear}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:text-red-500"
              title="Remove file"
              aria-label="Remove file"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.pdf,.docx,.md,.csv,.json,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      )}

      {/* Language selectors */}
      {file && (
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LanguageSelector
            value={sourceLang}
            onChange={setSourceLang}
            allowAuto
            label="Document language"
          />
          <LanguageSelector
            value={targetLang}
            onChange={setTargetLang}
            label="Translate to"
          />
        </div>
      )}

      {/* Action */}
      {file && (
        <div className="mb-6 flex flex-col items-center gap-3">
          <button
            onClick={handleProcess}
            disabled={processing || sourceLang === targetLang}
            className="flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-teal-700 disabled:opacity-50"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {stage}
              </>
            ) : (
              <>
                <Languages className="h-4 w-4" />
                Translate Document
              </>
            )}
          </button>
          {sourceLang === targetLang && sourceLang !== 'auto' && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Source and target languages are the same. Choose a different target language.
            </p>
          )}
        </div>
      )}

      {/* Progress */}
      {processing && progress > 0 && (
        <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-slate-600 dark:text-slate-300">{stage}</span>
            <span className="font-medium text-teal-600">{progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Error */}
      {error && !processing && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-900/20">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
          <div>
            <p className="text-sm font-medium text-red-700 dark:text-red-300">
              Could not process this document
            </p>
            <p className="mt-0.5 text-sm text-red-600 dark:text-red-400">{error}</p>
          </div>
        </div>
      )}

      {/* Results */}
      {extractedText && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-700">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Extracted Text
                {detectedLang && (
                  <span className="ml-2 text-xs text-slate-400">
                    · {getLanguageName(detectedLang)}
                  </span>
                )}
              </span>
              <CopyButton text={extractedText} />
            </div>
            <div className="max-h-96 overflow-y-auto p-4">
              <p className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-100">
                {extractedText}
              </p>
            </div>
          </div>

          <div className="flex flex-col rounded-2xl border border-slate-200 bg-mint-50/40 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-700">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {getLanguageName(targetLang)} Translation
              </span>
              <div className="flex items-center gap-1">
                <SpeakButton
                  text={translatedText}
                  langCode={getSpeechCode(targetLang)}
                  rate={settings.speechRate}
                  volume={settings.speechVolume}
                  preferredVoice={settings.preferredVoice}
                />
                <CopyButton text={translatedText} />
                <button
                  onClick={handleDownload}
                  disabled={!translatedText}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-700"
                  title="Download translation as TXT"
                  aria-label="Download translation"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto p-4">
              {translatedText ? (
                <p className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-100">
                  {translatedText}
                </p>
              ) : (
                <p className="text-sm text-slate-400">Translation will appear here.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {!file && !extractedText && (
        <div className="mt-6">
          <EmptyState
            icon={FileText}
            title="No document uploaded"
            message="Upload a PDF, TXT, or DOCX file to extract and translate its text content. Scanned PDFs are handled with OCR."
          />
        </div>
      )}
    </div>
  );
}
