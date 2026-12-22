import { useState, useEffect } from 'react';
import {
  Settings,
  Sun,
  Moon,
  Trash2,
  Volume2,
  Info,
  Database,
} from 'lucide-react';
import { PageHeader } from '@/components/Shared';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { useVoices } from '@/lib/speech';
import { LanguageSelector } from '@/components/LanguageSelector';
import {
  clearHistory,
  clearFavourites,
  clearConversations,
  getHistory,
  getFavourites,
  getConversations,
} from '@/lib/storage';

export function SettingsPage() {
  const { settings, updateSettings } = useSettings();
  const { showToast } = useToast();
  const voices = useVoices();
  const [stats, setStats] = useState({ history: 0, favourites: 0, conversations: 0 });

  useEffect(() => {
    setStats({
      history: getHistory().length,
      favourites: getFavourites().length,
      conversations: getConversations().length,
    });
  }, []);

  const handleClearHistory = () => {
    clearHistory();
    setStats((s) => ({ ...s, history: 0 }));
    showToast('success', 'Translation history cleared.');
  };

  const handleClearConversations = () => {
    clearConversations();
    setStats((s) => ({ ...s, conversations: 0 }));
    showToast('success', 'Conversation history cleared.');
  };

  const handleClearFavourites = () => {
    clearFavourites();
    setStats((s) => ({ ...s, favourites: 0 }));
    showToast('success', 'Favourites cleared.');
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Settings"
        subtitle="Customize your experience and manage your data"
        icon={Settings}
      />

      <div className="space-y-4">
        {/* Appearance */}
        <Section title="Appearance">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-700 dark:text-slate-200">Theme</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => updateSettings({ theme: 'light' })}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  settings.theme === 'light'
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                <Sun className="h-4 w-4" />
                Light
              </button>
              <button
                onClick={() => updateSettings({ theme: 'dark' })}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  settings.theme === 'dark'
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                <Moon className="h-4 w-4" />
                Dark
              </button>
            </div>
          </div>
        </Section>

        {/* Default languages */}
        <Section title="Default Languages">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <LanguageSelector
              value={settings.defaultSourceLang}
              onChange={(v) => updateSettings({ defaultSourceLang: v })}
              allowAuto
              label="Default source language"
            />
            <LanguageSelector
              value={settings.defaultTargetLang}
              onChange={(v) => updateSettings({ defaultTargetLang: v })}
              label="Default target language"
            />
          </div>
        </Section>

        {/* Speech settings */}
        <Section title="Speech Settings" icon={Volume2}>
          <div className="space-y-4">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-sm text-slate-700 dark:text-slate-200">Speech Rate</label>
                <span className="text-xs font-medium text-teal-600">
                  {settings.speechRate.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={settings.speechRate}
                onChange={(e) => updateSettings({ speechRate: parseFloat(e.target.value) })}
                className="w-full accent-teal-600"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-sm text-slate-700 dark:text-slate-200">Speech Volume</label>
                <span className="text-xs font-medium text-teal-600">
                  {Math.round(settings.speechVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={settings.speechVolume}
                onChange={(e) => updateSettings({ speechVolume: parseFloat(e.target.value) })}
                className="w-full accent-teal-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-slate-700 dark:text-slate-200">
                Preferred Voice
              </label>
              <select
                value={settings.preferredVoice}
                onChange={(e) => updateSettings({ preferredVoice: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200"
              >
                <option value="">System default</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
              {voices.length === 0 && (
                <p className="mt-1 text-xs text-slate-400">
                  No voices detected. Your browser may not support text-to-speech or voices may load later.
                </p>
              )}
            </div>
          </div>
        </Section>

        {/* Data management */}
        <Section title="Data Management" icon={Database}>
          <div className="space-y-3">
            <DataRow
              label="Translation History"
              count={stats.history}
              onClear={handleClearHistory}
            />
            <DataRow
              label="Conversation History"
              count={stats.conversations}
              onClear={handleClearConversations}
            />
            <DataRow
              label="Favourites"
              count={stats.favourites}
              onClear={handleClearFavourites}
            />
          </div>
          <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-700/50 dark:text-slate-400">
            Data is stored locally in your browser. It will not sync between devices unless cloud storage is configured.
          </p>
        </Section>

        {/* About */}
        <Section title="About" icon={Info}>
          <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <div className="flex justify-between">
              <span>Application</span>
              <span className="font-medium">oye!🤗 Smart Translator</span>
            </div>
            <div className="flex justify-between">
              <span>Tagline</span>
              <span className="font-medium">Every Language. One Connection.</span>
            </div>
            <div className="flex justify-between">
              <span>Translation Engine</span>
              <span className="font-medium">Google Translate + MyMemory</span>
            </div>
            <div className="flex justify-between">
              <span>OCR Engine</span>
              <span className="font-medium">Tesseract.js</span>
            </div>
            <div className="flex justify-between">
              <span>AI Assistant</span>
              <span className="font-medium">Pollinations AI + OpenAI</span>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon?: typeof Settings;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
      <h3 className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-800 dark:text-slate-100">
        {Icon && <Icon className="h-5 w-5 text-teal-600 dark:text-mint-300" />}
        {title}
      </h3>
      {children}
    </div>
  );
}

function DataRow({
  label,
  count,
  onClear,
}: {
  label: string;
  count: number;
  onClear: () => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 dark:bg-slate-700/50">
      <div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</p>
        <p className="text-xs text-slate-400">{count} item{count !== 1 ? 's' : ''}</p>
      </div>
      <button
        onClick={onClear}
        disabled={count === 0}
        className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-500 transition hover:bg-red-50 disabled:opacity-40 dark:border-red-900/50"
      >
        <Trash2 className="h-3.5 w-3.5" />
        Clear
      </button>
    </div>
  );
}
