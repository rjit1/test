import "../../styles/globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gurtoys Inbox",
  description: "AI + Human inbox for Instagram DMs & comments",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <div className="max-w-7xl mx-auto p-4">
          <header className="mb-6 flex items-center justify-between">
            <h1 className="text-2xl font-semibold">Gurtoys Dashboard</h1>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}