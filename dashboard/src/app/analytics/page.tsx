"use client";
import { useEffect, useState } from "react";
import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export default function AnalyticsPage() {
  const [trend, setTrend] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/analytics");
      const data = await res.json();
      setTrend(data?.trend ?? []);
    })();
  }, []);

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Analytics</h2>
      <div className="rounded bg-white/5 p-4">
        <h3 className="mb-2">Sentiment Trend</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend}>
              <Line type="monotone" dataKey="positive" stroke="#34d399" />
              <Line type="monotone" dataKey="neutral" stroke="#60a5fa" />
              <Line type="monotone" dataKey="negative" stroke="#f87171" />
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
              <XAxis dataKey="date" stroke="#cbd5e1" />
              <YAxis stroke="#cbd5e1" />
              <Tooltip />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}