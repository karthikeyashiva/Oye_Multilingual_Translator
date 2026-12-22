/*
  oye! AI Assistant edge function.
  v2 — multimodal support, Pollinations AI primary provider.

  Accepts { messages, context } and returns { content }.
  Uses Pollinations AI (free, no key required) as the primary provider,
  with an OpenAI fallback if OPENAI_API_KEY is configured.
*/

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const SYSTEM_PROMPT = `You are oye!, a friendly and knowledgeable AI language assistant inside a multilingual translator app. You help users with translation, grammar, pronunciation, idioms, and language learning. You also help users understand images, audio recordings, and PDF documents they upload — the app extracts text from those files and includes it in the user's message inside a quoted block.

Guidelines:
- Be concise, accurate, and helpful.
- When asked to translate, provide the translation clearly and label the target language.
- When a user uploads an image/audio/PDF, the extracted text or transcription is included in their message. Use it to answer their question, summarize, or translate as requested.
- When explaining, use simple language.
- If the user asks a follow-up, use the conversation history for context.
- If the extracted text is empty or unhelpful, say so and suggest alternatives.
- Respond in the same language the user writes in, unless they ask for a translation.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const context = typeof body?.context === 'string' ? body.context : '';

    if (messages.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No messages were provided.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const systemPrompt = context
      ? `${SYSTEM_PROMPT}\n\nCurrent app context: ${context}`
      : SYSTEM_PROMPT;

    const openAiKey = Deno.env.get('OPENAI_API_KEY') || '';

    // If an OpenAI key is configured, prefer it for higher quality + vision.
    if (openAiKey) {
      try {
        const content = await callOpenAI(messages, systemPrompt, openAiKey);
        return new Response(
          JSON.stringify({ content }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch (err) {
        console.error('OpenAI call failed, falling back to Pollinations:', err);
      }
    }

    // Primary free provider — no key required.
    const content = await callPollinations(messages, systemPrompt);
    return new Response(
      JSON.stringify({ content }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'An unexpected error occurred while contacting the AI service.';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function callPollinations(
  messages: { role: string; content: string }[],
  systemPrompt: string
): Promise<string> {
  const payload = {
    messages: [{ role: 'system', content: systemPrompt }, ...messages],
    model: 'openai',
    temperature: 0.7,
    private: true,
    referrer: 'oye-translator',
  };

  const response = await fetch('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (response.status === 429 || response.status === 402) {
    throw new Error('The AI service is busy right now. Please wait a few seconds and try again.');
  }

  if (!response.ok) {
    throw new Error(`AI service error (${response.status}). Please try again.`);
  }

  const data = await response.json().catch(() => null);
  const content =
    data?.choices?.[0]?.message?.content ??
    data?.content ??
    (typeof data === 'string' ? data : '');

  if (!content || typeof content !== 'string') {
    throw new Error('The AI service did not return a response. Please try again.');
  }

  return content.trim();
}

async function callOpenAI(
  messages: { role: string; content: string }[],
  systemPrompt: string,
  apiKey: string
): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      max_tokens: 1000,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI error (${response.status}).`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new Error('OpenAI returned an empty response.');
  }
  return content.trim();
}
