import { useState, useRef } from 'react';
import {
  Image as ImageIcon,
  Upload,
  Camera,
  X,
  Loader2,
  Languages,
} from 'lucide-react';
import { LanguageSelector } from '@/components/LanguageSelector';
import { CopyButton, SpeakButton, IconBtn } from '@/components/Buttons';
import { PageHeader, EmptyState } from '@/components/Shared';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { extractTextFromImage } from '@/lib/ocr';
import { translateText, detectLanguageScript } from '@/lib/translate';
import { getLanguageName, getSpeechCode } from '@/lib/languages';
import { saveHistoryItem, addFavourite } from '@/lib/storage';

export function ImageTranslationPage() {
  const { settings } = useSettings();
  const { showToast } = useToast();
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState(settings.defaultTargetLang);
  const [extractedText, setExtractedText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [detectedLang, setDetectedLang] = useState('');
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatus, setOcrStatus] = useState('');
  const [processing, setProcessing] = useState(false);
  const [translating, setTranslating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('error', 'Please select an image file (JPG, PNG, or WEBP).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('error', 'Image must be under 10MB.');
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    setExtractedText('');
    setTranslatedText('');
    setDetectedLang('');
    setOcrProgress(0);
  };

  const handleClearImage = () => {
    setImagePreview(null);
    setImageFile(null);
    setExtractedText('');
    setTranslatedText('');
    setDetectedLang('');
    setOcrProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleExtractAndTranslate = async () => {
    if (!imageFile) return;
    setProcessing(true);
    setExtractedText('');
    setTranslatedText('');
    setOcrProgress(0);
    setOcrStatus('Initializing...');

    try {
      const ocrLang = sourceLang === 'auto' ? 'eng' : sourceLang;
      const text = await extractTextFromImage(imageFile, ocrLang, (p) => {
        setOcrStatus(p.status);
        setOcrProgress(Math.round(p.progress * 100));
      });

      if (!text) {
        showToast('error', 'No text was found in the image. Try a clearer image or different language.');
        setProcessing(false);
        return;
      }

      setExtractedText(text);
      const detected = sourceLang === 'auto' ? detectLanguageScript(text) : sourceLang;
      setDetectedLang(detected);
      showToast('success', `Extracted ${text.length} characters of text.`);

      // Now translate
      setTranslating(true);
      const result = await translateText(text, detected, targetLang);
      setTranslatedText(result.translatedText);

      saveHistoryItem({
        originalText: text,
        translatedText: result.translatedText,
        sourceLang: detected,
        targetLang,
        type: 'image',
      });
      showToast('success', 'Text extracted and translated.');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'OCR failed. Please try again.');
    } finally {
      setProcessing(false);
      setTranslating(false);
    }
  };

  const handleAddFavourite = () => {
    if (!extractedText || !translatedText) return;
    addFavourite({
      originalText: extractedText,
      translatedText,
      sourceLang: detectedLang || sourceLang,
      targetLang,
    });
    showToast('success', 'Added to favourites.');
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Image Translation"
        subtitle="Upload an image, extract text with OCR, and translate it"
        icon={ImageIcon}
      />

      {/* Upload area */}
      {!imagePreview && (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 dark:border-slate-600 dark:bg-slate-800">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-mint-100 dark:bg-mint-300/20">
              <ImageIcon className="h-8 w-8 text-teal-600 dark:text-mint-300" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-700 dark:text-slate-200">
                Upload an image
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Supports JPG, PNG, and WEBP up to 10MB
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
              >
                <Upload className="h-4 w-4" />
                Choose File
              </button>
              <button
                onClick={() => cameraInputRef.current?.click()}
                className="flex items-center gap-2 rounded-xl bg-mint-300 px-5 py-2.5 text-sm font-semibold text-teal-700 transition hover:bg-mint-400"
              >
                <Camera className="h-4 w-4" />
                Use Camera
              </button>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelect}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      )}

      {/* Image preview */}
      {imagePreview && (
        <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="relative">
            <img
              src={imagePreview}
              alt="Uploaded for translation"
              className="max-h-80 w-full rounded-xl object-contain"
            />
            <button
              onClick={handleClearImage}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-black/70"
              title="Remove image"
              aria-label="Remove image"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Language selectors */}
      {imagePreview && (
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LanguageSelector
            value={sourceLang}
            onChange={setSourceLang}
            allowAuto
            label="Image language (for OCR)"
          />
          <LanguageSelector
            value={targetLang}
            onChange={setTargetLang}
            label="Translate to"
          />
        </div>
      )}

      {/* Action button */}
      {imagePreview && (
        <div className="mb-6 flex justify-center">
          <button
            onClick={handleExtractAndTranslate}
            disabled={processing}
            className="flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-teal-700 disabled:opacity-50"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {translating ? 'Translating...' : 'Extracting text...'}
              </>
            ) : (
              <>
                <Languages className="h-4 w-4" />
                Extract & Translate
              </>
            )}
          </button>
        </div>
      )}

      {/* Progress */}
      {processing && ocrProgress > 0 && !translating && (
        <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-slate-600 dark:text-slate-300 capitalize">
              {ocrStatus.replace(/_/g, ' ')}
            </span>
            <span className="font-medium text-teal-600">{ocrProgress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-300"
              style={{ width: `${ocrProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Results */}
      {extractedText && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Extracted text */}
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
              <div className="flex items-center gap-1">
                <SpeakButton
                  text={extractedText}
                  langCode={getSpeechCode(detectedLang || 'en')}
                  rate={settings.speechRate}
                  volume={settings.speechVolume}
                  preferredVoice={settings.preferredVoice}
                />
                <CopyButton text={extractedText} />
              </div>
            </div>
            <div className="p-4">
              <p className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-100">
                {extractedText}
              </p>
            </div>
          </div>

          {/* Translated text */}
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
                <IconBtn
                  label="Favourite"
                  onClick={handleAddFavourite}
                  disabled={!translatedText}
                />
              </div>
            </div>
            <div className="p-4">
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

      {!imagePreview && !extractedText && (
        <div className="mt-6">
          <EmptyState
            icon={ImageIcon}
            title="No image uploaded"
            message="Upload an image containing text, select the languages, and click Extract & Translate."
          />
        </div>
      )}
    </div>
  );
}
