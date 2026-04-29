"use client";
import React, { createContext, useContext, useState, useEffect } from "react";

// 🎨 1. ย้ายธีมสีทั้งหมดมาเก็บไว้ที่นี่!
const darkTheme = {
  bg: "#070b14",
  surface: "rgba(15, 23, 42, 0.65)",
  text: "#f8fafc",
  muted: "#94a3b8",
  border: "rgba(255, 255, 255, 0.1)",
  accent: "#3b82f6",
  accent2: "#06b6d4",
  success: "#10b981",
  warning: "#f59e0b",
  danger: "#ef4444",
};

const lightTheme = {
  bg: "#f1f5f9",
  surface: "#ffffff",
  text: "#0f172a",
  muted: "#64748b",
  border: "rgba(0, 0, 0, 0.1)",
  accent: "#2563eb",
  accent2: "#0891b2",
  success: "#059669",
  warning: "#d97706",
  danger: "#dc2626",
};

// 📻 2. สร้างโครงเสาสัญญาณ
const ThemeContext = createContext<any>(null);

// 📡 3. สร้างตัวกระจายสัญญาณ (Provider)
export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [isDarkMode, setIsDarkMode] = useState(true);

  // 💡 ฟังก์ชันสำหรับจัดการ Class ในแท็ก <html>
  const updateHtmlClass = (isDark: boolean) => {
    if (isDark) {
      document.documentElement.classList.add("dark");
      document.documentElement.style.colorScheme = "dark";
    } else {
      document.documentElement.classList.remove("dark");
      document.documentElement.style.colorScheme = "light";
    }
  };

  // 💡 โหลดค่าที่เคยเลือกไว้
  useEffect(() => {
    const savedTheme = localStorage.getItem("app_theme");
    const mode = savedTheme ? savedTheme === "dark" : true;
    setIsDarkMode(mode);
    updateHtmlClass(mode); // 🎯 พ่นคลาสตอนโหลดหน้าเว็บ
  }, []);

  const toggleTheme = () => {
    setIsDarkMode((prev) => {
      const newMode = !prev;
      localStorage.setItem("app_theme", newMode ? "dark" : "light");
      updateHtmlClass(newMode); // 🎯 พ่นคลาสตอนกดสลับ
      return newMode;
    });
  };

  const T = isDarkMode ? darkTheme : lightTheme;

  return (
    <ThemeContext.Provider value={{ isDarkMode, toggleTheme, T }}>
        {children}
    </ThemeContext.Provider>
  );
};

export const useAppTheme = () => useContext(ThemeContext);
