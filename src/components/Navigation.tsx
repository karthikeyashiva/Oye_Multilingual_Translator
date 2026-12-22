import { useEffect, useState } from 'react';
import {
  House,
  Languages,
  MessagesSquare,
  Sparkles,
  BookOpen,
  History,
  Heart,
  Settings,
  Image,
  FileText,
  Menu,
  X,
} from 'lucide-react';
import { LogoWithText } from './Logo';

export type NavSection =
  | 'home'
  | 'translator'
  | 'conversation'
  | 'image'
  | 'document'
  | 'ai'
  | 'dictionary'
  | 'history'
  | 'favourites'
  | 'settings';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof House;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'translator', label: 'Translator', icon: Languages },
  { id: 'conversation', label: 'Conversation', icon: MessagesSquare },
  { id: 'image', label: 'Image Translate', icon: Image },
  { id: 'document', label: 'Document', icon: FileText },
  { id: 'ai', label: 'AI Assistant', icon: Sparkles },
  { id: 'dictionary', label: 'Dictionary', icon: BookOpen },
  { id: 'history', label: 'History', icon: History },
  { id: 'favourites', label: 'Favourites', icon: Heart },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface NavigationProps {
  active: NavSection;
  onNavigate: (section: NavSection) => void;
}

export function Navigation({ active, onNavigate }: NavigationProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile menu when section changes
  useEffect(() => {
    setMobileOpen(false);
  }, [active]);

  const handleNav = (section: NavSection) => {
    onNavigate(section);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 lg:flex">
        <div className="flex items-center px-5 py-5">
          <LogoWithText size={40} />
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`h-5 w-5 ${isActive ? 'text-mint-300' : ''}`}
                  strokeWidth={2}
                />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="border-t border-slate-200 px-5 py-3 dark:border-slate-700">
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Every Language. One Connection.
          </p>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="fixed left-0 right-0 top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900 lg:hidden">
        <LogoWithText size={36} />
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile dropdown menu */}
      {mobileOpen && (
        <div className="fixed inset-0 top-[57px] z-20 lg:hidden">
          <div
            className="absolute inset-0 bg-black/30"
            onClick={() => setMobileOpen(false)}
          />
          <nav className="absolute left-0 right-0 max-h-[calc(100vh-57px)] overflow-y-auto border-b border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900 animate-slide-down">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = active === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className={`h-5 w-5 ${isActive ? 'text-mint-300' : ''}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </>
  );
}
