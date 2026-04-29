import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "../components/Navbar";
import { ThemeProvider } from "./context/ThemeContext"; // 💡 1. Import เข้ามา (แก้ path ให้ตรงด้วยนะ)
import { useAppTheme } from "./context/ThemeContext";
import ClientBody from "../components/ClientBody";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ETL Project",
  description: "AI Check Scanner & Reconciler",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      <ThemeProvider>
        {/* 💡 ใช้ ClientBody คลุมแทน body ปกติ */}
        <ClientBody>{children}</ClientBody>
      </ThemeProvider>
    </html>
  );
} 
