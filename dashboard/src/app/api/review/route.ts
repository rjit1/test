import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/src/lib/supabaseServer";

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("review_queue")
    .select("id, message_id, created_at, messages(content, conversation_id, conversations(user_id))")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const drafts = (data ?? []).map((d: any) => ({
    id: d.id,
    message_id: d.message_id,
    content: d.messages?.content ?? "",
    created_at: d.created_at,
    // Include user_id via nested relation
    user_id: d.messages?.conversations?.user_id ?? "",
  }));
  return NextResponse.json({ drafts });
}