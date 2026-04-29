'use client'
import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Box, Typography, LinearProgress, Button } from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import DownloadIcon from '@mui/icons-material/Download';
import { useAppTheme } from '../app/context/ThemeContext';
// คุมโทนสีตาม UI เดิมของคุณ
interface StatementReconcilerProps {
  onSuccess?: () => void; // ใส่ ? ไว้แปลว่า จะส่งหรือไม่ส่งมาก็ได้
}


export default function StatementReconciler() {
    const [file, setFile] = useState<File | null>(null);
    const [status, setStatus] = useState<'idle' | 'processing' | 'completed'>('idle');
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const { T, isDarkMode } = useAppTheme();
    const onDrop = useCallback((acceptedFiles: File[]) => {
        if (acceptedFiles.length > 0) {
            console.log("📁 เลือกไฟล์แล้ว:", acceptedFiles[0].name);
            setFile(acceptedFiles[0]);
            setStatus('idle');
            setDownloadUrl(null);
        }
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: { 'application/pdf': ['.pdf'] },
        multiple: false
    });

    const handleReconcile = async () => {
        if (!file) return;
        
        console.log("🚀 [Frontend] เริ่มกระบวนการส่งไฟล์ไปที่ Backend...");
        setStatus('processing');

        const formData = new FormData();
        formData.append('file', file);

        try {
            // ยิงไปที่ Endpoint ใน FastAPI ของคุณ
            const res = await fetch('http://127.0.0.1:8000/api/verify-statement', {
                method: 'POST',
                body: formData,
            });

            console.log("📡 [Backend] ตอบกลับมาด้วยสถานะ:", res.status);

            if (res.ok) {
                const blob = await res.blob();
                console.log("✅ [Frontend] ได้รับไฟล์ PDF ที่แก้ไขแล้ว ขนาด:", blob.size, "bytes");
                
                const url = window.URL.createObjectURL(blob);
                setDownloadUrl(url);
                setStatus('completed');
            } else {
                const errorText = await res.text();
                console.error("❌ [Backend] เกิดข้อผิดพลาด:", errorText);
                setStatus('idle');
                alert("เกิดข้อผิดพลาดจากฝั่ง Server: " + errorText);
            }
        } catch (error) {
            console.error("❌ [Network] การเชื่อมต่อล้มเหลว:", error);
            setStatus('idle');
            alert("ไม่สามารถเชื่อมต่อกับ Backend ได้ (Check CORS or FastAPI Port)");
        }
    };

    return (
        <Box sx={{ 
            background: T.surface, 
            border: `1px solid ${T.border}`, 
            borderRadius: '24px', 
            p: 4, 
            width: '100%', 
            boxShadow: '0 24px 60px rgba(0,0,0,0.5)' 
        }}>
            {/* Header ส่วนหัว Component */}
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
                    <Typography sx={{ fontSize: 12, color: T.muted }}>จับคู่ยอดเงินจาก Database และวาด Checkmark อัตโนมัติ</Typography>
                </Box>
            </Box>

            {/* Drop Zone สำหรับลากวางไฟล์ */}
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
                <Typography sx={{ fontSize: 11, color: T.muted, mt: 1 }}>
                    เฉพาะไฟล์ PDF เท่านั้น (AI จะค้นหาพิกัดยอดเงินในเอกสาร)
                </Typography>
            </Box>

            {/* Progress Bar เมื่อกำลังประมวลผล */}
            {status === 'processing' && (
                <LinearProgress sx={{ 
                    mb: 2, borderRadius: 2, height: 6, 
                    bgcolor: 'rgba(255,255,255,0.1)', 
                    '& .MuiLinearProgress-bar': { bgcolor: T.accent3 } 
                }} />
            )}

            {/* ปุ่มกด Action */}
            <Box sx={{ display: 'flex', gap: 2 }}>
                <Button 
                    fullWidth 
                    variant="contained" 
                    onClick={handleReconcile} 
                    disabled={!file || status !== 'idle'}
                    startIcon={status === 'completed' ? <CheckCircleIcon /> : <CloudUploadIcon />}
                    sx={{ 
                        bgcolor: T.accent3, borderRadius: '12px', py: 1.5, fontWeight: 700,
                        '&:hover': { bgcolor: T.accent3, filter: 'brightness(1.1)' },
                        '&:disabled': { bgcolor: 'rgba(255,255,255,0.05)', color: T.muted }
                    }}
                >
                    {status === 'processing' ? 'AI กำลังตรวจสอบยอดเงิน...' : 
                     status === 'completed' ? 'ตรวจสอบเสร็จสิ้น' : 'เริ่มกระบวนการ Verify'}
                </Button>

                {/* ปุ่มดาวน์โหลดผลลัพธ์ (จะปรากฏเมื่อสำเร็จเท่านั้น) */}
                {downloadUrl && (
                    <Button 
                        variant="outlined" 
                        href={downloadUrl} 
                        download="Verified_Statement.pdf"
                        startIcon={<DownloadIcon />}
                        sx={{ 
                            borderRadius: '12px', borderColor: T.success, color: T.success, px: 4,
                            '&:hover': { borderColor: T.success, bgcolor: 'rgba(16, 185, 129, 0.1)' } 
                        }}
                    >
                        ดาวน์โหลด
                    </Button>
                )}
            </Box>
        </Box>
    );
}