import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { LANGUAGES_WITHOUT_AUTO, LANGUAGES, getLanguage } from '@/lib/languages';

interface LanguageSelectorProps {
  value: string;
  onChange: (code: string) => void;
  allowAuto?: boolean;
  label?: string;
  className?: string;
}

export function LanguageSelector({
  value,
  onChange,
  allowAuto = false,
  label,
  className = '',
}: LanguageSelectorProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  const list = allowAuto ? LANGUAGES : LANGUAGES_WITHOUT_AUTO;
  const filtered = list.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.nativeName.toLowerCase().includes(search.toLowerCase())
  );

  const current = getLanguage(value);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className={`relative ${className}`} ref={ref}>
      {label && (
        <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </label>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:border-teal-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 truncate">
          {current ? (
            <>
              <span className="truncate">{current.name}</span>
              {current.nativeName !== current.name && (
                <span className="text-xs text-slate-400">{current.nativeName}</span>
              )}
            </>
          ) : (
            value
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 max-h-72 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-600 dark:bg-slate-800">
          <div className="border-b border-slate-100 p-2 dark:border-slate-700">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search language..."
              className="w-full rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-teal-400 dark:bg-slate-700 dark:text-slate-200"
              autoFocus
            />
          </div>
          <div className="max-h-56 overflow-y-auto">
            {filtered.length === 0 && (
              <p className="px-3 py-3 text-sm text-slate-400">No languages found.</p>
            )}
            {filtered.map((lang) => (
              <button
                key={lang.code}
                onClick={() => {
                  onChange(lang.code);
                  setOpen(false);
                  setSearch('');
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-sm transition hover:bg-slate-50 dark:hover:bg-slate-700 ${
                  value === lang.code
                    ? 'bg-mint-50 font-medium text-teal-700 dark:bg-slate-700 dark:text-mint-300'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
                role="option"
                aria-selected={value === lang.code}
              >
                <span className="flex items-center gap-2">
                  <span>{lang.name}</span>
                  {lang.nativeName !== lang.name && (
                    <span className="text-xs text-slate-400">{lang.nativeName}</span>
                  )}
                </span>
                {value === lang.code && <Check className="h-4 w-4 text-teal-600" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
