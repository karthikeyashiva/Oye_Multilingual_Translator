import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Send,
  Trash2,
  Copy,
  User,
  Bot,
  Image as ImageIcon,
  Mic,
  Paperclip,
  X,
  Play,
  Pause,
  Square,
  RotateCcw,
  FileText,
  RefreshCw,
  MicOff,
} from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/Shared';
import { useToast } from '@/context/ToastContext';
import { sendAIMessage, createAIMessage, createErrorMessage } from '@/lib/ai';
import { copyToClipboard } from '@/lib/clipboard';
import { useAudioRecorder, formatDuration, readAsDataURL } from '@/lib/audio';
import { useSpeechRecognition } from '@/lib/speech';
import { extractTextFromImage } from '@/lib/ocr';
import { extractTextFromFile } from '@/lib/document';
import { useSettings } from '@/context/SettingsContext';
import type { AIChatMessage, AIAttachment } from '@/lib/types';

const CONTEXT = 'The user is using a multilingual translator app called oye!. They may ask about translations, grammar, language learning, or request help understanding uploaded images, audio recordings, or PDF documents.';

const IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/m4a', 'audio/x-m4a', 'audio/ogg', 'audio/webm', 'audio/mp4'];
const PDF_TYPE = 'application/pdf';

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_AUDIO_SIZE = 25 * 1024 * 1024;
const MAX_PDF_SIZE = 20 * 1024 * 1024;

