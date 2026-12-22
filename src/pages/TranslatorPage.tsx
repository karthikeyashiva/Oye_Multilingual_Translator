import { useState, useCallback, useEffect, useRef } from 'react';
import { Languages, ArrowLeftRight, X, Loader2 } from 'lucide-react';
import { LanguageSelector } from '@/components/LanguageSelector';
import { IconBtn, CopyButton, SpeakButton, ShareButton } from '@/components/Buttons';
import { PageHeader, LoadingSpinner } from '@/components/Shared';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { useSpeechRecognition } from '@/lib/speech';
import { translateText, translateToMany, detectLanguageScript } from '@/lib/translate';
import { getLanguageName, getSpeechCode, LANGUAGES_WITHOUT_AUTO } from '@/lib/languages';
import { saveHistoryItem, addFavourite, getFavourites } from '@/lib/storage';
import { copyToClipboard } from '@/lib/clipboard';

interface MultiResult {
  target: string;
  text: string;
  error: string | null;
}

export function TranslatorPage() {
  const { settings } = useSettings();
  const { showToast } = useToast();
  const { isListening, error: micError, isSupported: micSupported, start, stop, setError: setMicError } = useSpeechRecognition();

  const [sourceLang, setSourceLang] = useState(settings.defaultSourceLang);
  const [targetLang, setTargetLang] = useState(settings.defaultTargetLang);
  const [inputText, setInputText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [detectedLang, setDetectedLang] = useState('');
  const [loading, setLoading] = useState(false);
  const [multiMode, setMultiMode] = useState(false);
  const [multiTargets, setMultiTargets] = useState<string[]>([settings.defaultTargetLang]);
  const [multiResults, setMultiResults] = useState<MultiResult[]>([]);
  const [favouriteIds, setFavouriteIds] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Load favourite markers
  useEffect(() => {
    const favs = getFavourites();
    setFavouriteIds(new Set(favs.map((f) => `${f.sourceLang}:${f.targetLang}:${f.originalText}`)));
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleTranslate();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        if (translatedText) {
          copyToClipboard(translatedText);
          showToast('success', 'Translation copied.');
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputText, translatedText, sourceLang, targetLang, multiMode, multiTargets]);

  const handleMicToggle = useCallback(() => {
    if (isListening) {
      stop();
      return;
    }
    if (!micSupported) {
      showToast('error', 'Voice input is not supported in this browser. You can still type.');
      return;
    }
    const speechCode = sourceLang === 'auto' ? 'en-US' : getSpeechCode(sourceLang);
    start(
      speechCode,
      (result) => {
        setInputText(result.transcript);
      },
      () => {
        // onEnd
      }
    );
  }, [isListening, micSupported, sourceLang, start, stop, showToast]);

  useEffect(() => {
    if (micError) {
      showToast('error', micError);
      setMicError(null);
    }
  }, [micError, showToast, setMicError]);

  const handleSwap = () => {
    if (sourceLang === 'auto') {
      const detected = detectedLang || detectLanguageScript(inputText);
      setSourceLang(targetLang);
      setTargetLang(detected !== 'auto' ? detected : 'en');
    } else {
      setSourceLang(targetLang);
      setTargetLang(sourceLang);
    }
    setInputText(translatedText);
    setTranslatedText(inputText);
    setMultiResults([]);
  };

  const handleTranslate = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      showToast('error', 'Please enter some text to translate.');
      return;
    }

    setLoading(true);
    setTranslatedText('');
    setMultiResults([]);

    try {
      if (multiMode && multiTargets.length > 0) {
        const results = await translateToMany(trimmed, sourceLang, multiTargets);
        setMultiResults(
          results.map((r) => ({
            target: r.target,
            text: r.result?.translatedText || '',
            error: r.error,
          }))
        );

        // Save each successful translation to history
        results.forEach((r) => {
          if (r.result) {
            saveHistoryItem({
              originalText: trimmed,
              translatedText: r.result.translatedText,
              sourceLang: r.result.detectedSource || sourceLang,
              targetLang: r.target,
              type: 'text',
            });
          }
        });

        const successCount = results.filter((r) => r.result).length;
        showToast('success', `Translated into ${successCount} language${successCount !== 1 ? 's' : ''}.`);
        if (results.some((r) => r.error)) {
          showToast('error', 'Some translations failed. See individual cards.');
        }
      } else {
        const result = await translateText(trimmed, sourceLang, targetLang);
        setTranslatedText(result.translatedText);
        setDetectedLang(result.detectedSource);
        saveHistoryItem({
          originalText: trimmed,
          translatedText: result.translatedText,
          sourceLang: result.detectedSource || sourceLang,
          targetLang,
          type: 'text',
        });
        showToast('success', 'Translation complete.');
      }
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Translation failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddFavourite = () => {
    if (!translatedText) return;
    const favourite = addFavourite({
      originalText: inputText,
      translatedText,
      sourceLang: detectedLang || sourceLang,
      targetLang,
    });
    if (favourite) {
      setFavouriteIds((previous) =>
        new Set(previous).add(`${detectedLang || sourceLang}:${targetLang}:${inputText}`)
      );
    }
    showToast('success', 'Added to favourites.');
  };

  const handleAddMultiFavourite = (result: MultiResult) => {
    if (!result.text) return;
    addFavourite({
      originalText: inputText,
      translatedText: result.text,
      sourceLang: detectedLang || sourceLang,
      targetLang: result.target,
    });
    showToast('success', `Added ${getLanguageName(result.target)} translation to favourites.`);
  };

  const handleAddTarget = (code: string) => {
    if (!multiTargets.includes(code)) {
      setMultiTargets([...multiTargets, code]);
    }
  };

  const handleRemoveTarget = (code: string) => {
    setMultiTargets(multiTargets.filter((c) => c !== code));
  };

  const charCount = inputText.length;
  const isFavourited = translatedText && favouriteIds.has(`${detectedLang || sourceLang}:${targetLang}:${inputText}`);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Translator"
        subtitle="Translate text into any language with voice input and playback"
        icon={Languages}
      />

      {/* Mode toggle */}
      <div className="mb-4 flex items-center gap-2">
        <button
          onClick={() => setMultiMode(false)}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            !multiMode
              ? 'bg-teal-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          Single Language
        </button>
        <button
          onClick={() => setMultiMode(true)}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            multiMode
              ? 'bg-teal-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          Multiple Languages
        </button>
      </div>

      {/* Language selectors + swap */}
      <div className="mb-4 flex items-end gap-2">
        <LanguageSelector
          value={sourceLang}
          onChange={setSourceLang}
          allowAuto
          label="From"
          className="flex-1"
        />
        <button
          onClick={handleSwap}
          className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mint-300 text-teal-700 transition hover:bg-mint-400"
          title="Swap languages"
          aria-label="Swap languages"
        >
          <ArrowLeftRight className="h-5 w-5" />
        </button>
        {!multiMode && (
          <LanguageSelector
            value={targetLang}
            onChange={setTargetLang}
            label="To"
            className="flex-1"
          />
        )}
      </div>

      {/* Multi-target selector */}
      {multiMode && (
        <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <label className="mb-2 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Target Languages ({multiTargets.length})
          </label>
          <div className="mb-3 flex flex-wrap gap-2">
            {multiTargets.map((code) => (
              <span
                key={code}
                className="flex items-center gap-1.5 rounded-lg bg-mint-100 px-3 py-1.5 text-sm font-medium text-teal-700 dark:bg-mint-300/20 dark:text-mint-300"
              >
                {getLanguageName(code)}
                <button
                  onClick={() => handleRemoveTarget(code)}
                  className="text-teal-500 hover:text-teal-700"
                  aria-label={`Remove ${getLanguageName(code)}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
          <select
            value=""
            onChange={(e) => e.target.value && handleAddTarget(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200"
          >
            <option value="">+ Add a language...</option>
            {LANGUAGES_WITHOUT_AUTO.filter((l) => !multiTargets.includes(l.code)).map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.nativeName})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Translation panels */}
      <div className={`grid gap-4 ${multiMode ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
        {/* Input panel */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-700">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {sourceLang === 'auto'
                ? `Auto Detect${detectedLang ? ` · ${getLanguageName(detectedLang)}` : ''}`
                : getLanguageName(sourceLang)}
            </span>
            <div className="flex items-center gap-1">
              <IconBtn
                label="Microphone"
                active={isListening}
                variant={isListening ? 'mint' : 'default'}
                onClick={handleMicToggle}
              />
              <SpeakButton
                text={inputText}
                langCode={sourceLang === 'auto' ? detectLanguageScript(inputText) : getSpeechCode(sourceLang)}
                rate={settings.speechRate}
                volume={settings.speechVolume}
                preferredVoice={settings.preferredVoice}
              />
              <CopyButton text={inputText} />
              <IconBtn
                label="Clear"
                onClick={() => {
                  setInputText('');
                  setTranslatedText('');
                  setMultiResults([]);
                  setDetectedLang('');
                }}
                disabled={!inputText}
              />
            </div>
          </div>
          <textarea
            ref={inputRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type, paste, or speak your text here..."
            className="min-h-[180px] flex-1 resize-none bg-transparent p-4 text-base text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
            maxLength={5000}
          />
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 dark:border-slate-700">
            <span className="text-xs text-slate-400">{charCount} / 5000</span>
            {isListening && (
              <span className="flex items-center gap-1.5 text-xs font-medium text-red-500">
                <span className="relative flex h-2 w-2">
                  <span className="absolute h-full w-full rounded-full bg-red-500 recording-pulse" />
                  <span className="relative h-2 w-2 rounded-full bg-red-500" />
                </span>
                Recording...
              </span>
            )}
          </div>
        </div>

        {/* Output panel — single mode */}
        {!multiMode && (
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-mint-50/40 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-700">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {getLanguageName(targetLang)}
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
                  active={!!isFavourited}
                  variant={isFavourited ? 'mint' : 'default'}
                  onClick={handleAddFavourite}
                  disabled={!translatedText}
                />
                <ShareButton
                  title={`Translation: ${getLanguageName(sourceLang)} → ${getLanguageName(targetLang)}`}
                  text={translatedText}
                />
              </div>
            </div>
            <div className="min-h-[180px] flex-1 p-4">
              {loading ? (
                <div className="flex h-full items-center justify-center">
                  <div className="flex flex-col items-center gap-2">
                    <LoadingSpinner size={28} className="text-teal-600" />
                    <span className="text-sm text-slate-400">Translating...</span>
                  </div>
                </div>
              ) : translatedText ? (
                <p className="whitespace-pre-wrap text-base text-slate-800 dark:text-slate-100">
                  {translatedText}
                </p>
              ) : (
                <div className="flex h-full items-center justify-center text-center">
                  <p className="text-sm text-slate-400">
                    Your translation will appear here.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Multi-target results */}
      {multiMode && multiResults.length > 0 && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {multiResults.map((result) => (
            <div
              key={result.target}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-700">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {getLanguageName(result.target)}
                </span>
                <div className="flex items-center gap-1">
                  <SpeakButton
                    text={result.text}
                    langCode={getSpeechCode(result.target)}
                    rate={settings.speechRate}
                    volume={settings.speechVolume}
                    preferredVoice={settings.preferredVoice}
                  />
                  <CopyButton text={result.text} />
                  <IconBtn
                    label="Favourite"
                    onClick={() => handleAddMultiFavourite(result)}
                    disabled={!result.text}
                  />
                </div>
              </div>
              <div className="min-h-[100px] p-4">
                {result.error ? (
                  <p className="text-sm text-red-500">{result.error}</p>
                ) : (
                  <p className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-100">
                    {result.text}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Translate button */}
      <div className="mt-5 flex justify-center">
        <button
          onClick={handleTranslate}
          disabled={loading || !inputText.trim()}
          className="flex items-center gap-2 rounded-xl bg-teal-600 px-8 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Translating...
            </>
          ) : (
            <>
              <Languages className="h-4 w-4" />
              Translate
            </>
          )}
        </button>
      </div>

      {/* Shortcut hint */}
      <p className="mt-4 text-center text-xs text-slate-400">
        Press <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] dark:bg-slate-700">Ctrl + Enter</kbd> to translate · <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] dark:bg-slate-700">Ctrl + Shift + C</kbd> to copy translation
      </p>
    </div>
  );
}
