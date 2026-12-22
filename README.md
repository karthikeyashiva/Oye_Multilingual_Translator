# oye! - Smart Language Translator

**oye!** is a responsive multilingual translation web application built with React, TypeScript, and Vite. It combines text translation, voice input and playback, OCR, document translation, a language dictionary, and an AI language assistant in one interface.

## Features

- Text translation with automatic source-language detection
- Single-language and multi-language translation modes
- Live two-person conversation translation
- Voice input and text-to-speech through the Web Speech API
- Image translation with OCR for JPG, PNG, and WEBP files
- Document translation for PDF, DOCX, TXT, MD, CSV, and JSON files
- OCR fallback for scanned PDF pages
- English dictionary with definitions, examples, synonyms, and phonetics
- AI language assistant with image, audio, and document context
- Local translation history, favourites, and saved conversations
- Dark and light themes, speech controls, and export options
- Responsive desktop and mobile navigation

## Tech Stack

- React 18
- TypeScript
- Vite
- Tailwind CSS
- Supabase Edge Functions
- Google Translate endpoint with MyMemory fallback
- Tesseract.js
- PDF.js
- Mammoth
- Dictionary API
- Pollinations AI with optional OpenAI fallback

## Supported Languages

The application includes English, Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Urdu, Spanish, French, German, Italian, Portuguese, Russian, Japanese, Korean, Chinese, Arabic, Turkish, Dutch, Polish, Swedish, Indonesian, Thai, Vietnamese, Persian, Hebrew, and Greek.

## Getting Started

### Prerequisites

- Node.js 20.19 or newer
- npm
- A Supabase project for the AI Assistant feature

### Installation

```bash
git clone https://github.com/<your-username>/oye-multi-translator.git
cd oye-multi-translator
npm install
```

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Use the values for the `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` variables from the Supabase project's API settings.

Start the development server:

```bash
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Supabase AI Assistant

The AI Assistant uses the `supabase/functions/ai-assistant` Edge Function.

1. Install and authenticate the [Supabase CLI](https://supabase.com/docs/guides/cli).
2. Link this project to the Supabase project:

```bash
supabase link --project-ref your-project-ref
```

3. Deploy the function:

```bash
supabase functions deploy ai-assistant --no-verify-jwt
```

The function uses Pollinations AI by default and requires no provider API key. To enable the optional OpenAI chat fallback and uploaded/recorded audio transcription:

```bash
supabase secrets set OPENAI_API_KEY=your_openai_api_key
```

For higher Pollinations reliability, add a Pollinations API key to the browser environment:

```env
VITE_POLLINATIONS_API_KEY=your_pollinations_api_key
```

For server-side requests, set the same provider key in Supabase:

```bash
supabase secrets set POLLINATIONS_API_KEY=your_pollinations_api_key
```

If Supabase variables are not configured, text translation and browser-based OCR/document features can still run, while the AI Assistant will be unavailable.

## Available Scripts

```bash
npm run dev       # Start the Vite development server
npm run build     # Create a production build
npm run preview   # Preview the production build locally
npm run typecheck # Run TypeScript checking
npm run lint      # Run ESLint
```

## Project Structure

```text
src/
  components/    # Shared UI components
  context/       # Settings and toast providers
  lib/           # Translation, OCR, speech, document, dictionary, and storage logic
  pages/         # Application sections and feature screens
  App.tsx        # Main application shell
  main.tsx       # React entry point
supabase/
  functions/
    ai-assistant/ # Supabase AI Edge Function
```

## Browser Requirements

- A modern browser with JavaScript enabled
- Microphone and speech recognition support vary by browser and operating system
- Voice output availability depends on installed browser/system voices
- Run over HTTPS or `localhost` for browser APIs that require a secure context

## Data and Privacy

Translation history, favourites, saved conversations, and settings are stored in browser `localStorage`. They are not synchronized to a server by the frontend.

Uploaded images and documents are processed locally for text extraction. Extracted text is sent to the configured translation service. AI Assistant requests are sent to the deployed Supabase Edge Function.

Do not upload confidential information to third-party services unless you have reviewed and approved their data-handling policies.

## Deployment

Build the application:

```bash
npm run build
```

Deploy the generated `dist` directory to Vercel, Netlify, GitHub Pages, Cloudflare Pages, or another static hosting provider. Configure the `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables in the hosting provider before building.

## Contributing

1. Fork the repository.
2. Create a feature branch:

```bash
git checkout -b feature/your-feature
```

3. Make your changes and run checks:

```bash
npm run typecheck
npm run lint
npm run build
```

4. Commit and push your branch, then open a pull request.

## License

No license has been added to this repository. Add a license file before publishing if you want to specify permissions and limitations for reuse.