export function AIAssistantPage() {
  const { showToast } = useToast();
  const { settings } = useSettings();
  const [messages, setMessages] = useState<AIChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [attachment, setAttachment] = useState<AIAttachment | null>(null);
  const [processingFile, setProcessingFile] = useState(false);
  const [fileProcessStatus, setFileProcessStatus] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const audioPlayerRef = useRef<HTMLAudioElement>(null);

  const recorder = useAudioRecorder();
  const { isListening, start: startRecognition, stop: stopRecognition, error: recognitionError, isSupported: recognitionSupported } = useSpeechRecognition();
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (recorder.error) {
      showToast('error', recorder.error);
    }
  }, [recorder.error, showToast]);

  useEffect(() => {
    if (recognitionError) {
      showToast('error', recognitionError);
    }
  }, [recognitionError, showToast]);

  // ---- Attachment handling ----

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) && !file.name.match(/\.(jpe?g|png|webp)$/i)) {
      showToast('error', 'Please select a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      showToast('error', 'Image must be under 10MB.');
      return;
    }
    setProcessingFile(true);
    setFileProcessStatus('Loading image...');
    try {
      const dataUrl = await readAsDataURL(file);
      setAttachment({ type: 'image', name: file.name, dataUrl, mimeType: file.type });
    } catch {
      showToast('error', 'Could not load the image.');
    } finally {
      setProcessingFile(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleAudioSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isAudio =
      AUDIO_TYPES.includes(file.type) ||
      file.name.match(/\.(mp3|wav|m4a|ogg|webm)$/i);
    if (!isAudio) {
      showToast('error', 'Please select an MP3, WAV, M4A, OGG, or WEBM audio file.');
      return;
    }
    if (file.size > MAX_AUDIO_SIZE) {
      showToast('error', 'Audio file must be under 25MB.');
      return;
    }
    setProcessingFile(true);
    setFileProcessStatus('Loading audio...');
    try {
      const dataUrl = await readAsDataURL(file);
      setAttachment({ type: 'audio', name: file.name, dataUrl, mimeType: file.type || 'audio/mpeg' });
    } catch {
      showToast('error', 'Could not load the audio file.');
    } finally {
      setProcessingFile(false);
      if (audioInputRef.current) audioInputRef.current.value = '';
    }
  };

  const handlePdfSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== PDF_TYPE && !file.name.endsWith('.pdf')) {
      showToast('error', 'Please select a PDF file.');
      return;
    }
    if (file.size > MAX_PDF_SIZE) {
      showToast('error', 'PDF file must be under 20MB.');
      return;
    }
    setProcessingFile(true);
    setFileProcessStatus('Loading PDF...');
    try {
      const dataUrl = await readAsDataURL(file);
      setAttachment({ type: 'pdf', name: file.name, dataUrl, mimeType: PDF_TYPE });
    } catch {
      showToast('error', 'Could not load the PDF file.');
    } finally {
      setProcessingFile(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleRemoveAttachment = () => {
    setAttachment(null);
    setFileProcessStatus('');
  };

  // ---- Microphone recording ----

  const handleStartRecording = async () => {
    if (attachment) {
      showToast('info', 'Please remove the current attachment before recording.');
      return;
    }
    await recorder.start();
  };

  const handleStopRecording = () => {
    recorder.stop();
  };

  const handleUseRecording = async () => {
    if (!recorder.audioBlob) return;
    const file = new File([recorder.audioBlob], `recording-${Date.now()}.webm`, {
      type: recorder.audioBlob.type || 'audio/webm',
    });
    setProcessingFile(true);
    setFileProcessStatus('Loading recording...');
    try {
      const dataUrl = await readAsDataURL(file);
      setAttachment({ type: 'audio', name: file.name, dataUrl, mimeType: file.type });
      recorder.reset();
    } catch {
      showToast('error', 'Could not load the recording.');
    } finally {
      setProcessingFile(false);
    }
  };

  // ---- Voice input (speech-to-text for the text box) ----

  const handleVoiceInput = () => {
    if (isListening) {
      stopRecognition();
      return;
    }
    if (!recognitionSupported) {
      showToast('error', 'Voice input is not supported in this browser.');
      return;
    }
    const langCode = settings.defaultTargetLang
      ? settings.defaultTargetLang + '-IN'
      : 'en-US';
    startRecognition(langCode, (result) => {
      if (result.isFinal) {
        setInput((prev) => (prev + ' ' + result.transcript).trim());
        setInterimTranscript('');
      } else {
        setInterimTranscript(result.transcript);
      }
    });
  };

  // ---- Audio playback ----

  const togglePlayAudio = () => {
    if (!audioPlayerRef.current || !attachment || attachment.type !== 'audio') return;
    if (isPlayingAudio) {
      audioPlayerRef.current.pause();
    } else {
      audioPlayerRef.current.play();
    }
  };

  // ---- Send message ----

  const extractAttachmentText = useCallback(async (att: AIAttachment): Promise<string> => {
    if (att.type === 'image') {
      setFileProcessStatus('Running OCR on image...');
      try {
        return await extractTextFromImage(att.dataUrl, 'eng');
      } catch {
        return '';
      }
    }
    if (att.type === 'pdf') {
      setFileProcessStatus('Extracting PDF text...');
      try {
        const response = await fetch(att.dataUrl);
        const blob = await response.blob();
        const file = new File([blob], att.name, { type: 'application/pdf' });
        return await extractTextFromFile(file, { ocrLang: 'eng' });
      } catch {
        return '';
      }
    }
    if (att.type === 'audio') {
      setFileProcessStatus('Transcribing audio...');
      // Audio transcription via the Web Speech API is not possible from a file
      // directly. We inform the user that transcription of uploaded audio
      // requires a server-side service. The AI can still answer questions
      // about the audio based on its filename and the user's description.
      return '';
    }
    return '';
  }, []);

  const handleSend = async () => {
    const trimmed = (input + (interimTranscript ? ' ' + interimTranscript : '')).trim();
    if ((!trimmed && !attachment) || loading) return;

    let finalContent = trimmed || (attachment ? 'Please analyze this file.' : '');
    let finalAttachment = attachment;

    // Extract text from the attachment before sending
    if (attachment) {
      setProcessingFile(true);
      try {
        const extracted = await extractAttachmentText(attachment);
        finalAttachment = { ...attachment, extractedText: extracted };
        if (attachment.type === 'audio' && !extracted) {
          finalContent += '\n\nNote: The audio file could not be transcribed automatically. Please answer based on my question and the filename.';
        }
      } catch {
        // Continue without extracted text
      } finally {
        setProcessingFile(false);
        setFileProcessStatus('');
      }
    }

    const userMsg = createAIMessage('user', finalContent, finalAttachment ?? undefined);
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setInterimTranscript('');
    setAttachment(null);
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await sendAIMessage(newMessages, CONTEXT, { signal: controller.signal });
      const aiMsg = createAIMessage('assistant', response);
      setMessages([...newMessages, aiMsg]);
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') {
        // User cancelled — don't show an error message
        return;
      }
      const errorMsg = e instanceof Error ? e.message : 'AI assistant is unavailable.';
      showToast('error', errorMsg);
      const aiMsg = createErrorMessage(errorMsg);
      setMessages([...newMessages, aiMsg]);
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setLoading(false);
  };

  const handleClear = () => {
    setMessages([]);
    showToast('info', 'Conversation cleared.');
  };

  const handleRetry = async (failedIndex: number) => {
    if (loading) return;
    // Remove the failed assistant message and retry from the user message before it
    const upToUser = messages.slice(0, failedIndex);
    setMessages(upToUser);
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await sendAIMessage(upToUser, CONTEXT, { signal: controller.signal });
      const aiMsg = createAIMessage('assistant', response);
      setMessages([...upToUser, aiMsg]);
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      const errorMsg = e instanceof Error ? e.message : 'AI assistant is unavailable.';
      showToast('error', errorMsg);
      const aiMsg = createErrorMessage(errorMsg);
      setMessages([...upToUser, aiMsg]);
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  const handleCopy = async (text: string) => {
    const ok = await copyToClipboard(text);
    showToast(ok ? 'success' : 'error', ok ? 'Copied.' : 'Failed to copy.');
  };

  const suggestions = [
    'Translate "Good morning" naturally into Telugu',
    'What does "How are you?" mean?',
    'Correct my grammar: "I are happy"',
    'Give me a formal version of "What\'s up?"',
  ];

  const canSend = (input.trim() || interimTranscript.trim() || attachment) && !loading && !processingFile;
  const showRecorder =
    recorder.status !== 'idle' && recorder.status !== 'stopped';

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="AI Assistant"
        subtitle="Ask about translations, grammar, and language — or upload an image, audio, or PDF"
        icon={Sparkles}
      />

      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        {/* Messages area */}
        <div className="max-h-[500px] min-h-[300px] overflow-y-auto p-4">
          {messages.length === 0 && !loading ? (
            <div className="flex flex-col items-center gap-4 py-8">
              <EmptyState
                icon={Sparkles}
                title="Ask me anything about languages"
                message="I can translate, correct grammar, explain meanings, suggest natural expressions, and help you learn. You can also attach images, audio, or PDFs."
              />
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => setInput(s)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 transition hover:border-teal-400 hover:bg-mint-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {messages.map((msg, idx) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      msg.role === 'user'
                        ? 'bg-teal-600 text-white'
                        : 'bg-mint-300 text-teal-700'
                    }`}
                  >
                    {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>
                  <div
                    className={`group max-w-[80%] rounded-2xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-teal-600 text-white'
                        : msg.error
                          ? 'bg-red-50 text-red-800 dark:bg-red-900/20 dark:text-red-200'
                          : 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-100'
                    }`}
                  >
                    {/* Attachment preview inside the message */}
                    {msg.attachment && (
                      <div className="mb-2">
                        {msg.attachment.type === 'image' && (
                          <img
                            src={msg.attachment.dataUrl}
                            alt={msg.attachment.name}
                            className="max-h-40 rounded-lg object-contain"
                          />
                        )}
                        {msg.attachment.type === 'audio' && (
                          <div className="flex items-center gap-2 rounded-lg bg-black/10 px-3 py-2">
                            <FileText className="h-4 w-4 opacity-70" />
                            <span className="text-xs font-medium">{msg.attachment.name}</span>
                          </div>
                        )}
                        {msg.attachment.type === 'pdf' && (
                          <div className="flex items-center gap-2 rounded-lg bg-black/10 px-3 py-2">
                            <FileText className="h-4 w-4 opacity-70" />
                            <span className="text-xs font-medium">{msg.attachment.name}</span>
                          </div>
                        )}
                        {msg.attachment.extractedText && (
                          <details className="mt-2">
                            <summary className="cursor-pointer text-xs opacity-70">
                              Extracted text
                            </summary>
                            <p className="mt-1 whitespace-pre-wrap text-xs opacity-80 max-h-32 overflow-y-auto">
                              {msg.attachment.extractedText}
                            </p>
                          </details>
                        )}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                    {msg.role === 'assistant' && !msg.error && (
                      <button
                        onClick={() => handleCopy(msg.content)}
                        className="mt-2 flex items-center gap-1 text-xs text-slate-400 opacity-0 transition group-hover:opacity-100"
                      >
                        <Copy className="h-3 w-3" />
                        Copy
                      </button>
                    )}
                    {msg.error && (
                      <button
                        onClick={() => handleRetry(idx)}
                        disabled={loading}
                        className="mt-2 flex items-center gap-1 text-xs font-medium text-red-600 transition hover:text-red-700 disabled:opacity-50 dark:text-red-400"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Retry
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-300 text-teal-700">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl bg-slate-100 px-4 py-3 dark:bg-slate-700">
                    <span className="typing-dot h-2 w-2 rounded-full bg-slate-400" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-slate-400" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-slate-400" />
                    <button
                      onClick={handleStop}
                      className="ml-2 flex items-center gap-1 text-xs text-slate-500 hover:text-red-500"
                    >
                      <Square className="h-3 w-3" />
                      Stop
                    </button>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Attachment preview area (before sending) */}
        {(attachment || showRecorder || processingFile) && (
          <div className="border-t border-slate-100 px-4 py-3 dark:border-slate-700">
            {processingFile && (
              <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <RefreshCw className="h-4 w-4 animate-spin" />
                {fileProcessStatus || 'Processing...'}
              </div>
            )}
            {attachment && !processingFile && (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-600 dark:bg-slate-700">
                {attachment.type === 'image' && (
                  <img
                    src={attachment.dataUrl}
                    alt={attachment.name}
                    className="h-16 w-16 rounded-lg object-cover"
                  />
                )}
                {attachment.type === 'audio' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={togglePlayAudio}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-600 text-white"
                    >
                      {isPlayingAudio ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <audio
                      ref={audioPlayerRef}
                      src={attachment.dataUrl}
                      onPlay={() => setIsPlayingAudio(true)}
                      onPause={() => setIsPlayingAudio(false)}
                      onEnded={() => setIsPlayingAudio(false)}
                      className="hidden"
                    />
                  </div>
                )}
                {attachment.type === 'pdf' && (
                  <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-teal-50 dark:bg-slate-600">
                    <FileText className="h-7 w-7 text-teal-600 dark:text-mint-300" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                    {attachment.name}
                  </p>
                  <p className="text-xs capitalize text-slate-400">
                    {attachment.type} attachment
                  </p>
                </div>
                <button
                  onClick={handleRemoveAttachment}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:text-red-500"
                  title="Remove attachment"
                  aria-label="Remove attachment"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {/* Recorder controls */}
            {showRecorder && (
              <div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-600 dark:bg-slate-700">
                <div className="flex items-center gap-2">
                  {recorder.status === 'recording' && (
                    <span className="flex h-3 w-3 items-center justify-center">
                      <span className="absolute h-3 w-3 rounded-full bg-red-500 recording-pulse" />
                      <span className="h-2 w-2 rounded-full bg-red-500" />
                    </span>
                  )}
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    {recorder.status === 'recording' ? 'Recording' : recorder.status === 'paused' ? 'Paused' : 'Stopped'}
                  </span>
                  <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">
                    {formatDuration(recorder.duration)}
                  </span>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  {recorder.status === 'recording' && (
                    <button
                      onClick={recorder.pause}
                      className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-600"
                    >
                      <Pause className="h-3 w-3" /> Pause
                    </button>
                  )}
                  {recorder.status === 'paused' && (
                    <button
                      onClick={recorder.resume}
                      className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-600"
                    >
                      <Play className="h-3 w-3" /> Resume
                    </button>
                  )}
                  {(recorder.status === 'recording' || recorder.status === 'paused') && (
                    <button
                      onClick={handleStopRecording}
                      className="flex items-center gap-1 rounded-lg bg-red-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-red-600"
                    >
                      <Square className="h-3 w-3" /> Stop
                    </button>
                  )}
                  {recorder.status === 'stopped' && recorder.audioUrl && (
                    <>
                      <audio src={recorder.audioUrl} controls className="h-8 max-w-[160px]" />
                      <button
                        onClick={handleUseRecording}
                        className="flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-teal-700"
                      >
                        <Paperclip className="h-3 w-3" /> Attach
                      </button>
                      <button
                        onClick={recorder.reset}
                        className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 transition hover:text-red-500"
                      >
                        <Trash2 className="h-3 w-3" /> Discard
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Input toolbar */}
        <div className="border-t border-slate-100 p-3 dark:border-slate-700">
          {/* Attachment buttons row */}
          <div className="mb-2 flex items-center gap-1">
            <button
              onClick={() => imageInputRef.current?.click()}
              disabled={loading || processingFile || !!attachment || showRecorder}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-teal-600 disabled:opacity-30 dark:hover:bg-slate-700"
              title="Attach image"
              aria-label="Attach image"
            >
              <ImageIcon className="h-4 w-4" />
            </button>
            <button
              onClick={() => audioInputRef.current?.click()}
              disabled={loading || processingFile || !!attachment || showRecorder}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-teal-600 disabled:opacity-30 dark:hover:bg-slate-700"
              title="Attach audio file"
              aria-label="Attach audio file"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <button
              onClick={() => pdfInputRef.current?.click()}
              disabled={loading || processingFile || !!attachment || showRecorder}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-teal-600 disabled:opacity-30 dark:hover:bg-slate-700"
              title="Attach PDF document"
              aria-label="Attach PDF document"
            >
              <FileText className="h-4 w-4" />
            </button>
            <button
              onClick={recorder.status === 'idle' || recorder.status === 'stopped' ? handleStartRecording : handleStopRecording}
              disabled={loading || processingFile || !!attachment}
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition disabled:opacity-30 ${
                showRecorder
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-teal-600 dark:hover:bg-slate-700'
              }`}
              title={showRecorder ? 'Stop recording' : 'Record voice'}
              aria-label={showRecorder ? 'Stop recording' : 'Record voice'}
            >
              {showRecorder ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              onClick={handleVoiceInput}
              disabled={loading || processingFile}
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition disabled:opacity-30 ${
                isListening
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-teal-600 dark:hover:bg-slate-700'
              }`}
              title={isListening ? 'Stop voice input' : 'Voice input (type by speaking)'}
              aria-label="Voice input"
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <div className="ml-auto flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  onClick={handleClear}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-red-500 dark:hover:bg-slate-700"
                  title="Clear conversation"
                  aria-label="Clear conversation"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Text input + send */}
          <div className="flex items-end gap-2">
            <textarea
              value={input + (interimTranscript ? ' ' + interimTranscript : '')}
              onChange={(e) => {
                if (!interimTranscript) {
                  setInput(e.target.value);
                } else {
                  setInput(e.target.value);
                  setInterimTranscript('');
                }
              }}
              placeholder={
                isListening
                  ? 'Listening... speak now'
                  : attachment
                    ? 'Ask a question about your attachment...'
                    : 'Ask about translation, grammar, pronunciation...'
              }
              className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-800 outline-none focus:border-teal-400 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            {loading ? (
              <button
                onClick={handleStop}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500 text-white transition hover:bg-red-600"
                title="Stop"
                aria-label="Stop generating"
              >
                <Square className="h-5 w-5" />
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={!canSend}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white transition hover:bg-teal-700 disabled:opacity-50"
                title="Send"
                aria-label="Send message"
              >
                <Send className="h-5 w-5" />
              </button>
            )}
          </div>
          {!recorder.isSupported && (
            <p className="mt-2 text-xs text-slate-400">
              Audio recording is not supported in this browser. You can still upload audio files.
            </p>
          )}
        </div>
      </div>

      {/* Hidden file inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleImageSelect}
        className="hidden"
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
        onChange={handleAudioSelect}
        className="hidden"
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handlePdfSelect}
        className="hidden"
      />
    </div>
  );
}
