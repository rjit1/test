import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/src/lib/supabaseServer";

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("messages")
    .select("sentiment, created_at")
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Aggregate by date
  const byDate: Record<string, { date: string; positive: number; neutral: number; negative: number }> = {};
  (data ?? []).forEach((m: any) => {
    const date = new Date(m.created_at).toISOString().slice(0, 10);
    if (!byDate[date]) byDate[date] = { date, positive: 0, neutral: 0, negative: 0 };
    if (m.sentiment && byDate[date][m.sentiment as "positive" | "neutral" | "negative"] !== undefined) {
      byDate[date][m.sentiment as "positive" | "neutral" | "negative"] += 1;
    }
  });

  return NextResponse.json({ trend: Object.values(byDate) });
}