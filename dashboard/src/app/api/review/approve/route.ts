import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/src/lib/supabaseServer";

export async function POST(req: Request) {
  try {
    const supabase = getSupabaseAdmin();
    const body = await req.json();
    const { review_id, message_id, user_id } = body as { review_id: string; message_id: string; user_id: string };
    if (!review_id || !message_id || !user_id) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

    // Get AI message content
    const { data: msg, error: mErr } = await supabase.from("messages").select("content").eq("id", message_id).maybeSingle();
    if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 });

    // Mark processed_by = 'ai' and remove from review_queue
    const { error: upErr } = await supabase.from("messages").update({ processed_by: "ai" }).eq("id", message_id);
    if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });

    const { error: delErr } = await supabase.from("review_queue").delete().eq("id", review_id);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

    // Optionally: trigger a webhook or queue to actually send via IG from server-side
    // For now, return the reply so the client could call an internal endpoint if needed

    return NextResponse.json({ ok: true, reply: msg?.content ?? "", user_id });
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message ?? e) }, { status: 500 });
  }
}