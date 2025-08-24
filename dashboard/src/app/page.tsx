import Link from "next/link";

export default function Home() {
  return (
    <main className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link href="/inbox" className="block p-6 rounded bg-white/5 hover:bg-white/10">
          <h2 className="text-xl font-semibold">Inbox</h2>
          <p className="text-sm text-white/70">DMs & comments with AI reply, sentiment & emotion</p>
        </Link>
        <Link href="/review" className="block p-6 rounded bg-white/5 hover:bg-white/10">
          <h2 className="text-xl font-semibold">Draft Review</h2>
          <p className="text-sm text-white/70">Approve or edit AI-suggested replies</p>
        </Link>
        <Link href="/persona" className="block p-6 rounded bg-white/5 hover:bg-white/10">
          <h2 className="text-xl font-semibold">Persona Settings</h2>
          <p className="text-sm text-white/70">Tone, emoji usage, and style</p>
        </Link>
        <Link href="/analytics" className="block p-6 rounded bg-white/5 hover:bg-white/10">
          <h2 className="text-xl font-semibold">Analytics</h2>
          <p className="text-sm text-white/70">CSAT, sentiment trends, response times</p>
        </Link>
      </div>
    </main>
  );
}