import { Globe, MessageCircle } from 'lucide-react';

export function Logo({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`relative flex items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-teal-700 shadow-md ${className}`}
      style={{ width: size, height: size }}
      aria-label="oye! logo"
    >
      <Globe
        className="text-mint-300"
        style={{ width: size * 0.55, height: size * 0.55 }}
        strokeWidth={1.8}
      />
      <MessageCircle
        className="absolute text-white"
        style={{
          width: size * 0.38,
          height: size * 0.38,
          bottom: size * 0.08,
          right: size * 0.08,
        }}
        strokeWidth={2.2}
        fill="rgba(143, 227, 207, 0.3)"
      />
    </div>
  );
}

export function LogoWithText({ size = 40 }: { size?: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <Logo size={size} />
      <div className="flex flex-col leading-tight">
        <span className="text-lg font-bold text-teal-600 dark:text-mint-300">
          oye!<span className="ml-0.5">🤗</span>
        </span>
        <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Smart Translator
        </span>
      </div>
    </div>
  );
}
