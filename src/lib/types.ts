export type TranslationType = 'text' | 'image' | 'document';

export interface HistoryItem {
  id: string;
  originalText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  type: TranslationType;
  timestamp: number;
  favourite: boolean;
}

export interface FavouriteItem {
  id: string;
  originalText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  timestamp: number;
}

export interface ConversationMessage {
  id: string;
  sender: 'A' | 'B';
  originalText: string;
  translatedText: string;
  speakerLang: string;
  targetLang: string;
  timestamp: number;
}

export interface ConversationSession {
  id: string;
  personALang: string;
  personBLang: string;
  messages: ConversationMessage[];
  createdAt: number;
  updatedAt: number;
}

export type AIAttachmentType = 'image' | 'audio' | 'pdf';

export interface AIAttachment {
  type: AIAttachmentType;
  name: string;
  /** data URL for preview / playback */
  dataUrl: string;
  /** extracted text (OCR / PDF text / transcription) */
  extractedText?: string;
  /** mime type of the source file */
  mimeType: string;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  attachment?: AIAttachment;
  /** true when an AI request for this message failed and can be retried */
  error?: boolean;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  defaultSourceLang: string;
  defaultTargetLang: string;
  speechRate: number;
  speechVolume: number;
  preferredVoice: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface DictionaryResult {
  word: string;
  phonetic: string;
  meanings: {
    partOfSpeech: string;
    definitions: { definition: string; example?: string }[];
    synonyms: string[];
  }[];
  sourceLang: string;
}
