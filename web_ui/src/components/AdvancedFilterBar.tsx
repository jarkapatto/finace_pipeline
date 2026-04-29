"use client";
import React from "react";
import { useAppTheme } from "../app/context/ThemeContext";

// 💡 1. อัปเดต State ให้มี dateColumn ควบคู่กับ month/day
export interface FilterState {
  dateColumn: string; // เลือกว่าจะกรองคอลัมน์ไหน
  month: string;
  day: string;
  searchField: string;
  searchValue: string;
}

interface Props {
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
}

export default function AdvancedFilterBar({ filters, setFilters }: Props) {
  const { T, isDarkMode } = useAppTheme();

  const days = Array.from({ length: 31 }, (_, i) => (i + 1).toString().padStart(2, "0"));

  const handleChange = (field: keyof FilterState, value: string) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const clearFilters = () => {
    setFilters({ dateColumn: "pay_date", month: "", day: "", searchField: "all", searchValue: "" });
  };

  const activeFiltersCount = Object.values(filters).filter(v => v !== "" && v !== "all" && v !== "pay_date").length;

  return (
    <div
      className="flex flex-wrap md:flex-nowrap items-end gap-4 p-5 rounded-2xl border mb-6 transition-all shadow-sm"
      style={{ backgroundColor: T.surface, borderColor: T.border }}
    >
      
      {/* 📅 กลุ่มกรองวันที่ (เลือกคอลัมน์ + เดือน + วัน) */}
      <div className="flex flex-col gap-1.5 flex-grow max-w-[400px]">
        <label className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: T.muted }}>
          📅 กรองวันที่
        </label>
        <div className="flex w-full">
          {/* เลือกคอลัมน์ */}
          <select
            value={filters.dateColumn}
            onChange={(e) => handleChange("dateColumn", e.target.value)}
            className="px-3 py-2 rounded-l-xl border-y border-l text-sm focus:outline-none transition-all cursor-pointer border-r-0"
            style={{ backgroundColor: T.surface2 || T.bg, borderColor: T.border, color: T.text, width: '130px' }}
          >
            <option value="pay_date">💸 วันที่สั่งจ่าย</option>
            <option value="actual_pay_date">📅 วันที่จ่าย</option>
            <option value="check_passed_date">✅ วันที่เช็คผ่าน</option>
          </select>
          
          {/* เลือกเดือน */}
          <input
            type="month"
            value={filters.month}
            onChange={(e) => handleChange("month", e.target.value)}
            className="px-2 py-2 border text-sm focus:outline-none focus:ring-2 focus:ring-[#3b82f6]/50 transition-all border-r-0"
            style={{ backgroundColor: T.bg, borderColor: T.border, color: T.text, colorScheme: isDarkMode ? "dark" : "light" }}
          />

          {/* เลือกวัน */}
          <select
            value={filters.day}
            onChange={(e) => handleChange("day", e.target.value)}
            className="px-2 py-2 rounded-r-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#3b82f6]/50 transition-all cursor-pointer"
            style={{ backgroundColor: T.bg, borderColor: T.border, color: T.text, width: '100px' }}
          >
            <option value="">ทุกวัน</option>
            {days.map((d) => <option key={d} value={d}>วันที่ {parseInt(d)}</option>)}
          </select>
        </div>
      </div>

      {/* 🔍 Smart Search (ค้นหาข้อความ) */}
      <div className="flex flex-col gap-1.5 flex-grow">
        <label className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: T.muted }}>
          🔍 ค้นหาข้อมูล
        </label>
        <div className="flex w-full">
          <select
            value={filters.searchField}
            onChange={(e) => handleChange("searchField", e.target.value)}
            className="px-3 py-2 rounded-l-xl border-y border-l text-sm focus:outline-none transition-all cursor-pointer border-r-0"
            style={{ backgroundColor: T.surface2 || T.bg, borderColor: T.border, color: T.text, width: '130px' }}
          >
            <option value="all">🌐 ทุกคอลัมน์</option>
            <option value="pv_no">📄 เลข PV</option>
            <option value="receiver">👤 ชื่อผู้รับ</option>
            <option value="ac_no">🏦 เลขบัญชี</option>
            <option value="amount">💰 จำนวนเงิน</option>
            <option value="details">📝 รายละเอียด</option>
            <option value="print_no">🖨️ เลขที่พิมพ์</option>
          </select>
          
          <input
            type="text"
            placeholder={filters.searchField === 'all' ? "ค้นหา..." : "พิมพ์คำค้นหา..."}
            value={filters.searchValue}
            onChange={(e) => handleChange("searchValue", e.target.value)}
            className="px-4 py-2 rounded-r-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#3b82f6]/50 transition-all flex-grow w-full min-w-[150px]"
            style={{ backgroundColor: T.bg, borderColor: T.border, color: T.text }}
          />
        </div>
      </div>

      {/* 🗑️ ปุ่มล้างตัวกรอง */}
      {activeFiltersCount > 0 && (
        <button
          onClick={clearFilters}
          className="px-4 py-2 h-[38px] text-xs font-bold rounded-xl transition-all hover:bg-red-500/10 hover:text-red-500 whitespace-nowrap"
          style={{ color: T.danger }}
        >
          ล้าง
        </button>
      )}
    </div>
  );
}