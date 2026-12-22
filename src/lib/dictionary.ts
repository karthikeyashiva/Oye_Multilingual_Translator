import type { DictionaryResult } from './types';

interface DictionaryPhonetic {
  text?: string;
}

interface DictionaryEntry {
  word?: string;
  phonetic?: string;
  phonetics?: DictionaryPhonetic[];
  meanings?: {
    partOfSpeech?: string;
    definitions?: { definition?: string; example?: string }[];
    synonyms?: string[];
  }[];
}

export async function lookupWord(word: string): Promise<DictionaryResult> {
  const trimmed = word.trim();
  if (!trimmed) throw new Error('Please enter a word to look up.');

  const response = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(trimmed.toLowerCase())}`
  );

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`No definition found for "${trimmed}".`);
    }
    throw new Error('Dictionary lookup failed. Please try again.');
  }

  const data = await response.json();
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`No definition found for "${trimmed}".`);
  }

  const entry = data[0] as DictionaryEntry;
  const meanings = (entry.meanings || []).map((m) => ({
    partOfSpeech: m.partOfSpeech || '',
    definitions: (m.definitions || []).slice(0, 5).map((d) => ({
      definition: d.definition || '',
      example: d.example,
    })),
    synonyms: (m.synonyms || []).slice(0, 5),
  }));

  const phonetic =
    entry.phonetic ||
    (entry.phonetics || []).find((p) => p.text)?.text ||
    '';

  return {
    word: entry.word || trimmed,
    phonetic,
    meanings,
    sourceLang: 'en',
  };
}
