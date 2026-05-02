"use client";
import React, { useState, useEffect, useMemo } from "react";
import { useAppTheme } from '../context/ThemeContext';
import Box from "@mui/material/Box/Box";
import Typography from "@mui/material/Typography/Typography";
import { Button } from "@mui/material";
import BankModal from "@/src/components/BankModal";
import axios from "axios";
import AccountManager from "@/src/components/AccountManager";

// ─── Interfaces ───
interface BankAccount {
  id: number;
  account_no: string;
  account_name?: string;
  company_group?: string;
  current_balance: number;
  balance1DayAgo: number;
  balance2DaysAgo: number;
  is_active?: boolean;  
  sort_order?: number;
}

interface Invoice {
  id: number;
  ac_no: string;
  pay_date: string;
  amount: number | string;
  is_processed: boolean;
}
const groupColors = [
    '#3b82f6', // ฟ้า Blue
    '#a855f7', // ม่วง Purple
    '#ec4899', // ชมพู Pink
    '#10b981', // เขียว Emerald
    '#f59e0b', // ส้ม Amber
    '#06b6d4', // ฟ้าอมเขียว Cyan
    '#ef4444', // แดง Red
    '#CD853F',  // น้ำตาล Tan
    '#4682B4',   // น้ำเงิน Navy
    '#006400',  // เขียวเข้ม Dark Green
  ];

  const COMPANY_GROUPS = [
    { value: "ไทยยนต์", label: "ไทยยนต์" },
    { value: "ไทยยนต์ทรัค", label: "ไทยยนต์ทรัค" },
    { value: "T.T.COM", label: "T.T.COM" },
    { value: "ไทยยนต์ ออโต้โมทีฟ", label: "ไทยยนต์ ออโต้โมทีฟ" },
    { value: "มิตซู", label: "มิตซู" },
    { value: "บ.ทีเพ้นท์", label: "บ.ทีเพ้นท์" },
    { value: "ทีทีแอ็ต", label: "ทีทีแอ็ต" },
    { value: "ที.ปิโตรเลียม", label: "ที.ปิโตรเลียม" },
    { value: "ยอดทะลุเป้าคอฟฟี่", label: "ยอดทะลุเป้าคอฟฟี่" },
    { value: "ขอนแก่น", label: "ขอนแก่น" },
    { value: "ในเครือ", label: "ในเครือ" },
  ];


