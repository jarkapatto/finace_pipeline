'use client'
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { DataGrid, GridRowModel } from '@mui/x-data-grid';
import { Box, Typography, IconButton, Tooltip, Chip, Button, Dialog } from '@mui/material';
import FilterListIcon from '@mui/icons-material/FilterList';
import DownloadIcon from '@mui/icons-material/Download';
import StatCard from '../components/StatCard';
// ─── Internal imports ────────────────────────────────────────────────────────
import { Invoice } from '../types/invoice';
import { getInvoiceColumns } from '../components/InvoiceColumns';
import ModernUploader from '../components/ModernUploader';
import CheckScanner from '../components/CheckScanner';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import StatementReconciler from '../components/StatementReconciler';
import { getDataGridStyle } from '../styles/gridStyles';
import { useAppTheme } from './context/ThemeContext';
import AdvancedFilterBar, { FilterState } from '../components/AdvancedFilterBar';



// ─── Format Baht ─────────────────────────────────────────────────────────────
function formatBaht(n: number): string {
  return `฿${n.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}


// ─── Main Dashboard ───────────────────────────────────────────────────────────
function InvoiceDashboard() {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [rows, setRows]           = useState<Invoice[]>([]);
  const [loading, setLoading]     = useState(true);
  // 💡 1. State สำหรับสลับโหมด (ค่าเริ่มต้นเป็น true = โหมดมืด)
  const { T, isDarkMode, toggleTheme } = useAppTheme();
  const [exportMonth, setExportMonth] = useState<string>(""); 
  // 💡 State เริ่มต้น (searchField ค่าเริ่มต้นคือ 'all' แปลว่าค้นหาทุกคอลัมน์)
 const [filters, setFilters] = useState<FilterState>({ 
    dateColumn: 'pay_date', // ค่าเริ่มต้นคือ กรองวันที่สั่งจ่าย
    month: '', 
    day: '', 
    searchField: 'all', 
    searchValue: '' 
  });
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'paid'>('all');
  const filteredInvoices = useMemo(() => {
    return rows.filter((inv) => {
      
      // 📅 1. ด่านกรองวันที่ (รองรับทั้งเดือน และ วัน) แบบแก้บั๊ก 02 แล้ว!
      if (filters.month || filters.day) {
        // ดึงค่าวันที่จากคอลัมน์ที่เลือก (pay_date หรือ check_passed_date)
        const targetDateStr = inv[filters.dateColumn as keyof typeof inv];
        if (!targetDateStr) return false; 

        // แปลงเป็น Date Object เพื่อให้ชัวร์
        const d = new Date(String(targetDateStr));
        if (isNaN(d.getTime())) return false; // ถ้าแปลงเป็นวันที่ไม่ได้ ให้ข้าม

        // 1.1 กรองเดือน (รูปแบบ "YYYY-MM")
        if (filters.month) {
          const [yearStr, monthStr] = filters.month.split('-');
          if (d.getFullYear() !== parseInt(yearStr) || (d.getMonth() + 1) !== parseInt(monthStr)) {
            return false;
          }
        }

        // 1.2 กรองวัน (1-31) -> เทียบด้วยตัวเลข (แก้บั๊กค้นหา 02 ไม่เจอ)
        if (filters.day) {
          if (d.getDate() !== parseInt(filters.day)) {
            return false;
          }
        }
      }

      // 🔍 2. ด่านค้นหาข้อความ (Smart Search)
      if (filters.searchValue) {
        const term = filters.searchValue.toLowerCase().trim();
        const termNoComma = term.replace(/,/g, "");

        if (filters.searchField === "all") {
          const searchableFields = [
            inv.pv_no, inv.details, inv.receiver, inv.ac_no, 
            inv.print_no, inv.amount
          ];
          const isMatch = searchableFields.some((val) => {
            if (val === null || val === undefined) return false;
            const strVal = String(val).toLowerCase();
            return strVal.includes(term) || strVal.replace(/,/g, "").includes(termNoComma);
          });
          if (!isMatch) return false;
        } else {
          const specificValue = inv[filters.searchField as keyof typeof inv];
          if (specificValue === null || specificValue === undefined) return false;
          const strVal = String(specificValue).toLowerCase();
          if (!strVal.includes(term) && !strVal.replace(/,/g, "").includes(termNoComma)) {
            return false;
          }
        }
      }

      return true;
    });
  }, [rows, filters]);

// 2. ด่านสอง: รับข้อมูลจากด่านแรก มากรองตาม Tabs ต่อ (ทั้งหมด, รอชำระ, ชำระแล้ว)
const finalDisplayRows = useMemo(() => {
  // เอาข้อมูลที่ผ่านด่านแรกมาใช้งาน
  let result = [...filteredInvoices]; 

  // 1. กรองข้อมูลตาม Tab (ถ้าเป็น 'all' มันจะไม่เข้า if พวกนี้เลย)
  if (activeTab === 'pending') {
    result = result.filter(x => x.is_processed === false);
  } else if (activeTab === 'paid') {
    result = result.filter(x => x.is_processed === true);
  }

  // 2. 🎯 บังคับเรียงตาม ID ที่เพิ่มเข้ามาล้วนๆ ไม่สนสถานะ!
  return result.sort((a, b) => {
    // 💡 ถ้าอยากให้ ID ล่าสุด (เพิ่งเพิ่ม) อยู่บนสุด ใช้: b.id - a.id
    // 💡 ถ้าอยากให้เรียง 1, 2, 3 ลงมา ใช้: a.id - b.id
    return b.id - a.id; 
  });
  
}, [filteredInvoices, activeTab]);
  // 💡 2. ฟังก์ชันโหลดไฟล์ Excel
  const handleExportCashflow = async () => {
    try {
      const url = exportMonth 
        ? `http://127.0.0.1:8000/api/export-invoices?month=${exportMonth}`
        : "http://127.0.0.1:8000/api/export-invoices";

      const res = await fetch(url);
      if (!res.ok) throw new Error("Export failed");

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      const fileNameMonth = exportMonth ? `_${exportMonth}` : "";
      a.download = `CashFlow_Report${fileNameMonth}.xlsx`;
      a.click();
    } catch (err) {
      alert("Export ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    }
  };
  // 💡 2. ให้ T เปลี่ยนร่างตามโหมดที่เลือก (บรรทัดนี้สำคัญมาก!)
  
  // 💡 State สำหรับ Popup ยืนยันการลบ
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);

  // 💡 ฟังก์ชันเปิด Popup ลบ
  const handleDeleteClick = (id: number) => {
    setDeleteTargetId(id);
    setDeleteDialogOpen(true);
  };
  
  // 💡 ฟังก์ชันกดยืนยันการลบ (เรียก API ไปลบที่ Database)
  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      // เรียก API ไปลบที่ Backend (แก้ URL ให้ตรงกับ Backend ของพี่ชาย)
      const res = await fetch(`http://localhost:8000/api/invoices/${deleteTargetId}`, {
        method: 'DELETE'
      });
      
      if (res.ok) {
        fetchData(); // 🔄 โหลดตารางใหม่
      } else {
        alert("❌ เกิดข้อผิดพลาดในการลบข้อมูล");
      }
    } catch (err) {
      console.error(err);
      alert("❌ ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      // ลบเสร็จก็ปิด Popup และเคลียร์ค่า ID ทิ้ง
      setDeleteDialogOpen(false);
      setDeleteTargetId(null);
    }
  };
  
  // 💡 เปลี่ยนจากค้นหาวันที่ เป็นค้นหาข้อความแบบ Global
  const [searchText, setSearchText] = useState('');
  
  // 💡 ลบ Overdue ออกไป เพราะไม่มีใน Data จริง
  

  // ── Fetch ──
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch('http://127.0.0.1:8000/api/invoices');
      const data = await res.json();
      setRows(data);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Inline edit ──
  const processRowUpdate = async (newRow: any, oldRow: any) => {
  // 1. ถ้าไม่ได้แก้อะไรเลย ไม่ต้องยิง API ให้เปลืองเน็ต
  if (JSON.stringify(newRow) === JSON.stringify(oldRow)) {
    return oldRow;
  }

  try {
    // 2. ยิงข้อมูลที่แก้ ไปให้ Backend
    const response = await fetch(`http://127.0.0.1:8000/api/invoices/${newRow.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRow),
    });

    // 3. อ่านคำตอบจาก Backend
    const responseData = await response.json();

    // 4. เช็คว่าสำเร็จไหม (ถ้าหลังบ้านตอบมาว่า error ให้โยนเข้า catch ทันที)
    if (!response.ok || responseData.error) {
      throw new Error(responseData.error || 'บันทึกข้อมูลไม่สำเร็จ');
    }

    // 5. ถ้าสำเร็จ อัปเดตตารางหน้าเว็บ
    setRows((prev: any[]) => prev.map(r => r.id === newRow.id ? newRow : r));
    
    // รีเฟรชข้อมูล (ทางเลือก: ถ้าอยากให้ชัวร์ว่าข้อมูลเป๊ะ เรียกฟังก์ชัน fetchData() ตรงนี้ได้เลย)
    // fetchData();

    return newRow;

  } catch (error: any) {
    // 🚨 ถ้าเกิดข้อผิดพลาด ให้โชว์แจ้งเตือน และ "เด้งข้อมูลตารางกลับเป็นค่าเดิม"
    console.error("Error updating row:", error);
    alert(`เกิดข้อผิดพลาด: ${error.message}`);
    return oldRow; 
  }
};

  const searchedRows = useMemo(() => {
    if (!searchText) return rows;
    
    const lowerSearch = searchText.toLowerCase().trim();
    const searchNoComma = lowerSearch.replace(/,/g, "");

    return rows.filter((row) => {
      // 💡 ฟังก์ชันแปลงวันที่ใน DB (2026-04-21) ให้เป็นรูปแบบที่พี่ชายอยากค้นหา (21/04/69)
      const formatToThaiSearch = (dateVal: any) => {
        if (!dateVal) return "";
        try {
          const datePart = String(dateVal).split('T')[0];
          const parts = datePart.split('-');
          if (parts.length !== 3) return String(dateVal);
          
          const [y, m, d] = parts;
          const shortThaiYear = String(Number(y) + 543).slice(-2); // 2026 -> 2569 -> "69"
          return `${d}/${m}/${shortThaiYear}`; // "21/04/69"
        } catch { return String(dateVal); }
      };

      // 💡 แปลงวันที่ของแถวนั้นๆ เป็นรูปแบบไทยก่อนค้นหา
      const displayDate = formatToThaiSearch(row.check_passed_date || row.pay_date);

      const searchableFields = [
        row.pv_no,
        row.details,
        row.receiver,
        row.ac_no,
        row.pay_date,
        row.actual_pay_date,
        displayDate, // ✅ ตอนนี้จะค้นหาด้วย "21/04/69" เจอแล้ว!
        row.amount
      ];

      return searchableFields.some((val) => {
        if (val === null || val === undefined) return false;
        const strVal = String(val).toLowerCase();
        // ค้นหาทั้งแบบปกติ และแบบตัดลูกน้ำ
        return strVal.includes(lowerSearch) || strVal.replace(/,/g, "").includes(searchNoComma);
      });
    });
  }, [rows, searchText]);

  // ── 2. Metrics (คำนวณจากข้อมูลที่ถูกค้นหาแล้ว) ──
  const metrics = useMemo(() => {
    // ใช้ is_processed ในการแยกกลุ่ม
    const paid = searchedRows.filter(r => r.is_processed === true);
    const pending = searchedRows.filter(r => r.is_processed === false);

    return {
      total: searchedRows.length,
      paid,
      pending,
      paidAmount: paid.reduce((s, r) => s + (Number(r.amount) || 0), 0),
      pendingAmount: pending.reduce((s, r) => s + (Number(r.amount) || 0), 0),
    };
  }, [searchedRows]);

  const filteredRows = useMemo(() => {
    if (activeTab === 'pending') return searchedRows.filter(x => x.is_processed === false);
    if (activeTab === 'paid')    return searchedRows.filter(x => x.is_processed === true);
    
    // 🎯 แก้ตรงนี้ครับ! เมื่อเลือกแท็บ 'all' ต้องบังคับเรียงลำดับใหม่
    return [...searchedRows].sort((a, b) => {
      // 1. เรียงให้ is_processed === false (รอชำระ) ขึ้นก่อนเสมอ
      if (a.is_processed !== b.is_processed) {
        return a.is_processed ? 1 : -1; // false ไปอยู่บน, true ลงไปล่าง
      }
      
      // 2. (แถมให้) ถ้าสถานะเท่ากัน (เช่น รอชำระเหมือนกัน) ให้เรียงตามวันที่ หรือ ID ล่าสุดขึ้นก่อน
      const dateA = new Date(a.pay_date || 0).getTime();
      const dateB = new Date(b.pay_date || 0).getTime();
      return dateB - dateA; 
    });
  }, [searchedRows, activeTab]);  

  const tabs = [
    { key: 'all'     as const, label: 'ทั้งหมด'  },
    { key: 'pending' as const, label: 'รอชำระ'    },
    { key: 'paid'    as const, label: 'ชำระแล้ว'  },
  ];

  const handleToggleStatus = async (id: number, currentStatus: boolean) => {
    const newStatus = !currentStatus; // สลับค่า (ถ้า false ให้เป็น true)
    
    // 💡 สร้างวันที่วันนี้ รูปแบบ YYYY-MM-DD (ใช้ Local Time ให้ตรงกับเวลาไทย)
    let newDate = null;
    if (newStatus === true) {
      const d = new Date();
      newDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    try {
      // เรียก API ไปอัปเดตข้อมูล (พี่ชายเช็ค URL กับ Method หลังบ้านให้ตรงด้วยนะครับ)
      const res = await fetch(`http://localhost:8000/api/invoices/${id}`, {
        method: 'PUT', // หรือ PATCH ตามที่พี่เขียนไว้
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          is_processed: newStatus,
          check_pass_date: newDate // ส่งวันที่วันนี้ไปด้วย!
        })
      });

      if (res.ok) {
        fetchData(); // 🔄 โหลดตารางใหม่ให้วันที่โชว์ขึ้นมาทันที
      } else {
        alert("❌ อัปเดตสถานะไม่สำเร็จ");
      }
    } catch (err) {
      console.error(err);
      alert("❌ ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    }
  };
  const [bankOptions, setBankOptions] = useState<{value: string, label: string}[]>([]);

  // 💡 2. เพิ่มฟังก์ชันดึงข้อมูลธนาคาร (ยัดไว้ใน fetchData หรือ useEffect ก็ได้ครับ)
  const fetchBanks = useCallback(async () => {
    try {
      const res = await fetch('http://127.0.0.1:8000/api/banks');
      const data = await res.json();
      
      // แปลงข้อมูลให้ MUI DataGrid เข้าใจ (value = account_no, label = โชว์ชื่อสวยๆ)
      const formattedOptions = data.map((bank: any) => ({
        value: bank.account_no, 
        label: bank.account_no
      }));
      setBankOptions(formattedOptions);
      
    } catch (err) {
      console.error('Fetch banks error:', err);
    }
  }, []);

  // 💡 3. สั่งรันตอนโหลดหน้าเว็บ
  useEffect(() => { 
    fetchData(); 
    fetchBanks(); 
  }, [fetchData, fetchBanks]);

  // 💡 ฟังก์ชันนี้จะถูกเรียกอัตโนมัติ เมื่อมีการแก้ไขข้อมูลในตารางแล้วคลิกพื้นที่ว่าง
const handleProcessRowUpdate = async (newRow: any, oldRow: any) => {
  // เช็คว่ามีการแก้ไขข้อมูลจริงๆ ใช่ไหม (ถ้าค่าเท่าเดิมไม่ต้องส่ง API ให้เปลือง)
  if (JSON.stringify(newRow) === JSON.stringify(oldRow)) {
    return oldRow;
  }

  try {
    // 🚨 ยิง API ไปหา Python ตรงนี้แหละ!
    const response = await fetch(`http://127.0.0.1:8000/api/invoices/${newRow.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      // ส่งข้อมูลทั้งบรรทัดที่แก้แล้วไปให้ Python
      body: JSON.stringify(newRow), 
    });

    if (!response.ok) {
      throw new Error('อัปเดตไม่สำเร็จ');
    }

    const data = await response.json();
    console.log("✅ บันทึกสำเร็จ:", data.message);
    
    // (Optional) ถ้าอยากให้ชัวร์สุดๆ เรียก fetchData() ตรงนี้เพื่อดึงข้อมูลใหม่มาโชว์อีกรอบก็ได้ครับ
    // fetchData(); 

    // รีเทิร์นค่าใหม่เพื่อให้ตารางหน้าเว็บโชว์ข้อมูลล่าสุด
    return newRow; 
    
  } catch (error) {
    console.error("❌ Error ตอนเซฟข้อมูล:", error);
    alert('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    // ถ้ายิง API พัง ให้หน้าเว็บเด้งกลับไปโชว์ข้อมูลเดิม
    return oldRow; 
  }
};
  return (
    <Box sx={{
      background: T.bg, minHeight: '100vh', fontFamily: 'Sora, sans-serif',
      backgroundImage: `
        linear-gradient(rgba(59,130,246,0.03) 1px, transparent 1px),
        linear-gradient(90deg, rgba(59,130,246,0.03) 1px, transparent 1px)`,
      backgroundSize: '40px 40px',
    }}>
      <Box sx={{ maxWidth: 1600, mx: 'auto', px: 5, py: 4 }}>

        {/* ── HEADER ── */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{
              width: 48, height: 48, borderRadius: '14px', flexShrink: 0,
              background: `linear-gradient(135deg, ${T.accent}, ${T.accent2})`,
              boxShadow: `0 0 24px ${T.accent}66`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
            }}>⚡</Box>
            <Box>
              <Typography sx={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.5px', lineHeight: 1, color: T.text }}>
                ETL Processor{' '}
                <Box component="span" sx={{
                  background: `linear-gradient(90deg, ${T.accent}, #06b6d4)`,
                  WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                }}>AI</Box>
              </Typography>
              <Typography sx={{ fontSize: 13, color: T.muted, mt: 0.75, fontWeight: 300 }}>
                จัดการข้อมูลใบสำคัญรับเงินด้วยระบบอัจฉริยะ · PostgreSQL
              </Typography>
            </Box>
            {/* ── 💡 ALL-IN-ONE UPLOAD & RECONCILE MODAL ── */}
            <Dialog
              open={isUploadModalOpen}
              onClose={() => setIsUploadModalOpen(false)}
              maxWidth="lg" 
              fullWidth
              PaperProps={{
                sx: {
                  // 💡 1. พื้นหลังกระจก: เช็คโหมดมืด/สว่าง ให้สีพื้นหลังโปร่งใส 90%
                  background: isDarkMode ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)',
                  backdropFilter: 'blur(25px)',
                  // 💡 2. เส้นขอบ: ใช้ T.border แทน rgba สีขาว
                  border: `1px solid ${T.border}`,
                  borderRadius: '28px',
                  // 💡 3. เงา: โหมดสว่างใช้เงาอ่อนๆ โหมดมืดใช้เงาเข้มๆ
                  boxShadow: isDarkMode ? '0 25px 50px -12px rgba(0,0,0,0.6)' : '0 25px 50px -12px rgba(0,0,0,0.1)',
                  // 💡 4. แสงแฟลร์ (Glow) มุมขวาบน: ดึงสี T.accent มาทำโปร่งใส
                  backgroundImage: `radial-gradient(circle at top right, ${T.accent}15, transparent)`,
                }
              }}
            >
              
              {/* Header ส่วนหัว */}
              <Box sx={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                p: 4, 
                pb: 2,
                borderBottom: `1px solid ${T.border}` // 💡 เปลี่ยนเส้นคั่นให้ล้อตามโหมด
              }}>
                <Box>
                  <Typography component="div" sx={{ fontSize: 22, fontWeight: 800, color: T.text, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    AI Processing Center 
                    <Chip label="PRO" size="small" sx={{ background: `linear-gradient(90deg, ${T.accent}, ${T.accent2})`, color: '#fff', fontWeight: 700, border: 'none', height: 20, fontSize: 10 }}/>
                  </Typography>
                  <Typography sx={{ fontSize: 13, color: T.muted, mt: 0.5 }}>
                    เลือกเครื่องมือที่ต้องการเพื่อประมวลผลข้อมูลด้วยระบบ AI
                  </Typography>
                </Box>
              </Box>

              {/* Content ส่วนเนื้อหา 3 Tools */}
              <Box sx={{ p: 4 }}>
                <Box sx={{ 
                  display: 'grid', 
                  gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '1fr 1fr 1fr' }, 
                  gap: 3 
                }}>
                  
                  {/* 1. เครื่องมืออัปเดตข้อมูล (ModernUploader) */}
                  <Box sx={{ 
                    p: 0.5, 
                    background: isDarkMode ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)', // 💡 กล่องรองพื้น: โหมดมืดใช้ขาวจางๆ โหมดสว่างใช้ดำจางๆ
                    borderRadius: '20px', 
                    border: `1px dashed ${T.border}` // 💡 เส้นประ
                  }}>
                    <ModernUploader onSuccess={() => { fetchData(); }} />
                  </Box>

                  {/* 2. เครื่องมือสแกนเช็ค (CheckScanner) */}
                  <Box sx={{ 
                    p: 0.5, 
                    background: isDarkMode ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)', 
                    borderRadius: '20px', 
                    border: `1px dashed ${T.border}` 
                  }}>
                    <CheckScanner onSuccess={() => { fetchData(); }} />
                  </Box>

                  {/* 3. 🚀 พระเอกใหม่: ตรวจสอบ Statement (StatementReconciler) */}
                  <Box sx={{ 
                    p: 0.5, 
                    background: isDarkMode ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)', 
                    borderRadius: '20px', 
                    border: `1px dashed ${T.border}` 
                  }}>
                    <StatementReconciler />
                  </Box>
                  
                </Box>
              </Box>
            </Dialog>
            {/* ── DELETE CONFIRMATION MODAL ── */}
        <Dialog
          open={deleteDialogOpen}
          onClose={() => setDeleteDialogOpen(false)}
          PaperProps={{
            sx: {
              background: 'rgba(15, 23, 42, 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              borderRadius: '20px',
              boxShadow: '0 20px 40px -10px rgba(239, 68, 68, 0.15)',
              maxWidth: '400px',
              textAlign: 'center',
              p: 2
            }
          }}
        >
          <Box sx={{ p: 3 }}>
            <Box sx={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 3 }}>
              <Typography sx={{ fontSize: 32 }}>🗑️</Typography>
            </Box>
            <Typography sx={{ fontSize: 20, fontWeight: 700, color: '#f8fafc', mb: 1 }}>
              ยืนยันการลบข้อมูล?
            </Typography>
            <Typography sx={{ fontSize: 14, color: '#94a3b8', mb: 4 }}>
              ข้อมูลใบสำคัญรับเงินรายการนี้จะถูกลบออกจากฐานข้อมูลอย่างถาวรและไม่สามารถกู้คืนได้
            </Typography>
            
            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
              <Button 
                onClick={() => setDeleteDialogOpen(false)}
                sx={{ flex: 1, color: '#94a3b8', background: 'rgba(255,255,255,0.05)', borderRadius: '12px', py: 1.25, '&:hover': { background: 'rgba(255,255,255,0.1)' } }}
              >
                ยกเลิก
              </Button>
              <Button 
                onClick={confirmDelete}
                sx={{ flex: 1, color: '#fff', background: '#ef4444', borderRadius: '12px', py: 1.25, fontWeight: 700, boxShadow: '0 4px 12px rgba(239, 68, 68, 0.4)', '&:hover': { background: '#dc2626' } }}
              >
                ลบข้อมูล
              </Button>
            </Box>
          </Box>
        </Dialog>
          </Box>

          <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'center' }}>
            <Button
                onClick={() => setIsUploadModalOpen(true)}
                sx={{
                  background: `linear-gradient(135deg, ${T.accent}, ${T.accent2})`,
                  color: '#fff',
                  borderRadius: '14px',
                  px: 2.5, py: 1.1,
                  fontSize: 14, fontWeight: 600,
                  fontFamily: 'Sora, sans-serif',
                  textTransform: 'none',
                  boxShadow: `0 4px 15px ${T.accent}40`,
                  transition: 'all 0.2s',
                  '&:hover': {
                    transform: 'translateY(-2px)',
                    boxShadow: `0 6px 20px ${T.accent}66`,
                  }
                }}
              >
                ✨ อัปโหลด
            </Button>
            
            {/* 💡 ปุ่มสลับโหมด ☀️/🌙 */}
            <IconButton 
              onClick={toggleTheme}
              sx={{ 
                background: T.surface, 
                border: `1px solid ${T.border}`,
                color: T.text,
                '&:hover': { background: isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)' }
              }}
            >
              {isDarkMode ? '☀️' : '🌙'}
            </IconButton>
          </Box>
        </Box>

        
        

        {/* ── METRICS (อัปเดตตาม Search แล้ว) ── */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 2, mb: 4 }}>
          
          {/* การ์ด 1: สีฟ้า (รายการทั้งหมด) */}
          <StatCard
            T={T}
            label="รายการที่พบทั้งหมด" value={metrics.total.toLocaleString()} emoji="📄"
            color="#93c5fd" gradient="linear-gradient(90deg,#3b82f6,#06b6d4)"
            sub={<span>ทั้งหมด <span style={{ color: '#60a5fa', fontWeight: 600 }}>{metrics.total}</span> ใบสำคัญ</span>}
          />
          
          {/* การ์ด 2: สีแดง/ชมพู (แทนสีเขียวเดิม) -> ยอดที่ยังไม่ได้จ่าย */}
          <StatCard
            T={T}
            label="ยอดรวมที่ยังไม่ได้จ่าย" value={formatBaht(metrics.pendingAmount)} emoji="💸"
            color="#fca5a5" gradient="linear-gradient(90deg,#ef4444,#f87171)"
            sub={<span>จาก <span style={{ color: '#fca5a5', fontWeight: 600 }}>{metrics.pending.length}</span> รายการที่รอจัดการ</span>}
          />
          
          {/* การ์ด 3: สีเหลือง (คงไว้ตามเดิม) -> จำนวนรายการรอดำเนินการ */}
          <StatCard
            T={T} 
            label="รอดำเนินการ" value={metrics.pending.length.toString()} emoji="⏳"
            color="#fcd34d" gradient="linear-gradient(90deg,#f59e0b,#fb923c)"
            sub={<span>รอการจับคู่กับ Statement</span>}
          />
          
        </Box>
              <AdvancedFilterBar filters={filters} setFilters={setFilters} />
        {/* ── TABLE SECTION ── */}
        <Box sx={{
          background: T.surface, border: `1px solid ${T.border}`,
          borderRadius: '20px', overflow: 'hidden',
          boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
        }}>
          {/* Toolbar */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 3, py: 2.25, borderBottom: `1px solid ${T.border}` }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 700, color: T.text }}>รายการใบสำคัญรับเงิน</Typography>
              <Chip label={filteredRows.length.toLocaleString()} size="small" sx={{
                background: 'rgba(59,130,246,0.15)', color: T.accent,
                border: `1px solid rgba(59,130,246,0.2)`,
                fontFamily: '"JetBrains Mono", monospace', fontSize: 11, height: 22,
              }} />
            </Box>
            {/* 💡 3. ชุดปุ่ม Export + เลือกเดือน (ก๊อปปี้ก้อนนี้ไปวางมุมขวาบนได้เลย) */}
            <div className="flex items-center gap-3">
              <input
                type="month"
                value={exportMonth}
                onChange={(e) => setExportMonth(e.target.value)}
                className="border px-4 py-2.5 rounded-xl font-medium text-sm transition-all focus:outline-none focus:ring-1 focus:ring-[#3b82f6]"
                style={{ 
                  backgroundColor: T.surface, 
                  borderColor: T.border, 
                  color: T.text,
                  colorScheme: isDarkMode ? 'dark' : 'light' // ปฏิทินเปลี่ยนสีตามโหมด
                }}
              />
              <button
                onClick={handleExportCashflow}
                className="px-5 py-2.5 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 shadow-lg hover:opacity-80"
                style={{ backgroundColor: T.accent, color: '#fff' }}
              >
                📥 Export Report
              </button>   
            </div>  
            {/* Tabs */}
            <Box sx={{ display: 'flex', gap: 0.5, background: T.surface2, border: `1px solid ${T.border}`, borderRadius: '12px', p: 0.5 }}>
              {tabs.map(tab => (
                <Box key={tab.key} component="button" onClick={() => setActiveTab(tab.key)} sx={{
                  px: 1.75, py: 0.625, borderRadius: '8px', fontSize: 12, fontWeight: 600,
                  fontFamily: 'Sora, sans-serif', cursor: 'pointer', border: 'none',
                  transition: 'all 0.2s',
                  background: activeTab === tab.key ? T.accent : 'none',
                  color: activeTab === tab.key ? 'white' : T.muted,
                  boxShadow: activeTab === tab.key ? `0 2px 10px ${T.accent}59` : 'none',
                  '&:hover': activeTab !== tab.key ? { color: T.text } : {},
                }}>{tab.label}</Box>
              ))}
            </Box>
            
          </Box>
              
          {/* Edit hint bar */}
          <Box sx={{
            px: 3, py: 0.875, borderBottom: `1px solid ${T.border}`,
            background: 'rgba(59,130,246,0.03)',
            display: 'flex', alignItems: 'center', gap: 1,
          }}>
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', background: T.accent, boxShadow: `0 0 6px ${T.accent}` }} />
            <Typography sx={{ fontSize: 11, color: T.muted }}>
              ดับเบิลคลิกที่เซลล์เพื่อแก้ไข · กด <Box component="kbd" sx={{ px: 0.75, borderRadius: '4px', background: T.surface2, border: `1px solid ${T.border}`, fontSize: 10, color: T.text }}>Enter</Box> บันทึก
            </Typography>
          </Box>

          <Box sx={{ height: 650, width: '100%', background: T.surface }}>
            <DataGrid
              key={isDarkMode ? 'grid-dark' : 'grid-light'}
              rows={finalDisplayRows}
              columns={getInvoiceColumns(bankOptions, handleDeleteClick, handleToggleStatus)}
              loading={loading}
              initialState={{
                sorting: {
                  sortModel: [{ field: 'id', sort: 'desc' }], 
                },
                pagination: {
                  paginationModel: { pageSize: 25, page: 0 },
              }}}
              sx={getDataGridStyle(T, isDarkMode)}
              processRowUpdate={processRowUpdate}
            />
          </Box>
        </Box>
              
      </Box>
    </Box>
  );
}

export default dynamic(() => Promise.resolve(InvoiceDashboard), { ssr: false });