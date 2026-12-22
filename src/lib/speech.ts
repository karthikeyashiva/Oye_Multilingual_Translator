import { useCallback, useEffect, useRef, useState } from 'react';

// ---- Speech Synthesis (Text-to-Speech) ----

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function pauseSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

export function resumeSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}

export function isSpeaking(): boolean {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return window.speechSynthesis.speaking;
  }
  return false;
}

function pickVoice(langCode: string, preferredVoiceName?: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  if (preferredVoiceName) {
    const preferred = voices.find((v) => v.name === preferredVoiceName);
    if (preferred) return preferred;
  }

  const langPrefix = langCode.split('-')[0].toLowerCase();

  let voice = voices.find((v) => v.lang.toLowerCase() === langCode.toLowerCase());
  if (voice) return voice;

  voice = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
  if (voice) return voice;

  return null;
}

export function speak(
  text: string,
  langCode: string,
  opts?: { rate?: number; volume?: number; preferredVoice?: string }
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    if (!text.trim()) {
      resolve();
      return;
    }

    stopSpeaking();

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(langCode, opts?.preferredVoice);

    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = langCode;
    }

    utterance.rate = opts?.rate ?? 1;
    utterance.volume = opts?.volume ?? 1;

    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();

    window.speechSynthesis.speak(utterance);
  });
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const update = () => setVoices(window.speechSynthesis.getVoices());
    update();
    window.speechSynthesis.addEventListener('voiceschanged', update);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);

  return voices;
}

// ---- Speech Recognition (Voice Input) ----

type SpeechRecognitionResult = {
  transcript: string;
  isFinal: boolean;
};

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: { isFinal: boolean; 0: { transcript: string } }[];
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export function useSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onResultRef = useRef<((result: SpeechRecognitionResult) => void) | null>(null);
  const onEndRef = useRef<(() => void) | null>(null);

  const isSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const start = useCallback(
    (langCode: string, onResult: (result: SpeechRecognitionResult) => void, onEnd?: () => void) => {
      if (!isSupported) {
        setError('Speech recognition is not supported in this browser.');
        return;
      }

      const Ctor =
        ((window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as SpeechRecognitionConstructor;
      const recognition = new Ctor();
      recognition.lang = langCode || 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognitionRef.current = recognition;
      onResultRef.current = onResult;
      onEndRef.current = onEnd || null;
      setError(null);

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let transcript = '';
        let isFinal = false;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
          if (event.results[i].isFinal) isFinal = true;
        }
        if (onResultRef.current) {
          onResultRef.current({ transcript, isFinal });
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError('Microphone access denied. Please allow microphone permissions.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Please try again.');
        } else if (event.error === 'network') {
          setError('Speech recognition network error. Please check your connection.');
        } else {
          setError(`Speech recognition error: ${event.error}`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        if (onEndRef.current) onEndRef.current();
      };

      try {
        recognition.start();
        setIsListening(true);
      } catch {
        setError('Could not start speech recognition. Please try again.');
      }
    },
    [isSupported]
  );

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }
  }, []);

  return { isListening, error, isSupported, start, stop, setError };
}
