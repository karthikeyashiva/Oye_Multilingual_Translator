import { useState } from 'react';
import { BookOpen, Search, Volume2, Copy, Loader2 } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/Shared';
import { useToast } from '@/context/ToastContext';
import { lookupWord } from '@/lib/dictionary';
import { translateText } from '@/lib/translate';
import { getSpeechCode } from '@/lib/languages';
import { copyToClipboard } from '@/lib/clipboard';
import type { DictionaryResult } from '@/lib/types';
import { LanguageSelector } from '@/components/LanguageSelector';

export function DictionaryPage() {
  const { showToast } = useToast();
  const [word, setWord] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DictionaryResult | null>(null);
  const [error, setError] = useState('');
  const [translation, setTranslation] = useState('');
  const [translateLang, setTranslateLang] = useState('te');
  const [translating, setTranslating] = useState(false);

  const handleSearch = async () => {
    const trimmed = word.trim();
    if (!trimmed) {
      showToast('error', 'Please enter a word to look up.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    setTranslation('');
    try {
      const res = await lookupWord(trimmed);
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleTranslateWord = async () => {
    if (!result) return;
    setTranslating(true);
    try {
      const res = await translateText(result.word, 'en', translateLang);
      setTranslation(res.translatedText);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  };

  const handleSpeak = async (text: string, lang: string) => {
    if (!text) return;
    const { speak } = await import('@/lib/speech');
    speak(text, lang);
  };

  const handleCopy = async (text: string) => {
    const ok = await copyToClipboard(text);
    showToast(ok ? 'success' : 'error', ok ? 'Copied.' : 'Failed to copy.');
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Dictionary"
        subtitle="Look up word meanings, synonyms, examples, and pronunciation"
        icon={BookOpen}
      />

      {/* Search */}
      <div className="mb-6 flex items-end gap-2">
        <div className="flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Search word
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Enter an English word..."
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-800 outline-none focus:border-teal-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
        <button
          onClick={handleSearch}
          disabled={loading}
          className="flex h-12 items-center gap-2 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Search
        </button>
      </div>

      {/* Results */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        </div>
      )}

      {error && !loading && (
        <EmptyState icon={BookOpen} title="No results" message={error} />
      )}

      {!loading && !result && !error && (
        <EmptyState
          icon={BookOpen}
          title="Search for a word"
          message="Enter any English word to see its definitions, synonyms, examples, and pronunciation."
        />
      )}

      {result && !loading && (
        <div className="space-y-4">
          {/* Word header */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                  {result.word}
                </h2>
                {result.phonetic && (
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {result.phonetic}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleSpeak(result.word, 'en-US')}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint-300 text-teal-700 transition hover:bg-mint-400"
                  title="Pronounce word"
                  aria-label="Pronounce word"
                >
                  <Volume2 className="h-5 w-5" />
                </button>
                <button
                  onClick={() => handleCopy(result.word)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300"
                  title="Copy word"
                  aria-label="Copy word"
                >
                  <Copy className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Meanings */}
          {result.meanings.map((meaning, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
            >
              <span className="inline-block rounded-lg bg-mint-100 px-2.5 py-1 text-xs font-semibold text-teal-700 dark:bg-mint-300/20 dark:text-mint-300">
                {meaning.partOfSpeech}
              </span>
              <div className="mt-3 space-y-3">
                {meaning.definitions.map((def, dIdx) => (
                  <div key={dIdx} className="border-l-2 border-slate-100 pl-3 dark:border-slate-700">
                    <p className="text-sm text-slate-800 dark:text-slate-100">
                      <span className="font-medium">{dIdx + 1}.</span> {def.definition}
                    </p>
                    {def.example && (
                      <p className="mt-1 text-sm italic text-slate-500 dark:text-slate-400">
                        "{def.example}"
                      </p>
                    )}
                  </div>
                ))}
              </div>
              {meaning.synonyms.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">Synonyms:</span>
                  {meaning.synonyms.map((syn) => (
                    <button
                      key={syn}
                      onClick={() => {
                        setWord(syn);
                        handleSearch();
                      }}
                      className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-600 transition hover:bg-mint-100 hover:text-teal-700 dark:bg-slate-700 dark:text-slate-300"
                    >
                      {syn}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {/* Translation */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <h3 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Translate "{result.word}" into
            </h3>
            <div className="flex items-end gap-2">
              <LanguageSelector
                value={translateLang}
                onChange={setTranslateLang}
                className="flex-1"
              />
              <button
                onClick={handleTranslateWord}
                disabled={translating}
                className="flex h-11 items-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
              >
                {translating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Translate
              </button>
            </div>
            {translation && (
              <div className="mt-3 flex items-center justify-between rounded-xl bg-mint-50 px-4 py-3 dark:bg-slate-700">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {translation}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleSpeak(translation, getSpeechCode(translateLang))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-600"
                    title="Listen"
                    aria-label="Listen to translation"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleCopy(translation)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-600"
                    title="Copy"
                    aria-label="Copy translation"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
