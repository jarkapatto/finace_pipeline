"use client";
import React, { useState } from 'react';
import { 
  Dialog, DialogTitle, DialogContent, DialogActions, 
  TextField, Button, Box, MenuItem 
} from '@mui/material';
import { useAppTheme } from '../app/context/ThemeContext';
import axios from 'axios';

// 💡 1. กำหนดรายการกลุ่มบริษัท (โบรสามารถเพิ่ม/แก้ชื่อกลุ่มตรงนี้ได้เลย)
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

export default function BankModal({ open, onClose, onSuccess }: any) {
  const { T } = useAppTheme();
  const [form, setForm] = useState({
    account_no: '',
    account_name: '',
    company_group: '', // ค่าเริ่มต้นเป็นว่าง
    current_balance: 0
  });

  const handleSave = async () => {
    try {
      await axios.post('http://localhost:8000/api/banks', form);
      onSuccess();
      onClose();
      setForm({ account_no: '', account_name: '', company_group: '', current_balance: 0 });
    } catch (err) {
      alert("เกิดข้อผิดพลาด: เลขบัญชีอาจจะซ้ำ!");
    }
  };

  return (
    <Dialog open={open} onClose={onClose} PaperProps={{ sx: { bgcolor: T.surface, color: T.text, borderRadius: '24px', backgroundImage: 'none' } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>🏦 เพิ่มบัญชีธนาคารใหม่</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mt: 1, minWidth: '350px' }}>
          
          {/* ... (TextField อื่นๆ เหมือนเดิม) ... */}
          <TextField 
            label="เลขที่บัญชี" 
            fullWidth value={form.account_no} 
            onChange={e => setForm({...form, account_no: e.target.value})}
            InputLabelProps={{ style: { color: T.muted } }}
            inputProps={{ style: { color: T.text } }}
          />

          <TextField 
            label="ชื่อบัญชี" 
            fullWidth value={form.account_name} 
            onChange={e => setForm({...form, account_name: e.target.value})}
            InputLabelProps={{ style: { color: T.muted } }}
            inputProps={{ style: { color: T.text } }}
          />

          {/* 🎯 2. เปลี่ยนเป็น Dropdown (Select) */}
          <TextField
            select // 💡 บอกว่าเป็น Dropdown
            label="กลุ่มบริษัท"
            fullWidth
            value={form.company_group}
            onChange={e => setForm({...form, company_group: e.target.value})}
            InputLabelProps={{ style: { color: T.muted } }}
            // ปรับแต่งสีของตัวเลือกข้างใน
            SelectProps={{
              MenuProps: {
                PaperProps: {
                  sx: { bgcolor: T.surface, color: T.text }
                }
              }
            }}
            inputProps={{ style: { color: T.text } }}
            sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: T.border } } }}
          >
            {COMPANY_GROUPS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>

          <TextField 
            label="ยอดเงินปัจจุบัน" 
            type="number" fullWidth value={form.current_balance} 
            onChange={e => setForm({...form, current_balance: Number(e.target.value)})}
            InputLabelProps={{ style: { color: T.muted } }}
            inputProps={{ style: { color: T.text } }}
          />
        </Box>
      </DialogContent>
      <DialogActions sx={{ p: 3 }}>
        <Button onClick={onClose} sx={{ color: T.muted }}>ยกเลิก</Button>
        <Button variant="contained" onClick={handleSave} sx={{ bgcolor: T.accent, borderRadius: '12px', px: 4, fontWeight: 700 }}>บันทึก</Button>
      </DialogActions>
    </Dialog>
  );
}