export default function CashFlowDashboard() {
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const { T, isDarkMode } = useAppTheme();
  const fetchData = async () => {
    setLoading(true);
    try {
      console.log("[FETCH] 📥 กำลังดึงข้อมูลจาก API...");
      const [banksRes, invoicesRes] = await Promise.all([
        fetch("http://127.0.0.1:8000/api/banks"),
        fetch("http://127.0.0.1:8000/api/invoices"),
      ]);
      const banksData = await banksRes.json();
      console.log("[FETCH] 🏦 ข้อมูล Banks ที่ได้จาก API (ตัวแรก):", banksData[0]);
      console.log("[FETCH] 🔍 เช็ค Field is_active:", banksData.map((b: any) => ({ id: b.id, active: b.is_active })));
      const invoicesData = await invoicesRes.json();
      setBanks(banksData);
      setInvoices(invoicesData);
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 💡 แก้ไข 1: เจนวันที่เป็นรูปแบบ YYYY-MM-DD เพื่อกันการรวมยอดข้ามปี
  const dates = useMemo(() => {
    const arr = [];
    const today = new Date();
    for (let i = 0; i < 10; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const day = d.getDate().toString().padStart(2, "0");
      const month = (d.getMonth() + 1).toString().padStart(2, "0");
      const year = d.getFullYear(); // ดึงปีมาด้วย
      arr.push(`${year}-${month}-${day}`);
    }
    return arr;
  }, []);

  const [isBankOpen, setIsBankOpen] = useState(false);
  const [isManageOpen, setIsManageOpen] = useState(false);  
  const fetchBanks = async (updatedId?: number, updatedStatus?: boolean) => {
  // 1. ถ้ามีการส่ง ID มา (กดสวิตช์) ให้เปลี่ยนที่หน้าจอทันที ไม่ต้องรอ API
  if (updatedId !== undefined) {
    setBanks((prev) => 
      prev.map((bank) => 
        bank.id === updatedId ? { ...bank, is_active: updatedStatus } : bank
      )
    );
  }

  // 2. ดึงข้อมูลจริงจากหลังบ้านมาซิงค์ (ใช้ fetchData ตัวเดิมที่มีอยู่แล้ว)
  await fetchData(); 
};


  // 💡 แมตช์ข้อมูลและทำความสะอาดตัวเลข+วันที่
  const accountsData = useMemo(() => {
    console.log("🏦 Data from API:", banks);
    const activeBanksOnly = banks.filter(
      (b) => b.is_active !== false && String(b.is_active) !== 'f'
    );

    // 🎯 2. เอาเฉพาะตัวที่กรองแล้วมาเรียงลำดับ (เปลี่ยนจาก banks เป็น activeBanksOnly)
  const sorted = [...activeBanksOnly].sort((a, b) => {
  console.log(`บัญชี: ${a.account_no}, ลำดับ: ${a.sort_order}`);
  const groupA = a.company_group || "";
  const groupB = b.company_group || "";

  // 1. หาตำแหน่ง (Index) ของกลุ่มจากรายการ COMPANY_GROUPS
  // ถ้าหาไม่เจอ (กลุ่มใหม่ๆ) ให้ค่าเป็น 999 (ไปอยู่ล่างสุด)
  const indexA = COMPANY_GROUPS.findIndex(g => g.value === groupA);
  const indexB = COMPANY_GROUPS.findIndex(g => g.value === groupB);
  
  const priorityA = indexA === -1 ? 999 : indexA;
  const priorityB = indexB === -1 ? 999 : indexB;
  const orderA = a.sort_order ?? 999;
  const orderB = b.sort_order ?? 999;    

  // 🎯 เงื่อนไขที่ 1: เรียงตามตำแหน่งใน COMPANY_GROUPS (พี่ทำถูกแล้ว)
  if (priorityA !== priorityB) {
    return priorityA - priorityB;
  }

  // 🎯 2. แทรกตรงนี้ครับ: "ถ้าอยู่กลุ่มเดียวกัน ให้ดูที่เลขลำดับ (sort_order)"
  if (orderA !== orderB) {
    return orderA - orderB;
  }
  // 🎯 เงื่อนไขที่ 2: ถ้าอยู่กลุ่มเดียวกัน ให้เรียงตามเลขบัญชี
  return a.account_no.localeCompare(b.account_no);
});

    // 💡 1. ดึงวันที่แรกสุดของตารางออกมา (เพื่อเอาไว้เป็นจุดตัดอดีตทั้งหมด)
    const firstDateStr = dates[0]; 
    const firstDateTime = new Date(firstDateStr).getTime();

    return sorted.map((bank) => {
      const pendingInvoices = invoices.filter(
        (inv) => String(inv.ac_no).trim() === String(bank.account_no).trim(),
      );

      const dues: Record<string, number> = {};
      // เซ็ตค่าเริ่มต้นเป็น 0 สำหรับทุกๆ วัน
      dates.forEach((d) => (dues[d] = 0));

      pendingInvoices.forEach((inv) => {
        if (!inv.pay_date) return;
        
        // 💡 2. ดักรายการ! ถ้าถูกติ๊กผ่านไปแล้ว (is_processed = true) ให้ข้ามไปเลย ไม่ต้องเอามาคิด
        if (inv.is_processed) return;

        let fullDateKey = "";
        const pd = String(inv.pay_date);

        // ดึงวันที่ให้อยู่ในรูป YYYY-MM-DD เสมอ
        if (pd.includes("-")) {
          fullDateKey = pd.split("T")[0]; 
        } else if (pd.includes("/")) {
          const parts = pd.split("/");
          if (parts.length >= 3) {
            let y = parts[2];
            // ถ้าเป็นปี 69 (พ.ศ. แบบย่อ) แปลงกลับเป็น ค.ศ.
            if (y.length === 2) {
                y = String(Number(y) + 2500 - 543);
            } else if (Number(y) > 2500) {
                // ถ้าเป็น 2569
                y = String(Number(y) - 543);
            }
            fullDateKey = `${y}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
          }
        }

        // 💡 3. ลอจิกกวาดของเก่ามารวมในวันแรก!
        if (fullDateKey) {
          const invDateTime = new Date(fullDateKey).getTime();
          
          // ถ้าน้อยกว่าหรือเท่ากับวันแรกของตาราง (<= firstDateTime) 
          // ให้เปลี่ยน key ไปเป็นวันแรกสุดเลย เพื่อให้ยอดเงินมันไปกองรวมกัน
          if (invDateTime <= firstDateTime) {
            fullDateKey = firstDateStr;
          }
        }

        const rawAmount = String(inv.amount || "0")
          .replace(/,/g, "")
          .replace(/[^\d.-]/g, "");
        const cleanAmount = parseFloat(rawAmount) || 0;

        if (fullDateKey && dues[fullDateKey] !== undefined) {
          dues[fullDateKey] += cleanAmount;
        }
      });

      return {
        id: bank.id,
        accountNo: bank.account_no,
        name: bank.account_name || bank.account_no,
        group: bank.company_group || "อื่นๆ (ไม่ได้ระบุกลุ่ม)",
        currentBalance: Number(bank.current_balance) || 0,
        balance1DayAgo: Number(bank.balance1DayAgo) || 0,
        balance2DaysAgo: Number(bank.balance2DaysAgo) || 0,
        dues,
      };
    });
  }, [banks, invoices, dates]);

  const groupedAccounts = useMemo(() => {
    const groups = new Map<string, any[]>();
    accountsData.forEach((acc) => {
      if (!groups.has(acc.group)) {
        groups.set(acc.group, []);
      }
      groups.get(acc.group)?.push(acc);
    });
    return groups;
  }, [accountsData]);

  const metrics = useMemo(() => {
    let totalCash = 0;
    let totalDues = 0;
    let atRiskCount = 0;

    accountsData.forEach((acc) => {
      totalCash += acc.currentBalance;
      const accDues = Object.values(acc.dues).reduce(
        (sum, val) => sum + (val as number),
        0,
      );
      totalDues += accDues;
      if (acc.currentBalance - accDues < 0) atRiskCount++;
    });

    return { totalCash, totalDues, atRiskCount };
  }, [accountsData]);
  // 🌟 คำนวณยอดรวมทั้งหมด (Grand Total) - คัดมาเฉพาะบัญชีที่ Active!
  const grandTotals = useMemo(() => {
    let currentBal = 0;
    let bal1Day = 0;
    let bal2Days = 0;
    let totalNet = 0;
    const duesTotal: Record<string, number> = {};

    // เซ็ตค่าเริ่มต้นให้ทุกวันเป็น 0
    dates.forEach((d) => (duesTotal[d] = 0));

    // 🎯 วนลูปบวกเลขจาก accountsData (ซึ่งเรารู้อยู่แล้วว่ามันถูกกรองเอาเฉพาะบัญชีที่เปิดใช้งานมาแล้ว)
    accountsData.forEach((acc) => {
      currentBal += acc.currentBalance || 0;
      bal1Day += acc.balance1DayAgo || 0;
      bal2Days += acc.balance2DaysAgo || 0;

      let accTotalDues = 0;
      dates.forEach((d) => {
        const amt = acc.dues[d] || 0;
        duesTotal[d] += amt;
        accTotalDues += amt;
      });
      totalNet += (acc.currentBalance || 0) - accTotalDues;
    });
    
    return { currentBal, bal1Day, bal2Days, duesTotal, totalNet };
  }, [accountsData, dates]);

  const formatBaht = (num: number) =>
    `฿${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const [editingAccount, setEditingAccount] = useState<number | null>(null);
  const [editBalance, setEditBalance] = useState<string>("");
  
  const finalSaveBalance = async (
    accountNo: string | number,
    newValue: string | number,
  ) => {
    console.log("🚀 Sending Update for Account No:", accountNo);

    try {
      const cleanValue = parseFloat(String(newValue).replace(/,/g, ""));
      if (isNaN(cleanValue)) {
        alert("กรุณากรอกตัวเลขที่ถูกต้อง");
        return;
      }

      const safeAccountNo = encodeURIComponent(String(accountNo || "").trim());

      const res = await fetch(
        `http://127.0.0.1:8000/api/banks/${safeAccountNo}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ current_balance: cleanValue }),
        },
      );

      if (res.ok) {
        setEditingAccount(null);
        fetchData();
      } else {
        const err = await res.json();
        alert(`ล้มเหลว: ${err.detail}`);
      }
    } catch (err) {
      console.error("Update error:", err);
    }
  };

  const handleExportCashflow = async () => {
    try {
      const res = await fetch(
        "http://127.0.0.1:8000/api/export-cashflow-table",
      );
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `CashFlow_Report_${new Date().toISOString().split("T")[0]}.xlsx`;
      a.click();
    } catch (err) {
      alert("Export ไม่สำเร็จ");
    }
  };

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  
  const toggleGroup = (groupName: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupName]: !prev[groupName],
    }));
  };

  const getPastDateStr = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  
  
return (
      <div 
        className="min-h-screen font-sans pb-20 transition-all duration-300"
        style={{ backgroundColor: T.bg, color: T.text }}
      >
        {/* ── Background Grid ── */}
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            backgroundImage: "linear-gradient(rgba(59,130,246,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.03) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        <div className="max-w-[1600px] mx-auto px-6 py-10 relative z-10">
          
          {/* ── 1. HEADER SECTION ── */}
          <div className="flex justify-between items-center mb-10">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center text-2xl shadow-[0_0_30px_rgba(59,130,246,0.4)]">
                💸
              </div>
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight">
                  Cash Flow <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#3b82f6] to-[#06b6d4]">Projection</span>
                </h1>
                <p className="text-sm mt-1 font-medium" style={{ color: T.muted }}>
                  ระบบวิเคราะห์กระแสเงินสดแยกตามกลุ่มธุรกิจ
                </p>
              </div>
            </div>

            {/* ── 2. BUTTON ACTIONS (Header Right) ── */}
            <div className="flex items-center gap-4">
              <button
                onClick={handleExportCashflow}
                className="px-5 py-2.5 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 shadow-md hover:shadow-blue-500/20 active:scale-95 border"
                style={{ backgroundColor: T.surface, borderColor: T.border, color: T.text, backdropFilter: 'blur(10px)' }}
              >
                <span className="text-lg">📥</span> Export Excel
              </button>

              <button
                onClick={() => setIsBankOpen(true)}
                className="px-5 py-2.5 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 shadow-md hover:shadow-blue-500/20 active:scale-95 border"
                style={{ backgroundColor: T.surface, borderColor: T.border, color: T.text }}
              >
                <span className="text-lg">➕</span> เพิ่มธนาคาร
              </button>
              <button
                onClick={() => setIsManageOpen(true)}
                className="px-5 py-2.5 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 shadow-md hover:shadow-blue-500/20 active:scale-95 border"
                style={{ backgroundColor: T.surface, borderColor: T.border, color: T.text }}
              >
                ⚙️ จัดการบัญชี
              </button>
            </div>
          </div>
        </div>
        <AccountManager 
          open={isManageOpen} 
          onClose={() => setIsManageOpen(false)} 
          banks={banks} 
          onRefresh={fetchBanks} 
        />  
        {/* ── 4. MODALS (ไว้นอกสุดเพื่อไม่ให้กระทบ Layout) ── */}
        <BankModal 
          open={isBankOpen} 
          onClose={() => setIsBankOpen(false)} 
          onSuccess={fetchBanks} 
        />

        {/* ── KPI CARDS ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* 💡 3. การ์ดต่างๆ: ให้พื้นหลังและเส้นขอบล้อตามโหมด */}
          <div className="rounded-2xl p-6 relative overflow-hidden transition-all" style={{ backgroundColor: T.surface, border: `1px solid ${T.border}` }}>
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#3b82f6] to-[#06b6d4]"></div>
            <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: T.muted }}>
              เงินสดคงเหลือรวม (Current)
            </p>
            <p className="text-3xl font-mono font-bold" style={{ color: T.accent }}>
              {formatBaht(metrics.totalCash)}
            </p>
          </div>
          
          <div className="rounded-2xl p-6 relative overflow-hidden transition-all" style={{ backgroundColor: T.surface, border: `1px solid ${T.border}` }}>
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#f59e0b] to-[#fb923c]"></div>
            <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: T.muted }}>
              เช็ครอตัดบัญชี (Next 10 Days)
            </p>
            <p className="text-3xl font-mono font-bold" style={{ color: T.warning }}>
              {formatBaht(metrics.totalDues)}
            </p>
          </div>

          <div
            className={`rounded-2xl p-6 relative overflow-hidden transition-all ${metrics.atRiskCount > 0 ? "shadow-[0_0_30px_rgba(239,68,68,0.15)]" : ""}`}
            style={{ backgroundColor: T.surface, border: `1px solid ${metrics.atRiskCount > 0 ? T.danger : T.border}` }}
          >
            <div className={`absolute top-0 left-0 w-full h-1 ${metrics.atRiskCount > 0 ? "bg-gradient-to-r from-[#ef4444] to-[#f87171] animate-pulse" : "bg-[#10b981]"}`}></div>
            <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: T.muted }}>
              บัญชีเสี่ยงติดลบ (At Risk)
            </p>
            <div className="flex items-end gap-3">
              <p className="text-3xl font-mono font-bold" style={{ color: metrics.atRiskCount > 0 ? T.danger : T.success }}>
                {metrics.atRiskCount}{" "}
                <span className="text-xl font-sans font-medium" style={{ color: T.muted }}>
                  บัญชี
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* ── THE MATRIX TABLE ── */}
        <div className="rounded-[20px] shadow-2xl overflow-hidden transition-all" style={{ backgroundColor: T.surface, border: `1px solid ${T.border}` }}>
          <div className="px-6 py-4 flex justify-between items-center" style={{ borderBottom: `1px solid ${T.border}` }}>
            <h2 className="font-bold text-[15px]" style={{ color: T.text }}>
              ตารางวิเคราะห์กระแสเงินสดรายบัญชี
            </h2>
          </div>

          <div className="overflow-x-auto rounded-xl shadow-2xl">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              {/* ── ส่วนหัวตาราง ── */}
              <thead>
                <tr className="text-xs uppercase tracking-wider text-left" style={{ backgroundColor: T.bg, color: T.muted, borderBottom: `1px solid ${T.border}` }}>
                  {/* 💡 Sticky Column ต้องบังคับสีพื้นหลังให้ทึบ จะได้ไม่โปร่งแสงเห็นตัวหนังสือข้างล่าง */}
                  <th className="sticky left-0 z-10 px-6 py-3 w-[250px] min-w-[250px] shadow-[4px_0_10px_rgba(0,0,0,0.1)]" style={{ backgroundColor: T.surface }}>
                    รายละเอียดบัญชี
                  </th>
                  <th className="px-4 py-4 font-semibold text-right w-[50px] min-w-[50px]">
                      {getPastDateStr(2)}
                  </th>
                  <th className="px-4 py-4 font-semibold text-right w-[50px] min-w-[50px]">
                      {getPastDateStr(1)}
                  </th>
                  <th className="px-4 py-4 font-semibold text-right w-[50px] min-w-[50px]" style={{ color: T.accent }}>
                      {getPastDateStr(0)}
                    <span className="block text-[10px] opacity-80 mt-1" style={{ color: T.accent }}>วันนี้</span>
                  </th>

                  {dates.map((fullDate, i) => {
                    const [, month, day] = fullDate.split("-");
                    const displayDate = `${day}/${month}`;
                    return (
                      <th key={fullDate} className="px-4 py-4 font-semibold text-right" style={{ color: i === 0 ? T.warning : T.muted }}>
                        {displayDate}
                      </th>
                    );
                  })}
                  <th className="sticky right-0 z-20 px-6 py-3 font-semibold text-right shadow-[-4px_0_10px_rgba(0,0,0,0.1)]" style={{ backgroundColor: T.surface, color: T.success }}>
                    ยอดคงเหลือ
                  </th>
                </tr>
              </thead>

              {/* ── ส่วนข้อมูล ── */}
              <tbody className="text-sm">
                {Array.from(groupedAccounts).map(([groupName, accounts], index) => {
                  const isExpanded = expandedGroups[groupName] === true;
                  const groupBalance = accounts.reduce((sum, acc) => sum + acc.currentBalance, 0);
                  const groupBalanceMinus2 = accounts.reduce((sum, acc) => sum + acc.balance2DaysAgo, 0);
                  const groupBalanceMinus1 = accounts.reduce((sum, acc) => sum + acc.balance1DayAgo, 0); 
                  const groupColor = groupColors[index % groupColors.length];
                  const groupDues: Record<string, number> = {};
                  dates.forEach((date) => {
                    groupDues[date] = accounts.reduce((sum, acc) => sum + (acc.dues[date] || 0), 0);
                  });
                  const groupTotalDues = Object.values(groupDues).reduce((sum, val) => sum + val, 0);
                  const groupProjected = groupBalance - groupTotalDues;
                  
                  return (
                    <React.Fragment key={groupName}>
                      {/* 1. แถวหัวข้อกลุ่มธุรกิจ */}
                      <tr
                        className="cursor-pointer transition-colors select-none"
                        style={{ backgroundColor: isDarkMode ? '#1e293b' : '#e2e8f0', borderBottom: `2px solid ${groupColor}` }}
                        onClick={() => toggleGroup(groupName)}
                      >
                        {/* 💡 1. เปลี่ยนตัวหนังสือหัวข้อให้เป็น groupColor */}
                        <td colSpan={dates.length + 5} className="px-6 py-3 font-bold text-sm uppercase tracking-widest" style={{ color: groupColor }}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className={`text-xs transform transition-transform ${isExpanded ? "rotate-0" : "-rotate-90"}`} style={{ color: T.muted }}>▼</span>
                              {/* 💡 2. ลบจุดสี่เหลี่ยมที่ซ้ำซ้อนออก เหลือแค่อันที่ใช้ groupColor */}
                              <span className="w-2 h-2 rounded-sm shadow-sm" style={{ backgroundColor: groupColor }}></span>  
                              กลุ่มธุรกิจ: {groupName}
                              <span className="text-xs font-normal ml-2" style={{ color: T.muted }}>({accounts.length} บัญชี)</span>
                            </div>
                            {!isExpanded && (
                              <span className="text-xs font-mono" style={{ color: T.muted }}>
                                เหลือรวม: {groupProjected.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* 2. รายการบัญชีในกลุ่ม (ปล่อยไว้เหมือนเดิมเลยครับ) */}
                      {isExpanded &&
                        accounts.map((acc) => {
                          const totalDues = (Object.values(acc.dues) as number[]).reduce((sum: number, val: number) => sum + val, 0);
                          const projectedBalance = acc.currentBalance - totalDues;
                          const isRisk = projectedBalance < 0;
                          let runningBalance = acc.currentBalance;
                          return (
                            <tr key={acc.id} className="transition-colors group" style={{ borderBottom: `1px solid ${T.border}` }}>
                              <td className="sticky left-0 z-10 px-6 py-3 w-[250px] min-w-[250px] shadow-[4px_0_10px_rgba(0,0,0,0.05)]" style={{ backgroundColor: T.surface }}>
                                <div className="flex items-start gap-3">
                                  <div className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${isRisk ? "bg-[#ef4444] animate-pulse" : "bg-[#10b981]"}`}></div>
                                  <div className="min-w-0 overflow-hidden">
                                    <p className="font-bold truncate transition-colors" title={acc.accountNo} style={{ color: T.text }}>
                                      {acc.accountNo}
                                    </p>
                                    <p className="text-xs mt-0.5 truncate" title={acc.name} style={{ color: T.muted }}>
                                      {acc.name}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-4 text-right font-mono w-[100px] min-w-[100px] truncate" style={{ color: T.muted }}>
                                {acc.balance2DaysAgo.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </td>

                              <td className="px-4 py-4 text-right font-mono w-[100x] min-w-[100x] truncate" style={{ color: T.muted }}>
                                {acc.balance1DayAgo.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </td>

                              {/* 💡 3. ตัวเลขยอดเงินที่กด Edit ได้ ผมให้ดึง groupColor มาใช้เลย จะได้เข้าธีมกลุ่มสุดๆ */}
                              <td
                                className="px-4 py-4 text-right font-mono font-medium cursor-pointer transition-all w-[130px] min-w-[130px] truncate group/edit"
                                style={{ color: groupColor, borderRight: `1px solid ${T.border}` }}
                                onClick={() => {
                                  if (editingAccount !== acc.id) {
                                    setEditingAccount(acc.id);
                                    setEditBalance(acc.currentBalance.toString());
                                  }
                                }}
                              >
                                {editingAccount === acc.id ? (
                                  <input
                                    autoFocus
                                    className="w-full max-w-[100px] border px-2 py-1 rounded focus:outline-none"
                                    style={{ backgroundColor: T.bg, borderColor: groupColor, color: T.text }}
                                    value={editBalance}
                                    onChange={(e) => setEditBalance(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") finalSaveBalance(acc.id, editBalance);
                                      if (e.key === "Escape") setEditingAccount(null);
                                    }}
                                    onBlur={() => setEditingAccount(null)}
                                  />
                                ) : (
                                  <div className="flex justify-end items-center gap-2" title="คลิกเพื่อแก้ไขยอดยกมาวันนี้">
                                    <span className="opacity-0 group-hover/edit:opacity-100 text-xs" style={{ color: groupColor }}>✎</span>
                                    {acc.currentBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                                  </div>
                                )}
                              </td>
                              
                              {dates.map((date) => {
                                const amount = acc.dues[date];
                                let isOverdrawn = false;
                                if (amount > 0) {
                                  runningBalance -= amount;
                                  if (runningBalance < 0) isOverdrawn = true;
                                }

                                return (
                                  <td key={date} className="px-4 py-4 text-right font-mono" style={{ borderLeft: `1px solid ${T.border}` }}>
                                    {amount > 0 ? (
                                      <span className={`px-2 py-1 rounded-md font-bold transition-colors ${isOverdrawn ? "bg-[#ef4444] text-white" : "bg-[#fcd34d] text-[#0f172a]"}`}>
                                        -{amount.toLocaleString("en-US")}
                                      </span>
                                    ) : (
                                      <span style={{ color: T.muted }}>-</span>
                                    )}
                                  </td>
                                );
                              })}

                              <td className="sticky right-0 z-10 px-6 py-3 text-right font-mono font-bold shadow-[-4px_0_10px_rgba(0,0,0,0.05)]" style={{ backgroundColor: T.surface }}>
                                <div className={`inline-flex items-center px-3 py-1.5 rounded-lg ${isRisk ? "bg-[#ef4444]/10 text-[#ef4444]" : "bg-[#10b981]/10 text-[#10b981]"}`}>
                                  {projectedBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                                </div>
                              </td>
                            </tr>
                          );
                        })}

                      {/* 3. แถวรวมยอด (Subtotal) */}
                      {/* 💡 4. เปลี่ยนสีเส้นคั่นข้างล่างสุดให้เป็น groupColor (ย้ายคอมเมนต์มาไว้ตรงนี้แทน!) */}
                      {isExpanded && (
                        <tr className="font-bold" style={{ backgroundColor: isDarkMode ? '#0f172a' : '#f8fafc', borderBottom: `2px solid ${groupColor}` }}>
                          <td className="px-6 py-4 text-right" style={{ color: T.muted }}>รวมกลุ่ม {groupName}</td>
                          <td className="px-4 py-4 text-right font-mono" style={{ color: T.muted }}>
                            {groupBalanceMinus2.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-4 py-4 text-right font-mono" style={{ color: T.muted }}>
                            {groupBalanceMinus1.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </td>
                          {/* 💡 5. สียอดเงินรวม เปลี่ยนให้ล้อตามกลุ่มธุรกิจ */}
                          <td className="px-4 py-4 text-right font-mono" style={{ color: groupColor, borderRight: `1px solid ${T.border}` }}>
                            {groupBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </td>
                          {dates.map((date) => (
                            <td key={date} className="px-4 py-4 text-right font-mono" style={{ color: T.warning }}>
                              {groupDues[date] > 0 ? `-${groupDues[date].toLocaleString("en-US")}` : "-"}
                            </td>
                          ))}
                          <td className="px-6 py-4 text-right font-mono" style={{ color: groupProjected < 0 ? T.danger : T.success }}>
                            {groupProjected.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
              {/* 🌟 แถวสรุปรวมทั้งหมด (Grand Total) */}
              <tfoot 
                className="sticky bottom-0 z-20 shadow-[0_-4px_10px_-2px_rgba(0,0,0,0.1)] text-sm"
                style={{ backgroundColor: T.surface, backdropFilter: 'blur(12px)' }}
              >
                <tr>
                  {/* 💡 จุดสำคัญ: ถ้าคอลัมน์ชื่อบัญชีของพี่มีแค่ช่องเดียว ให้เปลี่ยน colSpan={2} เป็น colSpan={1} คอลัมน์มันถึงจะตรงกันเป๊ะครับ! */}
                  <td 
                    colSpan={1} 
                    className="px-4 py-3 text-right font-black border-r border-t-2" 
                    style={{ borderColor: T.border, borderTopColor: T.accent, color: T.text }}
                  >
                    รวมกระแสเงินสด
                  </td>
                  
                  <td className="px-4 py-3 text-right font-bold border-r border-t-2" style={{ borderColor: T.border, borderTopColor: T.accent, color: T.text }}>
                    {formatBaht(grandTotals.bal2Days)}
                  </td>
                  
                  <td className="px-4 py-3 text-right font-bold border-r border-t-2" style={{ borderColor: T.border, borderTopColor: T.accent, color: T.text }}>
                    {formatBaht(grandTotals.bal1Day)}
                  </td>
                  
                  <td className="px-4 py-3 text-right font-black border-r border-t-2" style={{ borderColor: T.border, borderTopColor: T.accent, color: '#10b981' }}>
                    {formatBaht(grandTotals.currentBal)}
                  </td>
                  
                  {/* ยอดที่ต้องจ่ายรายวัน */}
                  {dates.map((d) => (
                    <td key={`grand-${d}`} className="px-4 py-3 text-right font-bold border-r border-t-2" style={{ borderColor: T.border, borderTopColor: T.accent, color: '#ef4444' }}>
                      {grandTotals.duesTotal[d] > 0 ? formatBaht(grandTotals.duesTotal[d]) : "-"}
                    </td>
                  ))}

                  {/* 🎯 ยอดคงเหลือท้ายสุด (หลังหักหนี้ทั้งหมด) */}
                  <td className="px-4 py-3 text-right font-black border-t-2" style={{ borderColor: T.border, borderTopColor: T.accent, color: grandTotals.totalNet < 0 ? '#ef4444' : '#3b82f6' }}>
                    {formatBaht(grandTotals.totalNet)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
  );
}