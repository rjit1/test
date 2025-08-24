"use client";
import { useEffect, useState } from "react";

export default function PersonaPage() {
  const [tone, setTone] = useState("friendly");
  const [emojiUsage, setEmojiUsage] = useState("sparse");

  useEffect(() => {
    // Load from API (brand persona_config)
  }, []);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Persona Settings</h2>
      <div className="grid gap-4 max-w-lg">
        <label className="grid gap-1">
          <span className="text-sm text-white/70">Tone</span>
          <input className="px-3 py-2 rounded bg-white/5" value={tone} onChange={(e) => setTone(e.target.value)} />
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-white/70">Emoji usage</span>
          <select className="px-3 py-2 rounded bg-white/5" value={emojiUsage} onChange={(e) => setEmojiUsage(e.target.value)}>
            <option value="sparse">Sparse</option>
            <option value="moderate">Moderate</option>
            <option value="frequent">Frequent</option>
          </select>
        </label>
        <button className="px-3 py-2 rounded bg-blue-600 w-fit">Save</button>
      </div>
    </div>
  );
}