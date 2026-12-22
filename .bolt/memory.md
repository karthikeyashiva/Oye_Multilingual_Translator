# Project memory

## Product intent & audience

- Multi-feature translation & language assistance app (translator, conversation mode, OCR, document/PDF translation, dictionary, AI assistant, history with favorites).
- Likely aimed at users needing cross-language communication, reading, and learning tools.

## Brand personality & voice

- Production-grade, polished; avoids cookie-cutter UI per user expectations.

## Visual design & UX direction

- Vite + React + Tailwind CSS; JSX with React hooks; Lucide React for all icons.
- Path alias `@/` → `src/` for imports.
- Google Fonts loaded via `@import` in CSS — must precede `@tailwind` directives (CSS ordering rule).
- Expected page components: AIAssistantPage, ConversationPage, HistoryPage, TranslatorPage, plus document/OCR-related pages.
- HistoryPage supports favorites (Heart icon) and filtering (Filter icon).
- ConversationPage has copy/volume controls.

## Decisions, constraints & rationale

- ESLint enforces no `any` types and no unused imports (strict). Suppression via `// eslint-disable` only for external lib types that are impractical to match.
- pdfjs-dist types are complex/version-varying; `document.ts` uses a suppressed `any` alias for PDF render API rather than custom interfaces — avoids conflicts with built-in pdfjs types.
- `speech.ts` fully typed using `SpeechRecognitionEvent`, `SpeechRecognitionErrorEvent`, and a `SpeechRecognitionLike` interface; no `any`.
- Supabase used as backend; `functions-deploy-state.json` is Supabase-managed and intentionally kept.
- Do not install extra UI/icon packages beyond Lucide React unless explicitly requested.
- Build target: zero TypeScript errors, zero ESLint errors, zero Vite warnings.

## Open questions & assumptions

- Exact supported languages and translation backend (Supabase function vs. external API) not yet confirmed.
- AI assistant integration details (model/provider) not specified.
- Deployment target and environment variables not documented.