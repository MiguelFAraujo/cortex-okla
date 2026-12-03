import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Cortex",
  description: "Nunca perca o que você aprendeu",
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}>
      <body className="min-h-screen bg-[#050508] text-zinc-100">
        <Sidebar />
        <main className="lg:ml-64 min-h-screen flex flex-col">
          <div className="flex-1 flex flex-col pt-14 lg:pt-0">
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}
