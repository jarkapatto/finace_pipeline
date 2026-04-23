"use client";
import React, { useState, useEffect, useMemo } from "react";

// ─── Interfaces ───
interface BankAccount {
  id: number;
  account_no: string;
  account_name?: string;
  company_group?: string;
  current_balance: number;
  balance1DayAgo: number;
  balance2DaysAgo: number;
}

interface Invoice {
  id: number;
  ac_no: string;
  pay_date: string;
  amount: number | string;
  is_processed: boolean;
}

export default function CashFlowDashboard() {
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [banksRes, invoicesRes] = await Promise.all([
        fetch("http://127.0.0.1:8000/api/banks"),
        fetch("http://127.0.0.1:8000/api/invoices"),
      ]);
      const banksData = await banksRes.json();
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
    for (let i = -1; i < 10; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const day = d.getDate().toString().padStart(2, "0");
      const month = (d.getMonth() + 1).toString().padStart(2, "0");
      const year = d.getFullYear(); // ดึงปีมาด้วย
      arr.push(`${year}-${month}-${day}`);
    }
    return arr;
  }, []);

  // 💡 แมตช์ข้อมูลและทำความสะอาดตัวเลข+วันที่
  // 💡 แมตช์ข้อมูลและทำความสะอาดตัวเลข+วันที่
  const accountsData = useMemo(() => {
    console.log("🏦 Data from API:", banks);
    const sorted = [...banks].sort((a, b) => {
      const groupA = a.company_group || "";
      const groupB = b.company_group || "";

      if (groupA === "ไทยยนต์" && groupB !== "ไทยยนต์") return -1;
      if (groupA !== "ไทยยนต์" && groupB === "ไทยยนต์") return 1;

      return (Number(a.id) || 0) - (Number(b.id) || 0);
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
    <div className="min-h-screen bg-[#070b14] font-sans text-[#e2e8f0] pb-20">
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(59,130,246,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.03) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      ></div>

      <div className="max-w-[1600px] mx-auto px-6 py-10 relative z-10">
        {/* ── HEADER & KPI ── */}
        <div className="flex justify-between items-end mb-10">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center text-2xl shadow-[0_0_30px_rgba(59,130,246,0.4)]">
              💸
            </div>
            <div>
              <h1 className="text-3xl font-extrabold text-white tracking-tight">
                Cash Flow{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#3b82f6] to-[#06b6d4]">
                  Projection
                </span>
              </h1>
              <p className="text-[#64748b] text-sm mt-1 font-medium">
                ระบบวิเคราะห์กระแสเงินสดแยกตามกลุ่มธุรกิจ
              </p>
            </div>
          </div>
          <button
            onClick={handleExportCashflow}
            className="bg-[#151d30] border border-[#2d3748] hover:border-[#3b82f6] text-white px-5 py-2.5 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 shadow-lg"
          >
            📥 Export to Excel
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-[#0e1525] border border-[rgba(99,179,237,0.12)] rounded-2xl p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#3b82f6] to-[#06b6d4]"></div>
            <p className="text-[#64748b] text-xs font-bold uppercase tracking-widest mb-2">
              เงินสดคงเหลือรวม (Current)
            </p>
            <p className="text-3xl font-mono font-bold text-[#93c5fd]">
              {formatBaht(metrics.totalCash)}
            </p>
          </div>
          <div className="bg-[#0e1525] border border-[rgba(99,179,237,0.12)] rounded-2xl p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#f59e0b] to-[#fb923c]"></div>
            <p className="text-[#64748b] text-xs font-bold uppercase tracking-widest mb-2">
              เช็ครอตัดบัญชี (Next 10 Days)
            </p>
            <p className="text-3xl font-mono font-bold text-[#fcd34d]">
              {formatBaht(metrics.totalDues)}
            </p>
          </div>
          <div
            className={`bg-[#0e1525] border ${metrics.atRiskCount > 0 ? "border-[#ef4444]/50 shadow-[0_0_30px_rgba(239,68,68,0.15)]" : "border-[rgba(99,179,237,0.12)]"} rounded-2xl p-6 relative overflow-hidden`}
          >
            <div
              className={`absolute top-0 left-0 w-full h-1 ${metrics.atRiskCount > 0 ? "bg-gradient-to-r from-[#ef4444] to-[#f87171] animate-pulse" : "bg-[#10b981]"}`}
            ></div>
            <p className="text-[#64748b] text-xs font-bold uppercase tracking-widest mb-2">
              บัญชีเสี่ยงติดลบ (At Risk)
            </p>
            <div className="flex items-end gap-3">
              <p
                className={`text-3xl font-mono font-bold ${metrics.atRiskCount > 0 ? "text-[#fca5a5]" : "text-[#6ee7b7]"}`}
              >
                {metrics.atRiskCount}{" "}
                <span className="text-xl font-sans font-medium text-gray-500">
                  บัญชี
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* ── THE MATRIX TABLE ── */}
        <div className="bg-[#0e1525] border border-[rgba(99,179,237,0.12)] rounded-[20px] shadow-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[rgba(99,179,237,0.12)] bg-[#151d30]/50 flex justify-between items-center">
            <h2 className="font-bold text-[15px] text-white">
              ตารางวิเคราะห์กระแสเงินสดรายบัญชี
            </h2>
          </div>

          <div className="overflow-x-auto bg-[#0e1525] rounded-xl border border-[rgba(99,179,237,0.1)] shadow-2xl">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              {/* ── ส่วนหัวตาราง ── */}
              <thead>
                <tr className="bg-[#0f172a] text-[#64748b] text-xs uppercase tracking-wider text-left border-b border-[rgba(99,179,237,0.1)]">
                  <th className="sticky left-0 z-10 bg-[#0e1525] group-hover:bg-[#151d30] px-6 py-3 w-[250px] min-w-[250px] max-w-[250px] shadow-[4px_0_10px_rgba(0,0,0,0.2)]">
                    รายละเอียดบัญชี
                  </th>
                  <th className="px-4 py-4 font-semibold text-right w-[50px] min-w-[50px] max-w-[50px]">
                      {getPastDateStr(2)}
                  </th>
                  <th className="px-4 py-4 font-semibold text-right w-[50px] min-w-[50px] max-w-[50px]">
                      {getPastDateStr(1)}
                  </th>
                  <th className="px-4 py-4 font-semibold text-right text-[#3b82f6] w-[50px] min-w-[50px] max-w-[50px]">
                      {getPastDateStr(0)}
                    <span className="block text-[10px] text-[#3b82f6] opacity-80 mt-1">
                      วันนี้
                    </span>
                  </th>

                  {/* 💡 แก้ไข 3: แปลง YYYY-MM-DD กลับมาโชว์แค่ DD/MM บนหัวตาราง */}
                  {dates.map((fullDate, i) => {
                    const [, month, day] = fullDate.split("-");
                    const displayDate = `${day}/${month}`;
                    return (
                      <th
                        key={fullDate}
                        className={`px-4 py-4 font-semibold text-right ${i === 0 ? "text-[#fcd34d]" : ""}`}
                      >
                        {displayDate}
                      </th>
                    );
                  })}
                  <th className="sticky right-0 z-20 bg-[#0f172a] px-6 py-3 font-semibold text-right text-[#6ee7b7] shadow-[-4px_0_10px_rgba(0,0,0,0.2)]">
                    ยอดคงเหลือ
                  </th>
                </tr>
              </thead>

              {/* ── ส่วนข้อมูล ── */}
              <tbody className="text-sm">
                {Array.from(groupedAccounts).map(([groupName, accounts]) => {
                  const isExpanded = expandedGroups[groupName] === true;
                  
                  const groupBalance = accounts.reduce(
                    (sum, acc) => sum + acc.currentBalance,
                    0,
                  );
                  const groupBalanceMinus2 = accounts.reduce((sum, acc) => sum + acc.balance2DaysAgo, 0);
                  const groupBalanceMinus1 = accounts.reduce((sum, acc) => sum + acc.balance1DayAgo, 0); 
                  const groupDues: Record<string, number> = {};
                  dates.forEach((date) => {
                    groupDues[date] = accounts.reduce(
                      (sum, acc) => sum + (acc.dues[date] || 0),
                      0,
                    );
                  });
                  const groupTotalDues = Object.values(groupDues).reduce(
                    (sum, val) => sum + val,
                    0,
                  );
                  const groupProjected = groupBalance - groupTotalDues;
                  
                  return (
                    <React.Fragment key={groupName}>
                      {/* 1. แถวหัวข้อกลุ่มธุรกิจ */}
                      <tr
                        className="bg-[#1e293b] border-b border-[rgba(99,179,237,0.2)] cursor-pointer hover:bg-[#2d3748] transition-colors select-none"
                        onClick={() => toggleGroup(groupName)}
                      >
                        <td
                          colSpan={dates.length + 5}
                          className="px-6 py-3 font-bold text-[#93c5fd] text-sm uppercase tracking-widest"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span
                                className={`text-[#64748b] text-xs transform transition-transform ${isExpanded ? "rotate-0" : "-rotate-90"}`}
                              >
                                ▼
                              </span>
                              <span className="w-2 h-2 rounded-sm bg-[#3b82f6]"></span>
                              กลุ่มธุรกิจ: {groupName}
                              <span className="text-xs font-normal text-[#64748b] ml-2">
                                ({accounts.length} บัญชี)
                              </span>
                            </div>
                            {!isExpanded && (
                              <span className="text-[#94a3b8] text-xs font-mono">
                                เหลือรวม:{" "}
                                {groupProjected.toLocaleString("en-US", {
                                  minimumFractionDigits: 2,
                                })}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* 2. รายการบัญชีในกลุ่ม */}
                      {isExpanded &&
                        accounts.map((acc) => {
                          const totalDues = (
                            Object.values(acc.dues) as number[]
                          ).reduce((sum: number, val: number) => sum + val, 0);
                          const projectedBalance =
                            acc.currentBalance - totalDues;
                          const isRisk = projectedBalance < 0;
                          let runningBalance = acc.currentBalance;
                          return (
                            <tr
                              key={acc.id}
                              className="border-b border-[rgba(99,179,237,0.05)] hover:bg-[#151d30] transition-colors group"
                            >
                              <td className="sticky left-0 z-10 bg-[#0e1525] group-hover:bg-[#151d30] px-6 py-3 w-[250px] min-w-[250px] max-w-[250px] shadow-[4px_0_10px_rgba(0,0,0,0.2)]">
                                <div className="flex items-start gap-3">
                                  <div
                                    className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${isRisk ? "bg-[#ef4444] animate-pulse shadow-[0_0_10px_#ef4444]" : "bg-[#10b981]"}`}
                                  ></div>
                                  <div className="min-w-0 overflow-hidden">
                                    <p
                                      className="font-bold text-white group-hover:text-[#3b82f6] transition-colors truncate"
                                      title={acc.accountNo}
                                    >
                                      {acc.accountNo}
                                    </p>
                                    <p className="text-[#64748b] text-xs mt-0.5 truncate" title={acc.name}>
                                      {acc.name}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-4 text-right font-mono text-[#64748b] w-[100px] min-w-[100px] max-w-[100x] truncate">
                                {acc.balance2DaysAgo.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </td>

                              <td className="px-4 py-4 text-right font-mono text-[#64748b] w-[100x] min-w-[100x] max-w-[100x] truncate">
                                {acc.balance1DayAgo.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </td>

                              <td
                                className="px-4 py-4 text-right font-mono font-medium text-[#93c5fd] cursor-pointer group/edit hover:bg-[#1e293b]/50 transition-all border-r border-[rgba(99,179,237,0.1)] w-[130px] min-w-[130px] max-w-[130px] truncate"
                                onClick={() => {
                                  if (editingAccount !== acc.id) {
                                    setEditingAccount(acc.id);
                                    setEditBalance(
                                      acc.currentBalance.toString(),
                                    );
                                  }
                                }}
                              >
                                {editingAccount === acc.id ? (
                                  <input
                                    autoFocus
                                    className="w-full max-w-[100px] bg-[#070b14] border border-[#3b82f6] text-[#93c5fd] text-right px-2 py-1 rounded shadow-[0_0_10px_rgba(59,130,246,0.2)] focus:outline-none"
                                    value={editBalance}
                                    onChange={(e) =>
                                      setEditBalance(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter")
                                        finalSaveBalance(acc.id, editBalance);
                                      if (e.key === "Escape")
                                        setEditingAccount(null);
                                    }}
                                    onBlur={() => setEditingAccount(null)}
                                  />
                                ) : (
                                  <div
                                    className="flex justify-end items-center gap-2"
                                    title="คลิกเพื่อแก้ไขยอดยกมาวันนี้"
                                  >
                                    <span className="opacity-0 group-hover/edit:opacity-100 text-[#3b82f6] text-xs">
                                      ✎
                                    </span>
                                    {acc.currentBalance.toLocaleString(
                                      "en-US",
                                      { minimumFractionDigits: 2 },
                                    )}
                                  </div>
                                )}
                              </td>
                              
                              {dates.map((date) => {
                                const amount = acc.dues[date];
                                let isOverdrawn = false;

                                // 💡 ลอจิกน้ำตก: ถ้ามียอดต้องจ่าย ให้เอาไปหักออกจากกระเป๋าเงินจำลอง
                                if (amount > 0) {
                                  runningBalance -= amount;
                                  // ถ้าหักแล้วกระเป๋าเงินติดลบ ให้เปิดโหมดตัวแดง!
                                  if (runningBalance < 0) {
                                    isOverdrawn = true;
                                  }
                                }

                                return (
                                  <td
                                    key={date}
                                    className="px-4 py-4 text-right font-mono border-l border-[rgba(99,179,237,0.05)]"
                                  >
                                    {amount > 0 ? (
                                      <span
                                        className={`px-2 py-1 rounded-md font-bold transition-colors ${
                                          isOverdrawn
                                            ? "bg-[#ef4444] text-white shadow-[0_0_10px_rgba(239,68,68,0.3)]" // 🔴 เงินไม่พอ! (พื้นแดง ตัวอักษรขาว)
                                            : "bg-[#fcd34d] text-[#0f172a]" // 🟡 เงินยังพอจ่าย (พื้นเหลือง ตัวอักษรดำ)
                                        }`}
                                      >
                                        -{amount.toLocaleString("en-US")}
                                      </span>
                                    ) : (
                                      <span className="text-[#334155]">-</span>
                                    )}
                                  </td>
                                );
                              })}

                              <td className="sticky right-0 z-10 bg-[#0e1525] group-hover:bg-[#151d30] px-6 py-3 text-right font-mono font-bold shadow-[-4px_0_10px_rgba(0,0,0,0.2)]">
                                <div
                                  className={`inline-flex items-center px-3 py-1.5 rounded-lg ${isRisk ? "bg-[#ef4444]/10 text-[#fca5a5] border border-[#ef4444]/30" : "bg-[#10b981]/10 text-[#6ee7b7] border border-[#10b981]/20"}`}
                                >
                                  {projectedBalance.toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                  })}
                                </div>
                              </td>
                            </tr>
                          );
                        })}

                      {/* 3. แถวรวมยอด (Subtotal) */}
                      {isExpanded && (
                        <tr className="bg-[#0f172a]/80 border-b-2 border-[#3b82f6]/30 font-bold">
                          <td className="px-6 py-4 text-right text-[#94a3b8]">
                            รวมกลุ่ม {groupName}
                          </td>
                          <td className="px-4 py-4 text-right text-[#64748b] font-mono">
                            {groupBalanceMinus2.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="px-4 py-4 text-right text-[#64748b] font-mono">
                            {groupBalanceMinus1.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="px-4 py-4 text-right text-[#93c5fd] font-mono border-r border-[rgba(99,179,237,0.1)]">
                            {groupBalance.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          {dates.map((date) => (
                            <td
                              key={date}
                              className="px-4 py-4 text-right text-[#fcd34d] font-mono"
                            >
                              {groupDues[date] > 0
                                ? `-${groupDues[date].toLocaleString("en-US")}`
                                : "-"}
                            </td>
                          ))}
                          <td
                            className={`px-6 py-4 text-right font-mono ${groupProjected < 0 ? "text-[#fca5a5]" : "text-[#6ee7b7]"}`}
                          >
                            {groupProjected.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}