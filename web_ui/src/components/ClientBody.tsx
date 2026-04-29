// src/components/ClientBody.tsx
"use client";

import { useAppTheme } from "../app/context/ThemeContext";
import Navbar from "./Navbar";

export default function ClientBody({
  children,
}: {
  children: React.ReactNode;
}) {
  const { T, isDarkMode } = useAppTheme();

  return (
    <body
      className={isDarkMode ? "dark" : ""}
      style={{
        backgroundColor: T.bg,
        color: T.text,
        minHeight: "100vh",
        transition: "background-color 0.3s ease",
      }}
    >
      <Navbar />
      <main>{children}</main>
    </body>
  );
}
