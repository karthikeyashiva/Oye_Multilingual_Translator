import { useState, useEffect } from 'react';
import { Heart, Search, Trash2 } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/Shared';
import { SpeakButton, CopyButton, IconBtn } from '@/components/Buttons';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getFavourites, removeFavourite, clearFavourites } from '@/lib/storage';
import { getLanguageName, getSpeechCode } from '@/lib/languages';
import type { FavouriteItem } from '@/lib/types';

export function FavouritesPage() {
  const { settings } = useSettings();
  const { showToast } = useToast();
  const [favourites, setFavourites] = useState<FavouriteItem[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setFavourites(getFavourites());
  }, []);

  const filtered = favourites.filter(
    (f) =>
      !search ||
      f.originalText.toLowerCase().includes(search.toLowerCase()) ||
      f.translatedText.toLowerCase().includes(search.toLowerCase())
  );

  const handleRemove = (id: string) => {
    removeFavourite(id);
    setFavourites(getFavourites());
    showToast('success', 'Removed from favourites.');
  };

  const handleClearAll = () => {
    clearFavourites();
    setFavourites([]);
    showToast('success', 'All favourites cleared.');
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Favourites"
        subtitle="Your saved translations for quick access"
        icon={Heart}
      />

      {favourites.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search favourites..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none focus:border-teal-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            />
          </div>
          <button
            onClick={handleClearAll}
            className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2.5 text-sm text-red-500 transition hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-800"
          >
            <Trash2 className="h-4 w-4" />
            Clear All
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={Heart}
          title={favourites.length === 0 ? 'No favourites yet' : 'No results found'}
          message={
            favourites.length === 0
              ? 'Save important translations by tapping the heart icon. They will appear here.'
              : 'Try adjusting your search.'
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  {getLanguageName(item.sourceLang)} → {getLanguageName(item.targetLang)}
                </span>
                <div className="flex items-center gap-1">
                  <IconBtn
                    label="Favourite"
                    active
                    variant="mint"
                    size="sm"
                    onClick={() => handleRemove(item.id)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-700/50">
                  <p className="mb-1 text-xs font-medium text-slate-400">Original</p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 line-clamp-2">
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
                  <p className="text-sm text-slate-700 dark:text-slate-200 line-clamp-2">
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
              <p className="mt-2 text-xs text-slate-400">
                {new Date(item.timestamp).toLocaleDateString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
