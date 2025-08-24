import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/src/lib/supabaseServer";

export async function POST(req: Request) {
  try {
    const { message_id, feedback } = (await req.json()) as { message_id: string; feedback: "thumbs_up" | "thumbs_down" };
    if (!message_id || !feedback) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("messages").update({ feedback }).eq("id", message_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message ?? e) }, { status: 500 });
  }
}