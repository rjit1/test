// Supabase Edge Function (Deno)
// Handles Instagram webhook -> RAG retrieval -> AI orchestration -> auto/draft -> logging

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Types
interface WebhookBody {
  user_id: string;
  message: string; // DM/comment text
  platform?: "instagram_dm" | "instagram_comment";
  timestamp?: string;
  signature?: string; // TODO: validate
}

// Configure Supabase client (Service Role recommended for server-side writes)
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Embedding model config (Provider-3 / ada-002)
const EMBEDDING_API_URL = Deno.env.get("EMBEDDING_API_URL") || ""; // e.g., your proxy or provider endpoint
const EMBEDDING_API_KEY = Deno.env.get("EMBEDDING_API_KEY") || "";

// LLM model config (Provider-6 / GPT-5 Nano)
const LLM_API_URL = Deno.env.get("LLM_API_URL") || "";
const LLM_API_KEY = Deno.env.get("LLM_API_KEY") || "";

// Brand constants (could be loaded from DB/persona_config in production)
const BRAND_NAME = "The Gurtoys";
const BRAND_EMAIL = "thegurtoy@gmail.com";
const BRAND_WEBSITE = "thegurtoys.com";
const BRAND_CONTACT = "9041844498";

// Basic language detection fallback (simple heuristic; replace with library or LLM)
function detectLanguage(text: string): string {
  // Extremely naive: checks for Devanagari as example
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  if (hasDevanagari) return "Hindi";
  // Default to English
  return "English";
}

// Minimal PII filtering (extend as needed)
function sanitizePII(text: string): string {
  return text
    .replace(/\b\d{10,16}\b/g, "[redacted]") // phone/long numbers
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "[redacted]"); // emails
}

// Get embedding from Provider-3
async function getEmbedding(input: string): Promise<number[]> {
  if (!EMBEDDING_API_URL || !EMBEDDING_API_KEY) {
    throw new Error("Embedding provider not configured");
  }
  const res = await fetch(EMBEDDING_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${EMBEDDING_API_KEY}`,
    },
    body: JSON.stringify({
      model: "text-embedding-ada-002",
      input,
    }),
  });
  if (!res.ok) throw new Error(`Embedding error: ${res.status}`);
  const data = await res.json();
  // Expecting data like { data: [{ embedding: number[] }] }
  return data?.data?.[0]?.embedding ?? [];
}

// Retrieve KB snippets from Supabase using pgvector RPC
async function retrieveKB(brandId: string, userEmbedding: number[], limit = 5): Promise<string[]> {
  const { data, error } = await supabase.rpc("match_kb", {
    p_brand_id: brandId,
    p_query_embedding: userEmbedding,
    p_match_count: limit,
  });
  if (error) throw error;
  return (data ?? []).map((d: any) => d.content as string);
}

// Build the prompt from template
function buildPrompt(params: {
  userMessage: string;
  userLanguage: string;
  conversationContext: string[];
  knowledgeSnippets: string[];
}): string {
  const { userMessage, userLanguage, conversationContext, knowledgeSnippets } = params;
  return `You are the official AI assistant for the brand **${BRAND_NAME}**.
Brand details:
- Email: ${BRAND_EMAIL}
- Website: ${BRAND_WEBSITE}
- Contact: ${BRAND_CONTACT}

Your goals:
1. Reply to Instagram DMs and comments in the same language as the user.
2. Detect sentiment (positive/neutral/negative) and emotion (joy, sadness, anger, frustration, fear, neutral).
3. Maintain the brand's friendly, empathetic, and concise tone. Use emojis sparingly.
4. Ground your responses in the provided context and knowledge base.
5. Decide whether the message can be auto-responded or should be queued for human review if sentiment is negative or emotion indicates frustration/anger.

Instructions:
1. Analyze user_message for sentiment and emotion.
2. Use conversation_context and knowledge_snippets to craft a human-like reply.
3. Respond in the same language as the user.
4. Include a JSON object at the beginning of your response with sentiment, emotion, and auto_send_decision (true/false).
5. Then provide the reply text below the JSON. Keep it concise and empathetic.

Now process the following message:
- user_message: "${userMessage}"
- user_language: "${userLanguage}"
- conversation_context: "${JSON.stringify(conversationContext)}"
- knowledge_snippets: "${JSON.stringify(knowledgeSnippets)}"`;
}

// Call GPT-5 Nano (Provider-6)
async function callLLM(prompt: string): Promise<string> {
  if (!LLM_API_URL || !LLM_API_KEY) {
    throw new Error("LLM provider not configured");
  }
  const res = await fetch(LLM_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-5-nano",
      messages: [
        { role: "system", content: "You are a helpful, concise brand assistant." },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
    }),
  });
  if (!res.ok) throw new Error(`LLM error: ${res.status}`);
  const data = await res.json();
  // Expecting OpenAI-like response
  return data?.choices?.[0]?.message?.content ?? "";
}

// Parse AI response: expect JSON object first, then reply text
function parseAIResponse(text: string): { meta: { sentiment: string; emotion: string; auto_send_decision: boolean }; replyText: string } {
  // Find first JSON block using a simple heuristic
  const match = text.match(/\{[\s\S]*?\}/);
  if (!match) {
    return {
      meta: { sentiment: "neutral", emotion: "neutral", auto_send_decision: true },
      replyText: text.trim(),
    };
  }
  let meta: any = { sentiment: "neutral", emotion: "neutral", auto_send_decision: true };
  try {
    meta = JSON.parse(match[0]);
  } catch (_) {
    // keep defaults
  }
  const replyText = text.slice(match.index! + match[0].length).trim();
  return { meta, replyText };
}

// Send reply via Instagram API (placeholder)
async function sendReplyToInstagram(reply: string, userId: string): Promise<void> {
  const IG_API_URL = Deno.env.get("IG_API_URL") || ""; // Your proxy or Graph API endpoint
  const IG_TOKEN = Deno.env.get("IG_TOKEN") || ""; // App token / page token (stored securely)
  if (!IG_API_URL || !IG_TOKEN) {
    console.log("[WARN] IG not configured. Skipping send.");
    return;
  }
  try {
    await fetch(IG_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${IG_TOKEN}` },
      body: JSON.stringify({ user_id: userId, message: reply }),
    });
  } catch (e) {
    console.error("IG send failed", e);
  }
}

