"use client";
import React, { useState, useMemo } from "react";
import { 
  Dialog, DialogTitle, DialogContent, Box, Typography, Switch, 
  Chip, IconButton, Button, Tooltip, Divider, Slide, TextField, DialogActions,
  MenuItem
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import EditIcon from "@mui/icons-material/Edit";
import { TransitionProps } from "@mui/material/transitions";
import { useAppTheme } from "../app/context/ThemeContext";
import axios from "axios";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";

const COMPANY_GROUPS = [
  { value: 'ไทยยนต์', label: 'ไทยยนต์' },
  { value: 'T.T.COM', label: 'T.T.COM' },
  { value: 'ขอนแก่น', label: 'ขอนแก่น' },
  { value: 'มิตซู', label: 'มิตซู' },
  { value: 'ไทยยนต์ทรัค', label: 'ไทยยนต์ทรัค' },
  { value: 'ในเครือ', label: 'ในเครือ' },
  { value: 'ทีทีแอ็ต',   label: 'ทีทีแอ็ต' },
  { value: 'ที.ปิโตรเลียม',   label: 'ที.ปิโตรเลียม' },
  { value: 'ยอดทะลุเป้าคอฟฟี่',   label: 'ยอดทะลุเป้าคอฟฟี่' },
  { value: 'ไทยยนต์ ออโต้โมทีฟ',   label: 'ไทยยนต์ ออโต้โมทีฟ' },
  { value: 'บ.ทีเพ้นท์',   label: 'บ.ทีเพ้นท์' },
];



// 🌟 อนิเมชัน Slide ขึ้นตอนเปิด Modal จัดการบัญชี
const Transition = React.forwardRef(function Transition(
  props: TransitionProps & { children: React.ReactElement<any, any> },
  ref: React.Ref<unknown>,
) {
  return <Slide direction="up" ref={ref} {...props} />;
});

export default function AccountManager({ open, onClose, banks, onRefresh }: any) {
  const { T } = useAppTheme();

  // 🎯 State สำหรับ Popup แก้ไขกลุ่มบริษัท
  const [editGroup, setEditGroup] = useState({ open: false, id: null, currentGroup: "" });

  const activeAccounts = useMemo(() => 
    banks.filter((b: any) => b.is_active === true || b.is_active === 't' || b.is_active === undefined), 
  [banks]);

  const inactiveAccounts = useMemo(() => 
    banks.filter((b: any) => b.is_active === false || b.is_active === 'f'), 
  [banks]);

  // 🎯 ฟังก์ชันสลับสถานะ เปิด/ปิด
  const toggleStatus = async (id: number, current: any) => {
    const isNowActive = current === true || current === 't' || current === undefined;
    const nextStatus = !isNowActive; 

    try {
      // 💡 อย่าลืมแก้ Backend ให้เป็น /api/banks/{bank_id} เหมือนเดิมด้วยนะโบร!
      const res = await axios.patch(`http://127.0.0.1:8000/api/banks/${id}`, { 
        is_active: nextStatus 
      });
      if (res.status === 200) {
        onRefresh(id, nextStatus); 
      }
    } catch (err) { console.error(err); }
  };

  // 🎯 ฟังก์ชันบันทึกกลุ่มบริษัท
  const handleSaveGroup = async () => {
    try {
      const res = await axios.patch(`http://127.0.0.1:8000/api/banks/${editGroup.id}`, {
        company_group: editGroup.currentGroup
      });
      if (res.status === 200) {
        onRefresh(); // โหลดข้อมูลใหม่เพื่อให้หน้าจออัปเดตชื่อกลุ่ม
        setEditGroup({ open: false, id: null, currentGroup: "" });
      }
    } catch (err) { console.error("Update Group Error:", err); }
  };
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
        const res = await fetch(`http://localhost:8000/api/banks/${deleteTargetId}`, {
          method: 'DELETE'
        });
        
        if (res.ok) {
          onRefresh(); 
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
  return (
    <>
      <Dialog 
        open={open} 
        onClose={onClose} 
        maxWidth="lg" 
        fullWidth 
        TransitionComponent={Transition}
        PaperProps={{ sx: { bgcolor: T.surface, color: T.text, borderRadius: '28px', overflow: 'hidden' } }}
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, p: 3, pb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <span className="text-3xl drop-shadow-md">🏦</span> 
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2 }}>จัดการสถานะและกลุ่มบัญชี</Typography>
              <Typography variant="caption" sx={{ color: T.muted }}>ควบคุมกระแสเงินสดแยกตามกลุ่มธุรกิจ</Typography>
            </Box>
          </Box>
          <IconButton onClick={onClose} sx={{ color: T.muted, bgcolor: 'rgba(0,0,0,0.05)', '&:hover': { bgcolor: 'rgba(0,0,0,0.1)' } }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ borderColor: T.border, display: 'flex', gap: 4, p: 4, minHeight: '70vh', bgcolor: T.bg }}>
          
          {/* 🟢 ฝั่งเปิดใช้งาน */}
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#10B981', mb: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] animate-pulse" /> เปิดใช้งานอยู่ ({activeAccounts.length})
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto', pr: 1 }}>
              {activeAccounts.map((bank: any, index: number) => (
                <AccountRow 
                  key={`active-${bank.id}`} 
                  bank={bank} 
                  index={index}
                  onToggle={() => toggleStatus(bank.id, bank.is_active)} 
                  onEditGroup={() => setEditGroup({ open: true, id: bank.id, currentGroup: bank.company_group || "" })}
                  onDelete={() => handleDeleteClick(bank.id)}
                />
              ))}
            </Box>
          </Box>

          <Divider orientation="vertical" flexItem sx={{ borderColor: T.border, borderStyle: 'dashed' }} />

          {/* 🔴 ฝั่งปิดใช้งาน */}
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: T.danger, mb: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> ปิดบัญชีแล้ว ({inactiveAccounts.length})
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto', pr: 1 }}>
              {inactiveAccounts.map((bank: any, index: number) => (
                <AccountRow 
                  key={`inactive-${bank.id}`} 
                  bank={bank} 
                  index={index}
                  onToggle={() => toggleStatus(bank.id, bank.is_active)} 
                  onEditGroup={() => setEditGroup({ open: true, id: bank.id, currentGroup: bank.company_group || "" })}
                  onDelete={() => handleDeleteClick(bank.id)}
                />
              ))}
            </Box>
          </Box>
        </DialogContent>
      </Dialog>

      {/* 🎯 Popup สำหรับแก้ไขกลุ่มบริษัท (เปลี่ยนเป็น Dropdown) */}
      <Dialog 
        open={editGroup.open} 
        onClose={() => setEditGroup({ ...editGroup, open: false })}
        PaperProps={{ sx: { bgcolor: T.surface, color: T.text, borderRadius: '20px', minWidth: '350px' } }}
      >
        <DialogTitle sx={{ fontWeight: 800 }}>✏️ เปลี่ยนกลุ่มธุรกิจ</DialogTitle>
        <DialogContent>
          <TextField
            select
            fullWidth
            variant="outlined"
            size="small"
            value={editGroup.currentGroup}
            onChange={(e) => setEditGroup({ ...editGroup, currentGroup: e.target.value })}
            sx={{ 
              mt: 1, 
              '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: T.border } },
              '& .MuiInputBase-input': { color: T.text },
              '& .MuiSvgIcon-root': { color: T.muted }
            }}
            SelectProps={{
              MenuProps: {
                PaperProps: { sx: { bgcolor: T.surface, color: T.text, borderRadius: '12px' } }
              }
            }}
          >
            {COMPANY_GROUPS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setEditGroup({ ...editGroup, open: false })} sx={{ color: T.muted }}>ยกเลิก</Button>
          <Button onClick={handleSaveGroup} variant="contained" sx={{ bgcolor: T.accent, borderRadius: '12px' }}>บันทึก</Button>
        </DialogActions>
      </Dialog>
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
    </>
  );
}

