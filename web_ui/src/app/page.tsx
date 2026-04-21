'use client'
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { DataGrid, GridRowModel } from '@mui/x-data-grid';
import { Box, Typography, IconButton, Tooltip, Chip } from '@mui/material';
import FilterListIcon from '@mui/icons-material/FilterList';
import DownloadIcon from '@mui/icons-material/Download';

// ─── Internal imports ────────────────────────────────────────────────────────
import { Invoice } from '../types/invoice';
import { getInvoiceColumns } from '../components/InvoiceColumns';
import ModernUploader from '../components/ModernUploader';
import CheckScanner from '../components/CheckScanner';
import { dataGridStyle } from '../styles/gridStyles';
import { ThemeProvider, createTheme } from '@mui/material/styles';
// ─── Theme tokens ─────────────────────────────────────────────────────────────
const T = {
  bg:       '#070b14',
  surface:  '#0e1525',
  surface2: '#151d30',
  border:   'rgba(99,179,237,0.12)',
  accent:   '#3b82f6',
  accent3:  '#8b5cf6',
  text:     '#e2e8f0',
  muted:    '#64748b',
  success:  '#10b981',
};
const dataGridDarkTheme = createTheme({
  palette: {
    mode: 'dark', // บังคับให้เป็นโหมดมืด
    background: {
      paper: '#151d30', // สีพื้นหลังของเมนู Dropdown / ปฏิทินที่เด้งขึ้นมา
      default: '#151d30',
    },
    primary: {
      main: '#8b5cf6', // สีม่วงตอนกดโฟกัส หรือคลิกเลือก
    },
  },
  typography: {
    fontFamily: 'Sora, sans-serif',
  },
  components: {
    // บังคับกล่องพิมพ์ (Input) ทุกชนิดให้เป็นสีทึบ
    MuiInputBase: {
      styleOverrides: {
        root: {
          backgroundColor: '#151d30 !important',
          color: '#e2e8f0 !important',
        },
      },
    },
  },
});
// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({
  label, value, sub, emoji, color, gradient,
}: {
  label: string; value: string; sub: React.ReactNode;
  emoji: string; color: string; gradient: string;
}) {
  return (
    <Box sx={{
      background: T.surface, border: `1px solid ${T.border}`,
      borderRadius: '16px', p: '20px 22px',
      position: 'relative', overflow: 'hidden',
      transition: 'border-color 0.2s, transform 0.2s',
      '&:hover': { borderColor: 'rgba(99,179,237,0.25)', transform: 'translateY(-2px)' },
      '&::before': { content: '""', position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: gradient },
    }}>
      <Typography sx={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px', color: T.muted, mb: 1.25 }}>
        {label}
      </Typography>
      <Typography sx={{ fontSize: 28, fontWeight: 800, letterSpacing: '-1px', fontFamily: '"JetBrains Mono", monospace', color, lineHeight: 1 }}>
        {value}
      </Typography>
      <Box sx={{ fontSize: 12, color: T.muted, mt: 0.75 }}>{sub}</Box>
      <Box sx={{ position: 'absolute', right: 18, bottom: 14, fontSize: 36, opacity: 0.07 }}>{emoji}</Box>
    </Box>
  );
}

// ─── Format Baht ─────────────────────────────────────────────────────────────
function formatBaht(n: number): string {
  return `฿${n.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
function InvoiceDashboard() {
  const [rows, setRows]           = useState<Invoice[]>([]);
  const [loading, setLoading]     = useState(true);
  
  // 💡 เปลี่ยนจากค้นหาวันที่ เป็นค้นหาข้อความแบบ Global
  const [searchText, setSearchText] = useState('');
  
  // 💡 ลบ Overdue ออกไป เพราะไม่มีใน Data จริง
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'paid'>('all');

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

  // ── 1. Global Search Logic ──
  const searchedRows = useMemo(() => {
    if (!searchText) return rows;
    const lower = searchText.toLowerCase();
    return rows.filter(row => {
      // ค้นหาทุกฟิลด์ใน row ว่ามีคำที่พิมพ์อยู่ไหม
      return Object.values(row).some(val => 
        String(val).toLowerCase().includes(lower)
      );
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

  // ── 3. Tab Filter (สำหรับ DataGrid โดยเฉพาะ) ──
  const filteredRows = useMemo(() => {
    if (activeTab === 'pending') return searchedRows.filter(x => x.is_processed === false);
    if (activeTab === 'paid')    return searchedRows.filter(x => x.is_processed === true);
    return searchedRows;
  }, [searchedRows, activeTab]);

  const tabs = [
    { key: 'all'     as const, label: 'ทั้งหมด'  },
    { key: 'pending' as const, label: 'รอชำระ'    },
    { key: 'paid'    as const, label: 'ชำระแล้ว'  },
  ];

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
              background: `linear-gradient(135deg, ${T.accent}, ${T.accent3})`,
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
          </Box>

          <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'center' }}>
            <Box sx={{
              display: 'flex', alignItems: 'center', gap: 1,
              background: T.surface, border: `1px solid ${T.border}`,
              borderRadius: '12px', px: 2, py: 1.1,
              '&:focus-within': { borderColor: 'rgba(59,130,246,0.4)', boxShadow: '0 0 0 3px rgba(59,130,246,0.08)' },
            }}>
              <FilterListIcon sx={{ fontSize: 16, color: T.muted }} />
              {/* 💡 เปลี่ยน Placeholder ช่องค้นหาให้สื่อความหมายชัดขึ้น */}
              <Box component="input" placeholder="ค้นหาข้อมูลทุกช่อง..."
                value={searchText}
                onChange={e => setSearchText((e.target as HTMLInputElement).value)}
                sx={{
                  background: 'none', border: 'none', outline: 'none',
                  color: T.text, fontFamily: 'Sora, sans-serif', fontSize: 13, width: 230,
                  '&::placeholder': { color: T.muted },
                }}
              />
            </Box>
            <Tooltip title="Export to Excel">
              <IconButton href="http://localhost:8000/api/export" sx={{
                background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)',
                color: T.success, borderRadius: '12px',
                '&:hover': { background: 'rgba(16,185,129,0.2)' },
              }}>
                <DownloadIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {/* ── UPLOADERS SECTION ── */}
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, mb: 4 }}>
          <ModernUploader onSuccess={fetchData} />
          <CheckScanner onSuccess={fetchData} />
        </Box>
        

        {/* ── METRICS (อัปเดตตาม Search แล้ว) ── */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 2, mb: 4 }}>
          
          {/* การ์ด 1: สีฟ้า (รายการทั้งหมด) */}
          <StatCard
            label="รายการที่พบทั้งหมด" value={metrics.total.toLocaleString()} emoji="📄"
            color="#93c5fd" gradient="linear-gradient(90deg,#3b82f6,#06b6d4)"
            sub={<span>ทั้งหมด <span style={{ color: '#60a5fa', fontWeight: 600 }}>{metrics.total}</span> ใบสำคัญ</span>}
          />
          
          {/* การ์ด 2: สีแดง/ชมพู (แทนสีเขียวเดิม) -> ยอดที่ยังไม่ได้จ่าย */}
          <StatCard
            label="ยอดรวมที่ยังไม่ได้จ่าย" value={formatBaht(metrics.pendingAmount)} emoji="💸"
            color="#fca5a5" gradient="linear-gradient(90deg,#ef4444,#f87171)"
            sub={<span>จาก <span style={{ color: '#fca5a5', fontWeight: 600 }}>{metrics.pending.length}</span> รายการที่รอจัดการ</span>}
          />
          
          {/* การ์ด 3: สีเหลือง (คงไว้ตามเดิม) -> จำนวนรายการรอดำเนินการ */}
          <StatCard
            label="รอดำเนินการ" value={metrics.pending.length.toString()} emoji="⏳"
            color="#fcd34d" gradient="linear-gradient(90deg,#f59e0b,#fb923c)"
            sub={<span>รอการจับคู่กับ Statement</span>}
          />
          
        </Box>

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
            <ThemeProvider theme={dataGridDarkTheme}>
            <DataGrid
              rows={filteredRows}
              columns={getInvoiceColumns(bankOptions)}
              loading={loading}
              initialState={{
                sorting: {
                  sortModel: [{ field: 'id', sort: 'desc' }], 
                },
                pagination: {
                  paginationModel: { pageSize: 25, page: 0 },
              }}}
              sx={dataGridStyle}
              processRowUpdate={processRowUpdate}
            />
            </ThemeProvider>
          </Box>
        </Box>

      </Box>
    </Box>
  );
}

export default dynamic(() => Promise.resolve(InvoiceDashboard), { ssr: false });