import type { Metadata } from "next";
import { Geist } from "next/font/google";
import AppShell from "@/components/appshell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EigenTSAR | Pengenalan Wajah",
  description: "Aplikasi pengenalan wajah menggunakan metode PCA.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
