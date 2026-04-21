import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "../components/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: 'ETL Project',
  description: 'AI Check Scanner & Reconciler',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      {/* ใส่ pt-24 (padding-top) ที่ body เพื่อไม่ให้เนื้อหาเว็บโดน Navbar บัง */}
      <body className="bg-[#0b1120] text-white min-h-screen relative">
        
        {/* เรียกใช้ Navbar ตรงนี้ มันจะลอยอยู่ทุกหน้าอัตโนมัติ! */}
        <Navbar /> 
        
        {/* เนื้อหาของแต่ละ page.tsx จะมาโผล่ใน children นี้ */}
        <main>
          {children}
        </main>

      </body>
    </html>
  );
}
