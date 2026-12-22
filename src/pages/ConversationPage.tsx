import { useState, useCallback, useEffect, useRef } from 'react';
import { MessagesSquare, Send, Mic, MicOff, Trash2, User } from 'lucide-react';
import { LanguageSelector } from '@/components/LanguageSelector';
import { CopyButton, SpeakButton } from '@/components/Buttons';
import { PageHeader, EmptyState } from '@/components/Shared';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { useSpeechRecognition } from '@/lib/speech';
import { translateText } from '@/lib/translate';
import { getLanguageName, getSpeechCode } from '@/lib/languages';
import {
  generateId,
  saveConversation,
  getConversations,
  deleteConversation,
  clearConversations,
} from '@/lib/storage';
import type { ConversationMessage, ConversationSession } from '@/lib/types';

export function ConversationPage() {
  const { settings } = useSettings();
  const { showToast } = useToast();
  const {
    isListening,
    error: micError,
    isSupported: micSupported,
    start,
    stop,
    setError: setMicError,
  } = useSpeechRecognition();

  const [personALang, setPersonALang] = useState('te');
  const [personBLang, setPersonBLang] = useState('en');
  const [activePerson, setActivePerson] = useState<'A' | 'B'>('A');
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(() => generateId());
  const [pastSessions, setPastSessions] = useState<ConversationSession[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPastSessions(getConversations());
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (micError) {
      showToast('error', micError);
      setMicError(null);
    }
  }, [micError, showToast, setMicError]);

  const currentLang = activePerson === 'A' ? personALang : personBLang;
  const otherLang = activePerson === 'A' ? personBLang : personALang;

  const handleMicToggle = useCallback(() => {
    if (isListening) {
      stop();
      return;
    }
    if (!micSupported) {
      showToast('error', 'Voice input is not supported in this browser. You can still type.');
      return;
    }
    start(
      getSpeechCode(currentLang),
      (result) => setInputText(result.transcript),
      () => {}
    );
  }, [isListening, micSupported, currentLang, start, stop, showToast]);

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;

    setLoading(true);
    try {
      const result = await translateText(trimmed, currentLang, otherLang);
      const msg: ConversationMessage = {
        id: generateId(),
        sender: activePerson,
        originalText: trimmed,
        translatedText: result.translatedText,
        speakerLang: currentLang,
        targetLang: otherLang,
        timestamp: Date.now(),
      };
      const newMessages = [...messages, msg];
      setMessages(newMessages);
      setInputText('');

      // Save conversation
      const session: ConversationSession = {
        id: sessionId,
        personALang,
        personBLang,
        messages: newMessages,
        createdAt: messages.length === 0 ? Date.now() : pastSessions.find((s) => s.id === sessionId)?.createdAt || Date.now(),
        updatedAt: Date.now(),
      };
      saveConversation(session);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setMessages([]);
    setInputText('');
    setSessionId(generateId());
  };

  const handleLoadSession = (session: ConversationSession) => {
    setSessionId(session.id);
    setMessages(session.messages);
    setPersonALang(session.personALang);
    setPersonBLang(session.personBLang);
    showToast('info', `Loaded conversation with ${session.messages.length} messages.`);
  };

  const handleDeleteSession = (id: string) => {
    deleteConversation(id);
    setPastSessions(getConversations());
    showToast('success', 'Conversation deleted.');
  };

  const handleClearAll = () => {
    clearConversations();
    setPastSessions([]);
    showToast('success', 'All conversations cleared.');
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Live Conversation"
        subtitle="Two people can communicate in different languages in real time"
        icon={MessagesSquare}
      />

      {/* Person language selectors */}
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-600 text-white text-xs font-bold">
              A
            </div>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Person A</span>
          </div>
          <LanguageSelector value={personALang} onChange={setPersonALang} label="Speaks" />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-mint-400 text-teal-800 text-xs font-bold">
              B
            </div>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Person B</span>
          </div>
          <LanguageSelector value={personBLang} onChange={setPersonBLang} label="Speaks" />
        </div>
      </div>

      {/* Messages */}
      <div className="mb-4 max-h-[400px] min-h-[200px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        {messages.length === 0 ? (
          <EmptyState
            icon={MessagesSquare}
            title="No messages yet"
            message="Select who is speaking, type or use the microphone, and send. Messages translate automatically."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'A' ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    msg.sender === 'A'
                      ? 'bg-teal-50 dark:bg-slate-700'
                      : 'bg-mint-100 dark:bg-slate-700'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <User className="h-3 w-3" />
                    Person {msg.sender} · {getLanguageName(msg.speakerLang)}
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-100">{msg.originalText}</p>
                  <div className="my-2 border-t border-slate-200 dark:border-slate-600" />
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-teal-600 dark:text-mint-300">
                    <Send className="h-3 w-3" />
                    {getLanguageName(msg.targetLang)}
                  </div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    {msg.translatedText}
                  </p>
                  <div className="mt-2 flex items-center gap-1">
                    <SpeakButton
                      text={msg.originalText}
                      langCode={getSpeechCode(msg.speakerLang)}
                      rate={settings.speechRate}
                      volume={settings.speechVolume}
                      preferredVoice={settings.preferredVoice}
                    />
                    <SpeakButton
                      text={msg.translatedText}
                      langCode={getSpeechCode(msg.targetLang)}
                      rate={settings.speechRate}
                      volume={settings.speechVolume}
                      preferredVoice={settings.preferredVoice}
                    />
                    <CopyButton text={msg.translatedText} />
                  </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        {/* Person toggle */}
        <div className="mb-3 flex items-center gap-2">
          <button
            onClick={() => setActivePerson('A')}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
              activePerson === 'A'
                ? 'bg-teal-600 text-white'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold">
              A
            </div>
            Person A
          </button>
          <button
            onClick={() => setActivePerson('B')}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
              activePerson === 'B'
                ? 'bg-mint-400 text-teal-800'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold">
              B
            </div>
            Person B
          </button>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-slate-400">
              {getLanguageName(currentLang)} → {getLanguageName(otherLang)}
            </span>
            <button
              onClick={handleClear}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:text-red-500"
              title="Clear conversation"
            >
              <Trash2 className="h-4 w-4" />
              Clear
            </button>
          </div>
        </div>

        <div className="flex items-end gap-2">
          <button
            onClick={handleMicToggle}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
              isListening
                ? 'bg-red-500 text-white'
                : 'bg-mint-300 text-teal-700 hover:bg-mint-400'
            }`}
            title={isListening ? 'Stop recording' : 'Start voice input'}
            aria-label={isListening ? 'Stop recording' : 'Start voice input'}
          >
            {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Person ${activePerson}: Type or speak in ${getLanguageName(currentLang)}...`}
            className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-800 outline-none focus:border-teal-400 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <button
            onClick={handleSend}
            disabled={loading || !inputText.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white transition hover:bg-teal-700 disabled:opacity-50"
            title="Send message"
            aria-label="Send message"
          >
            <Send className="h-5 w-5" />
          </button>
        </div>
        {isListening && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-500">
            <span className="relative flex h-2 w-2">
              <span className="absolute h-full w-full rounded-full bg-red-500 recording-pulse" />
              <span className="relative h-2 w-2 rounded-full bg-red-500" />
            </span>
            Recording in {getLanguageName(currentLang)}...
          </p>
        )}
      </div>

      {/* Past conversations */}
      {pastSessions.length > 0 && (
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200">Past Conversations</h2>
            <button
              onClick={handleClearAll}
              className="text-xs text-slate-400 hover:text-red-500"
            >
              Clear All
            </button>
          </div>
          <div className="grid gap-2">
            {pastSessions.map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <button
                  onClick={() => handleLoadSession(session)}
                  className="flex flex-1 items-center gap-3 text-left"
                >
                  <MessagesSquare className="h-4 w-4 text-teal-600" />
                  <div>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {getLanguageName(session.personALang)} ↔ {getLanguageName(session.personBLang)}
                    </p>
                    <p className="text-xs text-slate-400">
                      {session.messages.length} messages · {new Date(session.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                </button>
                <button
                  onClick={() => handleDeleteSession(session.id)}
                  className="text-slate-400 hover:text-red-500"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
