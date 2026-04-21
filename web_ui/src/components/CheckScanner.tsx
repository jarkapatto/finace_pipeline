'use client'
import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import {
    Box, Typography, IconButton, LinearProgress, Button
} from '@mui/material';
import CloudDoneIcon from '@mui/icons-material/CloudDone';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import CloseIcon from '@mui/icons-material/Close';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';

// ─── Theme tokens ───────────────────────────────────────────────────────────
const T = {
    bg: '#070b14',
    surface: '#0e1525',
    surface2: '#151d30',
    border: 'rgba(99,179,237,0.12)',
    accent: '#3b82f6', // Blue
    accent3: '#8b5cf6', // Purple (ใช้สีนี้เป็นหลักสำหรับ Scanner)
    text: '#e2e8f0',
    muted: '#64748b',
    success: '#10b981',
    danger: '#ef4444',
};

// ─── Types ───────────────────────────────────────────────────────────────────
interface FileUploadStatus {
    file: File;
    id: string;
    progress: number;
    status: 'idle' | 'uploading' | 'success' | 'error';
    matchCount?: number;
}

interface CheckScannerProps {
    onSuccess?: (file: File) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function CheckScanner({ onSuccess }: CheckScannerProps) {
    const [fileStatuses, setFileStatuses] = useState<FileUploadStatus[]>([]);

    const onDrop = useCallback((acceptedFiles: File[]) => {
        setFileStatuses(prev => {
            const existingKeys = new Set(prev.map(f => f.file.name + f.file.size));
            const newFiles: FileUploadStatus[] = acceptedFiles
                .filter(f => !existingKeys.has(f.name + f.size))
                .map(file => ({ file, id: `${file.name}-${Date.now()}`, progress: 0, status: 'idle' }));
            return [...prev, ...newFiles];
        });
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf'],
            'image/*': ['.jpg', '.jpeg', '.png']
        },
    });

    const removeFile = (id: string) =>
        setFileStatuses(prev => prev.filter(f => f.id !== id));

    /* ── ⚡ AI Statement Scanning ── */
    const processFiles = async () => {
        const toProcess = fileStatuses.filter(f => f.status === 'idle');
        console.log("Files to process:", toProcess.length);

        for (const fs of toProcess) {
            console.log("Sending file to Backend:", fs.file.name);
            setFileStatuses(prev => prev.map(f => f.id === fs.id ? { ...f, status: 'uploading', progress: 40 } : f));

            const formData = new FormData();
            formData.append('file', fs.file);

            try {
                // ยิงไปที่ Endpoint สำหรับ Scan Statement / Check
                const res = await fetch('http://127.0.0.1:8000/api/scan-check', {
                    method: 'POST',
                    body: formData,
                });
                    
                await new Promise(resolve => setTimeout(resolve, 2000));

                if (res.ok) {
                    const result = await res.json();

                    setFileStatuses(prev => prev.map(f =>
                        f.id === fs.id ? {
                            ...f,
                            status: 'success',
                            progress: 100,
                            matchCount: result.match_count
                        } : f
                    ));

                    // สั่งให้ตารางหลัก Refresh ข้อมูล
                    if (onSuccess) onSuccess(fs.file);

                } else {
                    throw new Error('Scan failed');
                }
            } catch (error) {
                console.error("Scan error:", error);
                setFileStatuses(prev => prev.map(f => f.id === fs.id ? { ...f, status: 'error' } : f));
            }
        }
    };

    const hasIdle = fileStatuses.some(f => f.status === 'idle');
    const totalFiles = fileStatuses.length;