// Queue for human review
async function queueForHumanReview(messageId: string, priority = 1) {
  const { error } = await supabase.from("review_queue").insert({ message_id: messageId, priority });
  if (error) throw error;
}

// Get or create conversation
async function getOrCreateConversation(brandId: string, userId: string) {
  const { data: existing, error: e1 } = await supabase
    .from("conversations")
    .select("id")
    .eq("brand_id", brandId)
    .eq("user_id", userId)
    .maybeSingle();
  if (e1) throw e1;
  if (existing) return existing.id as string;
  const { data: created, error: e2 } = await supabase
    .from("conversations")
    .insert({ brand_id: brandId, user_id: userId })
    .select("id")
    .single();
  if (e2) throw e2;
  return created!.id as string;
}

// Get last 3-5 messages for context
async function getLastMessages(conversationId: string, limit = 5): Promise<string[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("sender_type, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? [])
    .reverse()
    .map((m: any) => `${m.sender_type}: ${m.content}`);
}

// Brand bootstrap (returns the single brand row or creates it)
async function getOrCreateBrand(): Promise<string> {
  const { data, error } = await supabase.from("brands").select("id").eq("name", BRAND_NAME).maybeSingle();
  if (error) throw error;
  if (data) return data.id as string;
  const { data: created, error: e2 } = await supabase
    .from("brands")
    .insert({ name: BRAND_NAME, persona_config: { tone: "friendly", emoji_usage: "sparse" } })
    .select("id")
    .single();
  if (e2) throw e2;
  return created!.id as string;
}

// Main handler
Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  try {
    const body = (await req.json()) as WebhookBody;

    // TODO: Validate Instagram webhook signature (body.signature)

    const brandId = await getOrCreateBrand();
    const userMessageRaw = body.message || "";
    const userId = body.user_id;

    const userMessage = sanitizePII(userMessageRaw);
    const detectedLanguage = detectLanguage(userMessage);

    // Prepare conversation
    const conversationId = await getOrCreateConversation(brandId, userId);

    // Log incoming user message
    const { data: loggedUserMsg, error: logErr } = await supabase
      .from("messages")
      .insert({
        conversation_id: conversationId,
        sender_type: "user",
        content: userMessage,
        language: detectedLanguage,
        processed_by: "human", // for user-originated
      })
      .select("id")
      .single();
    if (logErr) throw logErr;

    // Embedding + RAG
    const embedding = await getEmbedding(userMessage);
    const kbSnippets = await retrieveKB(brandId, embedding, 5);

    // Context
    const lastMessages = await getLastMessages(conversationId, 5);

    // Build prompt and call LLM
    const prompt = buildPrompt({
      userMessage,
      userLanguage: detectedLanguage,
      conversationContext: lastMessages,
      knowledgeSnippets: kbSnippets,
    });

    const aiRaw = await callLLM(prompt);
    const { meta, replyText } = parseAIResponse(aiRaw);

    // Sensitive topic detection (auto-draft)
    const sensitive = /refund|chargeback|legal|lawsuit|harass|threat|abuse|suicide|self\-harm|hate|violence/i.test(userMessage);
    // Rate limiting: naive per-user cooldown (e.g., 10s)
    const RATE_LIMIT_SECONDS = 10;
    let recentlyReplied = false;
    try {
      const { data: lastAi } = await supabase
        .from("messages")
        .select("created_at")
        .eq("conversation_id", conversationId)
        .eq("sender_type", "ai")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (lastAi?.created_at) {
        const last = new Date(lastAi.created_at).getTime();
        if (Date.now() - last < RATE_LIMIT_SECONDS * 1000) recentlyReplied = true;
      }
    } catch {}

    // Decide auto vs draft
    const shouldDraft = sensitive || recentlyReplied || meta.sentiment === "negative" || meta.emotion === "frustration" || meta.emotion === "anger" || meta.auto_send_decision === false;

    // Log AI message
    const { data: aiMsg, error: aiErr } = await supabase
      .from("messages")
      .insert({
        conversation_id: conversationId,
        sender_type: "ai",
        content: replyText,
        language: detectedLanguage,
        sentiment: meta.sentiment,
        emotion: meta.emotion,
        processed_by: shouldDraft ? "human" : "ai",
      })
      .select("id")
      .single();
    if (aiErr) throw aiErr;

    if (shouldDraft) {
      await queueForHumanReview(aiMsg!.id as string, 1);
    } else {
      await sendReplyToInstagram(replyText, userId);
    }

    return new Response(JSON.stringify({ status: "ok" }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err?.message ?? err) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});