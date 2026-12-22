import { useState, useEffect } from 'react';
import {
  History,
  Search,
  Trash2,
  Download,
} from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/Shared';
import { SpeakButton, CopyButton, IconBtn } from '@/components/Buttons';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import {
  getHistory,
  deleteHistoryItem,
  clearHistory,
  setHistoryFavourite,
  addFavourite,
  removeFavourite,
  getFavourites,
  exportToCsv,
} from '@/lib/storage';
import { getLanguageName, getSpeechCode } from '@/lib/languages';
import type { HistoryItem } from '@/lib/types';

export function HistoryPage() {
  const { settings } = useSettings();
  const { showToast } = useToast();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [filterLang, setFilterLang] = useState('all');

  useEffect(() => {
    setHistory(getHistory());
  }, []);

  const filtered = history.filter((item) => {
    const matchesSearch =
      !search ||
      item.originalText.toLowerCase().includes(search.toLowerCase()) ||
      item.translatedText.toLowerCase().includes(search.toLowerCase());
    const matchesFilter =
      filterLang === 'all' ||
      item.sourceLang === filterLang ||
      item.targetLang === filterLang;
    return matchesSearch && matchesFilter;
  });

  const handleDelete = (id: string) => {
    deleteHistoryItem(id);
    setHistory(getHistory());
    showToast('success', 'Translation deleted.');
  };

  const handleClearAll = () => {
    clearHistory();
    setHistory([]);
    showToast('success', 'All history cleared.');
  };

  const handleToggleFavourite = (item: HistoryItem) => {
    if (item.favourite) {
      // Remove from favourites
      const favs = getFavourites();
      const fav = favs.find(
        (f) =>
          f.originalText === item.originalText &&
          f.translatedText === item.translatedText &&
          f.targetLang === item.targetLang
      );
      if (fav) removeFavourite(fav.id);
      setHistoryFavourite(item.id, false);
    } else {
      addFavourite({
        originalText: item.originalText,
        translatedText: item.translatedText,
        sourceLang: item.sourceLang,
        targetLang: item.targetLang,
      });
      setHistoryFavourite(item.id, true);
    }
    setHistory(getHistory());
    showToast('success', item.favourite ? 'Removed from favourites.' : 'Added to favourites.');
  };

  const handleExportCsv = () => {
    if (history.length === 0) {
      showToast('error', 'No history to export.');
      return;
    }
    exportToCsv(
      history.map((h) => ({
        original: h.originalText,
        translated: h.translatedText,
        source: getLanguageName(h.sourceLang),
        target: getLanguageName(h.targetLang),
        type: h.type,
        date: new Date(h.timestamp).toLocaleString(),
      })),
      [
        { key: 'original', label: 'Original Text' },
        { key: 'translated', label: 'Translated Text' },
        { key: 'source', label: 'Source Language' },
        { key: 'target', label: 'Target Language' },
        { key: 'type', label: 'Type' },
        { key: 'date', label: 'Date' },
      ],
      'oye_translation_history.csv'
    );
    showToast('success', 'History exported as CSV.');
  };

  const handleExportTxt = () => {
    if (history.length === 0) {
      showToast('error', 'No history to export.');
      return;
    }
    const lines = history.map(
      (h) =>
        `[${new Date(h.timestamp).toLocaleString()}] ${getLanguageName(h.sourceLang)} → ${getLanguageName(h.targetLang)} (${h.type})\nOriginal: ${h.originalText}\nTranslation: ${h.translatedText}\n${'─'.repeat(50)}`
    );
    const blob = new Blob([lines.join('\n\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'oye_translation_history.txt';
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'History exported as TXT.');
  };

  const typeColors: Record<string, string> = {
    text: 'bg-teal-50 text-teal-700 dark:bg-teal-600/20 dark:text-mint-300',
    image: 'bg-mint-100 text-teal-700 dark:bg-mint-300/20 dark:text-mint-300',
    document: 'bg-sky-50 text-sky-700 dark:bg-sky-600/20 dark:text-sky-300',
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="History"
        subtitle="Browse, search, and replay your past translations"
        icon={History}
      />

      {/* Controls */}
      {history.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search translations..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none focus:border-teal-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            />
          </div>
          <select
            value={filterLang}
            onChange={(e) => setFilterLang(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">All Languages</option>
            {[...new Set(history.flatMap((h) => [h.sourceLang, h.targetLang]))].map((code) => (
              <option key={code} value={code}>
                {getLanguageName(code)}
              </option>
            ))}
          </select>
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
            title="Export as CSV"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
          <button
            onClick={handleExportTxt}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
            title="Export as TXT"
          >
            <Download className="h-4 w-4" />
            TXT
          </button>
          <button
            onClick={handleClearAll}
            className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2.5 text-sm text-red-500 transition hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-800"
          >
            <Trash2 className="h-4 w-4" />
            Clear All
          </button>
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title={history.length === 0 ? 'No translations yet' : 'No results found'}
          message={
            history.length === 0
              ? 'Your translations will appear here once you start using the app.'
              : 'Try adjusting your search or filter.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
            >
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`rounded-lg px-2 py-0.5 text-xs font-medium ${typeColors[item.type] || typeColors.text}`}>
                    {item.type}
                  </span>
                  <span className="text-xs text-slate-400">
                    {getLanguageName(item.sourceLang)} → {getLanguageName(item.targetLang)}
                  </span>
                  <span className="text-xs text-slate-400">
                    · {new Date(item.timestamp).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <IconBtn
                    label="Favourite"
                    active={item.favourite}
                    variant={item.favourite ? 'mint' : 'default'}
                    size="sm"
                    onClick={() => handleToggleFavourite(item)}
                  />
                  <IconBtn
                    label="Clear"
                    size="sm"
                    variant="danger"
                    onClick={() => handleDelete(item.id)}
                  />
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-700/50">
                  <p className="mb-1 text-xs font-medium text-slate-400">Original</p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 line-clamp-3">
                    {item.originalText}
                  </p>
                  <div className="mt-2 flex items-center gap-1">
                    <SpeakButton
                      text={item.originalText}
                      langCode={getSpeechCode(item.sourceLang)}
                      rate={settings.speechRate}
                      volume={settings.speechVolume}
                      preferredVoice={settings.preferredVoice}
                    />
                    <CopyButton text={item.originalText} />
                  </div>
                </div>
                <div className="rounded-lg bg-mint-50 p-3 dark:bg-slate-700/50">
                  <p className="mb-1 text-xs font-medium text-slate-400">Translation</p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 line-clamp-3">
                    {item.translatedText}
                  </p>
                  <div className="mt-2 flex items-center gap-1">
                    <SpeakButton
                      text={item.translatedText}
                      langCode={getSpeechCode(item.targetLang)}
                      rate={settings.speechRate}
                      volume={settings.speechVolume}
                      preferredVoice={settings.preferredVoice}
                    />
                    <CopyButton text={item.translatedText} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
