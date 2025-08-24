"use client";
import { useEffect, useState } from "react";

interface DraftItem {
  id: string; // review_queue id
  message_id: string;
  content: string;
  user_id?: string;
  created_at: string;
}

export default function ReviewPage() {
  const [drafts, setDrafts] = useState<DraftItem[]>([]);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/review");
      const data = await res.json();
      setDrafts(data?.drafts ?? []);
    }
    load();
  }, []);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Draft Review</h2>
      <div className="grid gap-3">
        {drafts.map((d) => (
          <div key={d.id} className="rounded bg-white/5 p-4">
            <div className="text-xs text-white/60 flex gap-3">
              <span>{new Date(d.created_at).toLocaleString()}</span>
              <span>message_id: {d.message_id}</span>
            </div>
            <div className="mt-2 whitespace-pre-wrap">{d.content}</div>
            <div className="mt-3 flex gap-2">
              <button
                className="px-3 py-1 rounded bg-green-600"
                onClick={async () => {
                  await fetch("/api/review/approve", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ review_id: d.id, message_id: d.message_id, user_id: d.user_id }),
                  });
                  // refresh list
                  const res = await fetch("/api/review");
                  const data = await res.json();
                  setDrafts(data?.drafts ?? []);
                }}
              >
                Approve & Send
              </button>
              <button className="px-3 py-1 rounded bg-white/10">Edit</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}