// 🎯 Component แต่ละแถว (โชว์ข้อมูล และ Chip ให้กดแก้)
function AccountRow({ bank, onToggle, onEditGroup, onDelete,index }: any) {
  const { T } = useAppTheme();
  const isActive = (bank.is_active === true || bank.is_active === 't' || bank.is_active === undefined);

  return (
    <Box 
      sx={{ 
        p: 2, 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        bgcolor: isActive ? 'rgba(16, 185, 129, 0.03)' : 'rgba(239, 68, 68, 0.03)', 
        borderRadius: '20px', 
        border: `1px solid ${isActive ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`,
        animation: `fadeInUp 0.4s ease-out forwards`,
        animationDelay: `${index * 0.05}s`,
        opacity: 0,
        transform: 'translateY(10px)',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', 
        '&:hover': { 
          transform: 'translateY(-3px) scale(1.01)',
          boxShadow: `0 8px 24px ${isActive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)'}`,
          borderColor: isActive ? '#10B981' : T.danger
        },
        '@keyframes fadeInUp': {
          'to': { opacity: 1, transform: 'translateY(0)' }
        }
      }}
    >
      <Box sx={{ flex: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
          <Typography sx={{ fontWeight: 800, fontSize: '0.95rem' }}>{bank.account_no}</Typography>
          
          <Tooltip title="คลิกเพื่อเปลี่ยนกลุ่ม">
            <Chip 
              icon={<EditIcon sx={{ fontSize: '12px !important' }} />}
              label={bank.company_group || 'ไม่ระบุกลุ่ม'} 
              size="small" 
              onClick={onEditGroup}
              sx={{ 
                bgcolor: T.accent + '20', 
                color: T.accent, 
                fontWeight: 800, 
                fontSize: '11px', 
                cursor: 'pointer', 
                transition: '0.2s',
                '&:hover': { bgcolor: T.accent + '40', transform: 'scale(1.05)' },
                '& .MuiChip-icon': { color: T.accent }
              }} 
            />
          </Tooltip>
        </Box>
        <Typography variant="caption" sx={{ color: T.muted, display: 'flex', alignItems: 'center', gap: 1 }}>
          <span className="font-mono bg-black/10 px-1.5 py-0.5 rounded-md">{bank.account_name}</span>
          • {bank.current_balance?.toLocaleString()} ฿
        </Typography>
      </Box>
      <Tooltip title="ลบบัญชี">
          <IconButton 
            onClick={onDelete} 
            size="small" 
            sx={{ 
              color: T.danger, 
              opacity: 0.7,
              '&:hover': { opacity: 1, bgcolor: 'rgba(239, 68, 68, 0.1)', transform: 'scale(1.1)' },
              transition: 'all 0.2s'
            }}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      <Switch 
        checked={isActive} 
        onChange={onToggle} 
        color="success" 
        sx={{ 
          transform: 'scale(1.1)',
          '& .MuiSwitch-switchBase.Mui-checked': { color: '#10B981' },
          '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#10B981' }
        }}
      />
    </Box>
    
    );      
}

function fetchData() {
    throw new Error("Function not implemented.");
}
