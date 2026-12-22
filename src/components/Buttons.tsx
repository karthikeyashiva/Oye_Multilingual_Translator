import { Volume2, VolumeX, Mic, Copy, Heart, Share2, X, Send, ArrowLeftRight, MicOff } from 'lucide-react';
import { useState, useEffect } from 'react';
import { copyToClipboard, shareContent } from '@/lib/clipboard';
import { useToast } from '@/context/ToastContext';

interface IconBtnProps {
  onClick: () => void;
  label: string;
  active?: boolean;
  disabled?: boolean;
  variant?: 'default' | 'primary' | 'mint' | 'danger';
  size?: 'sm' | 'md';
  className?: string;
}

export function IconBtn({
  onClick,
  label,
  active,
  disabled,
  variant = 'default',
  size = 'md',
  className = '',
}: IconBtnProps) {
  const sizes = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
  };
  const variants = {
    default:
      'text-slate-500 hover:bg-slate-100 hover:text-teal-600 dark:text-slate-400 dark:hover:bg-slate-700',
    primary: 'text-white bg-teal-600 hover:bg-teal-700 shadow-sm',
    mint: 'text-teal-700 bg-mint-300 hover:bg-mint-400',
    danger: 'text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20',
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`flex items-center justify-center rounded-xl transition-all disabled:cursor-not-allowed disabled:opacity-40 ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {label === 'Listen' && active ? <VolumeX className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} /> : null}
      {label === 'Listen' && !active ? <Volume2 className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} /> : null}
      {label === 'Microphone' && active ? <MicOff className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} /> : null}
      {label === 'Microphone' && !active ? <Mic className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} /> : null}
      {label === 'Copy' && <Copy className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />}
      {label === 'Favourite' && <Heart className={`${size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} ${active ? 'fill-current' : ''}`} />}
      {label === 'Share' && <Share2 className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />}
      {label === 'Clear' && <X className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />}
      {label === 'Send' && <Send className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />}
      {label === 'Swap' && <ArrowLeftRight className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />}
    </button>
  );
}

export function CopyButton({ text, size = 'sm' }: { text: string; size?: 'sm' | 'md' }) {
  const { showToast } = useToast();
  return (
    <IconBtn
      label="Copy"
      size={size}
      onClick={async () => {
        const ok = await copyToClipboard(text);
        showToast(ok ? 'success' : 'error', ok ? 'Copied to clipboard.' : 'Failed to copy.');
      }}
      disabled={!text}
    />
  );
}

export function SpeakButton({
  text,
  langCode,
  rate,
  volume,
  preferredVoice,
  size = 'sm',
}: {
  text: string;
  langCode: string;
  rate?: number;
  volume?: number;
  preferredVoice?: string;
  size?: 'sm' | 'md';
}) {
  const [speaking, setSpeaking] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    const interval = setInterval(() => {
      if (!window.speechSynthesis?.speaking) {
        setSpeaking(false);
      }
    }, 200);
    return () => clearInterval(interval);
  }, []);

  return (
    <IconBtn
      label="Listen"
      size={size}
      active={speaking}
      variant={speaking ? 'mint' : 'default'}
      disabled={!text}
      onClick={async () => {
        if (speaking) {
          window.speechSynthesis?.cancel();
          setSpeaking(false);
          return;
        }
        const { speak } = await import('@/lib/speech');
        const supported = 'speechSynthesis' in window;
        if (!supported) {
          showToast('error', 'Text-to-speech is not supported in this browser.');
          return;
        }
        setSpeaking(true);
        speak(text, langCode, { rate, volume, preferredVoice }).then(() => {
          setSpeaking(false);
        });
        // Check if no voice was available
        const voices = window.speechSynthesis?.getVoices() || [];
        const langPrefix = langCode.split('-')[0].toLowerCase();
        const hasVoice = voices.some((v) => v.lang.toLowerCase().startsWith(langPrefix));
        if (voices.length > 0 && !hasVoice) {
          showToast('info', `No voice installed for this language. The text may not be pronounced correctly.`);
        }
      }}
    />
  );
}

export function ShareButton({ title, text, size = 'sm' }: { title: string; text: string; size?: 'sm' | 'md' }) {
  const { showToast } = useToast();
  return (
    <IconBtn
      label="Share"
      size={size}
      disabled={!text}
      onClick={async () => {
        const ok = await shareContent(title, text);
        showToast(ok ? 'success' : 'error', ok ? 'Shared successfully.' : 'Sharing failed.');
      }}
    />
  );
}
