"use client";
import { useEffect, useState } from "react";

interface Message {
  id: string;
  conversation_id: string;
  sender_type: "user" | "ai" | "human";
  content: string;
  language?: string;
  sentiment?: string;
  emotion?: string;
  created_at: string;
}

export default function InboxPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        // Replace with API route calling Supabase
        const res = await fetch("/api/messages");
        const data = await res.json();
        setMessages(data?.messages ?? []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <div>Loading...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Inbox</h2>
      <div className="grid gap-3">
        {messages.map((m) => (
          <div key={m.id} className="rounded bg-white/5 p-4">
            <div className="text-xs text-white/60 flex gap-3">
              <span>{new Date(m.created_at).toLocaleString()}</span>
              <span>{m.sender_type.toUpperCase()}</span>
              {m.sentiment && <span>sentiment: {m.sentiment}</span>}
              {m.emotion && <span>emotion: {m.emotion}</span>}
            </div>
            <div className="mt-2 whitespace-pre-wrap">{m.content}</div>
          </div>
        ))}
      </div>
    </div>
  );
}