'use client'
import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { 
    Box, Typography, LinearProgress, Button, 
    Dialog, DialogTitle, DialogContent, DialogActions,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Checkbox
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import DownloadIcon from '@mui/icons-material/Download';
import SearchIcon from '@mui/icons-material/Search';
import { useAppTheme } from '../app/context/ThemeContext';

interface StatementReconcilerProps {
  onSuccess?: () => void; 
}

// 🎯 โครงสร้างข้อมูลที่รับกลับมาจาก AI
interface MatchedItem {
    invoice_id: number;
    pv_no: string;
    details: string;
    receiver: string;
    amount_str: string;
    is_processed: boolean;
    check_passed_date: string;
    ac_no: string;
    print_no: string;
    selected?: boolean; // เอาไว้เช็คว่าลูกค้าติ๊กเลือกหรือเปล่า
    [key: string]: any; // เผื่อมีพิกัด (temp_coords) แนบมาด้วย
}

export default function StatementReconciler({ onSuccess }: StatementReconcilerProps) {
    const [file, setFile] = useState<File | null>(null);
    const [status, setStatus] = useState<'idle' | 'scanning' | 'reviewing' | 'finalizing' | 'completed'>('idle');
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [matchedItems, setMatchedItems] = useState<MatchedItem[]>([]);
    const { T, isDarkMode } = useAppTheme();

    const onDrop = useCallback((acceptedFiles: File[]) => {
        if (acceptedFiles.length > 0) {
            setFile(acceptedFiles[0]);
            setStatus('idle');
            setDownloadUrl(null);
            setMatchedItems([]);
        }
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: { 'application/pdf': ['.pdf'] },
        multiple: false
    });

    // 🎯 Step 1: ส่งไฟล์ไปให้ AI สแกนหา Amount แล้วส่งข้อมูลกลับมาโชว์ (ไม่วาด PDF)
    const handleScanPreview = async () => {
        if (!file) return;
        setStatus('scanning');
        const formData = new FormData();
        formData.append('file', file);

        try {
            // 💡 แนะนำให้เปลี่ยนชื่อ Endpoint ฝั่ง Backend เป็น preview-reconcile
            const res = await fetch('http://127.0.0.1:8000/api/preview-reconcile', {
                method: 'POST',
                body: formData,
            });

            if (res.ok) {
                const data: MatchedItem[] = await res.json();
                // ตั้งค่า default ให้ติ๊กถูกทุกอันที่หาเจอ
                const itemsWithSelection = data.map(item => ({ ...item, selected: true }));
                setMatchedItems(itemsWithSelection);
                setStatus('reviewing'); // เปิด Pop-up
            } else {
                throw new Error(await res.text());
            }
        } catch (error) {
            console.error("❌ Scan Error:", error);
            setStatus('idle');
            alert("สแกนเอกสารไม่สำเร็จ: " + error);
        }
    };

    // 🎯 Step 2: ส่งรายการที่เลือก + ไฟล์เดิม ไปให้ Backend วาด PDF และลง Database
    const handleFinalize = async () => {
        if (!file) return;
        setStatus('finalizing');

        // กรองเอาเฉพาะรายการที่ลูกค้าติ๊กถูก
        const selectedItems = matchedItems.filter(item => item.selected);
        
        const formData = new FormData();
        formData.append('file', file);
        formData.append('items', JSON.stringify(selectedItems)); // ส่งข้อมูลที่ลูกค้าเลือกไปด้วย

        try {
            // 💡 ยิงไป Endpoint ใหม่ที่จะทำหน้าที่วาด PDF ของจริง
            const res = await fetch('http://127.0.0.1:8000/api/finalize-reconcile', {
                method: 'POST',
                body: formData,
            });

            if (res.ok) {
                const blob = await res.blob();
                const url = window.URL.createObjectURL(blob);
                setDownloadUrl(url);
                setStatus('completed');
                if (onSuccess) onSuccess();
            } else {
                throw new Error(await res.text());
            }
        } catch (error) {
            console.error("❌ Finalize Error:", error);
            setStatus('reviewing'); // กลับไปหน้า Pop-up ถ้ายิงไม่สำเร็จ
            alert("บันทึกข้อมูลไม่สำเร็จ: " + error);
        }
    };

    // ฟังก์ชันเปิด-ปิด Checkbox ในตาราง
    const toggleSelection = (index: number) => {
        const newItems = [...matchedItems];
        newItems[index].selected = !newItems[index].selected;
        setMatchedItems(newItems);
    };

    return (
        <Box sx={{ 
            background: T.surface, border: `1px solid ${T.border}`, 
            borderRadius: '24px', p: 4, width: '100%', boxShadow: '0 24px 60px rgba(0,0,0,0.5)' 
        }}>
            {/* ... Header & Dropzone (โค้ดเดิม) ... */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
                <Box sx={{ 
                    width: 40, height: 40, borderRadius: '12px', 
                    background: `linear-gradient(135deg, ${T.accent3}, #a855f7)`, 
                    display: 'flex', alignItems: 'center', justifyContent: 'center' 
                }}>
                    <PictureAsPdfIcon sx={{ color: T.text , fontSize: 20 }} />
                </Box>
                <Box>
                    <Typography sx={{ fontWeight: 700, fontSize: 17, color: T.text }}>Bank Statement Verifier</Typography>
                    <Typography sx={{ fontSize: 12, color: T.muted }}>ระบบตรวจสอบยอดเงินและวาด Checkmark อัตโนมัติ</Typography>
                </Box>
            </Box>

            <Box {...getRootProps()} sx={{ 
                border: `2px dashed ${isDragActive ? T.accent3 : 'rgba(139, 92, 246, 0.2)'}`, 
                borderRadius: '16px', p: 4, textAlign: 'center', cursor: 'pointer', 
                background: T.surface2, mb: 3, transition: '0.2s'
            }}>
                <input {...getInputProps()} />
                <CloudUploadIcon sx={{ fontSize: 40, color: T.text , mb: 1.5 }} />
                <Typography sx={{ color: T.text, fontWeight: 500 }}>
                    {file ? file.name : 'ลากไฟล์ Statement PDF มาวางที่นี่'}
                </Typography>
            </Box>

            {(status === 'scanning' || status === 'finalizing') && (
                <LinearProgress sx={{ 
                    mb: 2, borderRadius: 2, height: 6, bgcolor: 'rgba(255,255,255,0.1)', 
                    '& .MuiLinearProgress-bar': { bgcolor: T.accent3 } 
                }} />
            )}

            <Box sx={{ display: 'flex', gap: 2 }}>
                <Button 
                    fullWidth variant="contained" 
                    onClick={handleScanPreview} 
                    disabled={!file || (status !== 'idle' && status !== 'completed')}
                    startIcon={status === 'completed' ? <CheckCircleIcon /> : <SearchIcon />}
                    sx={{ 
                        bgcolor: T.accent3, borderRadius: '12px', py: 1.5, fontWeight: 700,
                        '&:hover': { bgcolor: T.accent3, filter: 'brightness(1.1)' },
                        '&:disabled': { bgcolor: 'rgba(255,255,255,0.05)', color: T.muted }
                    }}
                >
                    {status === 'scanning' ? 'AI กำลังค้นหายอดเงิน...' : 
                     status === 'completed' ? 'ตรวจสอบเสร็จสิ้น' : 'สแกนหาข้อมูล (Preview)'}
                </Button>

                {downloadUrl && (
                    <Button 
                        variant="outlined" href={downloadUrl} download="Verified_Statement.pdf"
                        startIcon={<DownloadIcon />}
                        sx={{ 
                            borderRadius: '12px', borderColor: T.success, color: T.success, px: 4,
                            '&:hover': { borderColor: T.success, bgcolor: 'rgba(16, 185, 129, 0.1)' } 
                        }}
                    >
                        ดาวน์โหลด PDF
                    </Button>
                )}
            </Box>

            {/* 🎯 Pop-up Review รายการ */}
            <Dialog 
                open={status === 'reviewing'} 
                onClose={() => setStatus('idle')}
                maxWidth="md" fullWidth
                PaperProps={{ sx: { background: T.surface, color: T.text, borderRadius: '16px' } }}
            >
                <DialogTitle sx={{ fontWeight: 'bold', borderBottom: `1px solid ${T.border}` }}>
                    ยืนยันรายการที่จับคู่พบ ({matchedItems.length} รายการ)
                </DialogTitle>
                <DialogContent sx={{ mt: 2 }}>
                    <TableContainer component={Paper} sx={{ background: T.surface2, boxShadow: 'none' }}>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ color: T.muted }}>เลือก</TableCell>
                                    <TableCell sx={{ color: T.muted }}>เลขที่พิมพ์</TableCell>
                                    <TableCell sx={{ color: T.muted }}>PV No.</TableCell>
                                    <TableCell sx={{ color: T.muted }}>เลขที่บัญชี</TableCell>
                                    <TableCell sx={{ color: T.muted }}>รายละเอียด</TableCell>
                                    <TableCell sx={{ color: T.muted }}>ผู้รับเงิน</TableCell>
                                    <TableCell sx={{ color: T.muted }}>ยอดเงิน</TableCell>
                                    <TableCell sx={{ color: T.muted }}>วันที่ตรวจสอบ</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {matchedItems.map((item, index) => (
                                    <TableRow key={index} sx={{ opacity: item.selected ? 1 : 0.5 }}>
                                        <TableCell>
                                            <Checkbox 
                                                checked={item.selected} 
                                                onChange={() => toggleSelection(index)} 
                                                sx={{ color: T.accent3, '&.Mui-checked': { color: T.accent3 } }}
                                            />
                                        </TableCell>
                                        <TableCell sx={{ color: T.text }}>{item.print_no}</TableCell>
                                        <TableCell sx={{ color: T.text }}>{item.pv_no}</TableCell>
                                        <TableCell sx={{ color: T.text, fontWeight: 'bold'}}>{item.ac_no || '-'}</TableCell>
                                        <TableCell sx={{ color: T.text }}>{item.details}</TableCell>
                                        <TableCell sx={{ color: T.text }}>{item.receiver}</TableCell>
                                        <TableCell sx={{ color: T.text, fontWeight: 'bold' }}>{item.amount_str}</TableCell>
                                        <TableCell sx={{ color: T.text }}>
                                            {item.check_passed_date || '-'}
                                            {item.is_processed && <span style={{color: 'green', marginLeft: 8}}>(ผ่านแล้ว)</span>}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </DialogContent>
                <DialogActions sx={{ p: 3, borderTop: `1px solid ${T.border}` }}>
                    <Button onClick={() => setStatus('idle')} sx={{ color: T.muted }}>ยกเลิก</Button>
                    <Button 
                        onClick={handleFinalize} 
                        variant="contained"
                        sx={{ bgcolor: T.accent3, borderRadius: '8px', '&:hover': { filter: 'brightness(1.1)' } }}
                    >
                        ยืนยันและประมวลผล PDF
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}