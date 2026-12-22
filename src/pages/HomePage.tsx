import {
  Languages,
  MessagesSquare,
  Image as ImageIcon,
  Sparkles,
  BookOpen,
  History,
  Heart,
  ArrowRight,
  Globe,
} from 'lucide-react';
import type { NavSection } from '@/components/Navigation';
import { Logo } from '@/components/Logo';

interface HomePageProps {
  onNavigate: (section: NavSection) => void;
}

const FEATURES: {
  id: NavSection;
  title: string;
  desc: string;
  icon: typeof Languages;
  color: string;
}[] = [
  { id: 'translator', title: 'Text Translator', desc: 'Translate text into 30+ languages with voice input and playback.', icon: Languages, color: 'bg-teal-600' },
  { id: 'conversation', title: 'Live Conversation', desc: 'Two-person real-time translation for face-to-face communication.', icon: MessagesSquare, color: 'bg-mint-400' },
  { id: 'image', title: 'Image Translation', desc: 'Upload images and translate text extracted via OCR.', icon: ImageIcon, color: 'bg-teal-500' },
  { id: 'ai', title: 'AI Assistant', desc: 'Get grammar help, natural translations, and language guidance.', icon: Sparkles, color: 'bg-mint-500' },
  { id: 'dictionary', title: 'Dictionary', desc: 'Look up word meanings, synonyms, examples, and pronunciation.', icon: BookOpen, color: 'bg-teal-400' },
  { id: 'history', title: 'History', desc: 'Browse, search, and replay your past translations.', icon: History, color: 'bg-mint-400' },
  { id: 'favourites', title: 'Favourites', desc: 'Save your most important translations for quick access.', icon: Heart, color: 'bg-teal-500' },
];

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <div className="mx-auto max-w-5xl">
      {/* Hero */}
      <section className="mb-10 overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-teal-700 to-teal-800 px-6 py-12 text-center shadow-lg sm:px-10 sm:py-16">
        <div className="mb-6 flex justify-center">
          <Logo size={72} />
        </div>
        <h1 className="mb-3 text-3xl font-bold text-white sm:text-4xl md:text-5xl">
          oye!🤗
        </h1>
        <p className="mb-2 text-lg font-medium text-mint-300 sm:text-xl">
          Smart Language Translator
        </p>
        <p className="mb-8 text-sm text-teal-100 sm:text-base">
          Every Language. One Connection.
        </p>
        <button
          onClick={() => onNavigate('translator')}
          className="inline-flex items-center gap-2 rounded-xl bg-mint-300 px-6 py-3 text-sm font-semibold text-teal-700 shadow-md transition hover:bg-mint-400 hover:shadow-lg"
        >
          Start Translating
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      {/* Stats */}
      <div className="mb-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Languages', value: '30+' },
          { label: 'Features', value: '7' },
          { label: 'Voice Input', value: 'Yes' },
          { label: 'OCR', value: 'Yes' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <p className="text-2xl font-bold text-teal-600 dark:text-mint-300">{stat.value}</p>
            <p className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      {/* Feature cards */}
      <h2 className="mb-4 text-lg font-bold text-slate-800 dark:text-slate-100">
        What can you do?
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <button
              key={feature.id}
              onClick={() => onNavigate(feature.id)}
              className="group flex flex-col items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all hover:border-teal-400 hover:shadow-md dark:border-slate-700 dark:bg-slate-800 dark:hover:border-mint-400"
            >
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${feature.color} text-white shadow-sm`}>
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                {feature.title}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">{feature.desc}</p>
              <span className="mt-auto flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-mint-300">
                Open
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="mt-10 flex items-center justify-center gap-2 text-sm text-slate-400">
        <Globe className="h-4 w-4" />
        <span>Powered by Google Translate, Web Speech API & Tesseract OCR</span>
      </div>
    </div>
  );
}