    return (
        <Box sx={{
            background: T.surface,
            border: `1px solid ${T.border}`,
            borderRadius: '24px',
            p: 4,
            width: '100%',
            boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
            position: 'relative',
            overflow: 'hidden'
        }}>
            {/* Background Glow */}
            <Box sx={{
                position: 'absolute', top: -100, right: -100, width: 300, height: 300,
                background: `radial-gradient(circle, ${T.accent3}15 0%, transparent 70%)`,
                pointerEvents: 'none'
            }} />

            {/* Header */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
                <Box sx={{
                    width: 40, height: 40, borderRadius: '12px', flexShrink: 0,
                    background: `linear-gradient(135deg, ${T.accent3}, #a855f7)`,
                    boxShadow: `0 0 20px ${T.accent3}55`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                    <ReceiptLongIcon sx={{ color: 'white', fontSize: 20 }} />
                </Box>
                <Box>
                    <Typography sx={{ fontWeight: 700, fontSize: 17, color: T.text, lineHeight: 1.2 }}>
                        AI Check Scanner
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: T.muted, mt: 0.25 }}>
                        สแกน Statement เพื่ออัปเดตสถานะเช็คในฐานข้อมูล
                    </Typography>
                </Box>
            </Box>

            {/* Drop Zone */}
            <Box
                {...getRootProps()}
                sx={{
                    border: `2px dashed ${isDragActive ? T.accent3 : 'rgba(139, 92, 246, 0.2)'}`,
                    borderRadius: '16px',
                    p: '30px 24px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    background: isDragActive ? 'rgba(139, 92, 246, 0.07)' : T.surface2,
                    transition: 'all 0.25s ease',
                    mb: 2.5,
                    '&:hover': { borderColor: T.accent3, background: 'rgba(139, 92, 246, 0.05)' },
                }}
            >
                <input {...getInputProps()} />
                <CloudDoneIcon sx={{ fontSize: 40, color: isDragActive ? T.accent3 : '#c084fc', mb: 1.5 }} />
                <Typography sx={{ fontWeight: 700, fontSize: 14, color: T.text, mb: 0.5 }}>
                    {isDragActive ? 'วางไฟล์ Statement ได้เลย...' : 'ลากไฟล์ Statement / รูปเช็คมาวาง'}
                </Typography>
                <Typography sx={{ fontSize: 11, color: T.muted }}>
                    รองรับ PDF และไฟล์รูปภาพ (AI จะจับคู่ PV อัตโนมัติ)
                </Typography>
            </Box>

            {/* File List */}
            {totalFiles > 0 && (
                <Box sx={{ mb: 2.5 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: 180, overflowY: 'auto', pr: 0.5 }}>
                        {fileStatuses.map((fs) => (
                            <FileItem key={fs.id} fs={fs} onRemove={removeFile} />
                        ))}
                    </Box>
                </Box>
            )}

            {/* Action Bar */}
            {totalFiles > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 2, borderTop: `1px solid ${T.border}` }}>
                    <Typography sx={{ fontSize: 12, color: T.muted }}>
                        เตรียมพร้อม: <span style={{ color: T.text, fontWeight: 700 }}>{totalFiles} ไฟล์</span>
                    </Typography>

                    <Button
                        onClick={processFiles}
                        disabled={!hasIdle}
                        variant="contained"
                        startIcon={<CloudDoneIcon />}
                        sx={{
                            bgcolor: T.accent3,
                            borderRadius: '10px',
                            textTransform: 'none',
                            px: 3,
                            fontWeight: 700,
                            boxShadow: `0 4px 14px ${T.accent3}4d`,
                            '&:hover': { bgcolor: T.accent3, filter: 'brightness(1.1)' },
                            '&:disabled': { bgcolor: 'rgba(255,255,255,0.05)', color: T.muted }
                        }}
                    >
                        Run AI Matching
                    </Button>
                </Box>
            )}
        </Box>
    );
}

// ─── File Item ───
function FileItem({ fs, onRemove }: { fs: FileUploadStatus; onRemove: (id: string) => void }) {
    const isImage = fs.file.type.startsWith('image/');
    const borderColor = fs.status === 'success' ? T.success : fs.status === 'error' ? T.danger : T.border;

    return (
        <Box sx={{
            background: T.surface2,
            border: `1px solid ${borderColor}`,
            borderRadius: '12px',
            p: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
        }}>
            <Box sx={{ color: isImage ? '#fbbf24' : '#f87171' }}>
                <InsertDriveFileIcon fontSize="small" />
            </Box>

            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 12, fontWeight: 600, color: T.text }}>
                    {fs.file.name}
                </Typography>
                {fs.status === 'uploading' && (
                    <LinearProgress variant="determinate" value={fs.progress}
                        sx={{ mt: 1, height: 3, borderRadius: 5, bgcolor: 'rgba(255,255,255,0.05)', '& .MuiLinearProgress-bar': { bgcolor: T.accent3 } }}
                    />
                )}
                {fs.status === 'success' && (
                    <Typography sx={{ fontSize: 10, color: T.success, mt: 0.5, fontWeight: 500 }}>
                        ✓ พบข้อมูลที่ตรงกัน {fs.matchCount || 0} รายการ
                    </Typography>
                )}
            </Box>

            {fs.status === 'idle' && (
                <IconButton size="small" onClick={() => onRemove(fs.id)} sx={{ color: T.muted }}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            )}
            {fs.status === 'success' && <CheckCircleIcon sx={{ color: T.success, fontSize: 18 }} />}
        </Box>
    );
}