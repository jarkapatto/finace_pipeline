'use client'
import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  Box, Typography, IconButton, LinearProgress, Button
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import CloseIcon from '@mui/icons-material/Close';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import LayersIcon from '@mui/icons-material/Layers';

// ─── Theme tokens ───────────────────────────────────────────────────────────
const T = {
  bg:          '#070b14',
  surface:     '#0e1525',
  surface2:    '#151d30',
  border:      'rgba(99,179,237,0.12)',
  accent:      '#3b82f6',
  accent3:     '#8b5cf6',
  text:        '#e2e8f0',
  muted:       '#64748b',
  success:     '#10b981',
  danger:      '#ef4444',
};

// ─── Types ───────────────────────────────────────────────────────────────────
interface FileUploadStatus {
  file: File;
  id: string;
  progress: number;
  status: 'idle' | 'uploading' | 'success' | 'error';
  extractedData?: { date: string; amount: number };
}

interface ModernUploaderProps {
  onSuccess?: () => void; // ฟังก์ชันที่จะเรียกเมื่ออัปโหลดสำเร็จ
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function ModernUploader({ onSuccess }: ModernUploaderProps) {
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
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 
      'text/csv': ['.csv'] 
    },
  });

  const removeFile = (id: string) =>
    setFileStatuses(prev => prev.filter(f => f.id !== id));

  /* ── ⚡ Real AI Processing ── */
  const processFiles = async () => {
    const toProcess = fileStatuses.filter(f => f.status === 'idle');

    for (const fs of toProcess) {
      // 1. เปลี่ยนสถานะเป็นกำลังอัปโหลด
      setFileStatuses(prev => prev.map(f => f.id === fs.id ? { ...f, status: 'uploading', progress: 30 } : f));

      const formData = new FormData();
      formData.append('file', fs.file);

      try {
        // 2. ส่งไฟล์ไปที่ Backend จริง (FastAPI)
        const res = await fetch('http://127.0.0.1:8000/api/upload', {
          method: 'POST',
          body: formData,
        });

        if (res.ok) {
          const result = await res.json();
          
          // 3. อัปเดตสถานะเป็น Success พร้อมข้อมูลที่สกัดได้จริง
          setFileStatuses(prev => prev.map(f =>
            f.id === fs.id ? {
              ...f, 
              status: 'success',
              progress: 100,
              extractedData: {
                date: result.date || new Date().toLocaleDateString('th-TH'),
                amount: result.total_amount || 0,
              },
            } : f
          ));

          // 4. ✨ เรียกฟังก์ชัน Refresh ตารางในหน้าหลัก
          if (onSuccess) onSuccess();

        } else {
          throw new Error('Upload failed');
        }
      } catch (error) {
        console.error("Upload error:", error);
        setFileStatuses(prev => prev.map(f => f.id === fs.id ? { ...f, status: 'error' } : f));
      }
    }
  };

  const hasIdle = fileStatuses.some(f => f.status === 'idle');
  const totalMB  = (fileStatuses.reduce((s, f) => s + f.file.size, 0) / 1024 / 1024).toFixed(2);

  return (
    <Box sx={{
      background: T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: '24px',
      p: 4,
      width: '100%',
      boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
    }}>

      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
        <Box sx={{
          width: 40, height: 40, borderRadius: '12px', flexShrink: 0,
          background: `linear-gradient(135deg, ${T.accent}, ${T.accent3})`,
          boxShadow: `0 0 20px ${T.accent}55`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <LayersIcon sx={{ color: 'white', fontSize: 20 }} />
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: 17, color: T.text, lineHeight: 1.2 }}>
            Invoice ETL System
          </Typography>
          <Typography sx={{ fontSize: 12, color: T.muted, mt: 0.25 }}>
            อัปโหลดไฟล์เพื่อให้ AI สกัดข้อมูลเข้าฐานข้อมูล PostgreSQL
          </Typography>
        </Box>
      </Box>

      {/* Drop Zone */}
      <Box
        {...getRootProps()}
        sx={{
          border: `2px dashed ${isDragActive ? T.accent : 'rgba(99,179,237,0.2)'}`,
          borderRadius: '16px',
          p: '30px 24px',
          textAlign: 'center',
          cursor: 'pointer',
          background: isDragActive ? 'rgba(59,130,246,0.07)' : T.surface2,
          transition: 'all 0.25s ease',
          mb: 2.5,
          '&:hover': { borderColor: T.accent, background: 'rgba(59,130,246,0.05)' },
        }}
      >
        <input {...getInputProps()} />
        <CloudUploadIcon sx={{ fontSize: 40, color: isDragActive ? T.accent : '#93c5fd', mb: 1.5 }} />
        <Typography sx={{ fontWeight: 700, fontSize: 14, color: T.text, mb: 0.5 }}>
          {isDragActive ? 'วางไฟล์ได้เลย...' : 'ลากไฟล์ใบสำคัญมาวางที่นี่'}
        </Typography>
        <Typography sx={{ fontSize: 11, color: T.muted }}>
          รองรับ PDF, Excel และ CSV
        </Typography>
      </Box>

      {/* File List */}
      {fileStatuses.length > 0 && (
        <Box sx={{ mb: 2.5 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: 200, overflowY: 'auto' }}>
            {fileStatuses.map((fs) => (
              <FileItem key={fs.id} fs={fs} onRemove={removeFile} />
            ))}
          </Box>
        </Box>
      )}

      {/* Action Bar */}
      {fileStatuses.length > 0 && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 2, borderTop: `1px solid ${T.border}` }}>
          <Typography sx={{ fontSize: 12, color: T.muted }}>
            ไฟล์ทั้งหมด: <span style={{ color: T.text, fontWeight: 700 }}>{totalMB} MB</span>
          </Typography>

          <Button 
            onClick={processFiles} 
            disabled={!hasIdle}
            variant="contained"
            startIcon={<LayersIcon />}
            sx={{
              bgcolor: T.accent,
              borderRadius: '10px',
              textTransform: 'none',
              fontWeight: 700,
              '&:disabled': { bgcolor: 'rgba(255,255,255,0.05)', color: T.muted }
            }}
          >
            Start ETL Processing
          </Button>
        </Box>
      )}
    </Box>
  );
}

// ─── File Item ───
function FileItem({ fs, onRemove }: { fs: FileUploadStatus; onRemove: (id: string) => void }) {
  const sizeMB = (fs.file.size / 1024 / 1024).toFixed(2);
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
      <InsertDriveFileIcon sx={{ color: '#fca5a5', fontSize: 20 }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: 12, fontWeight: 600, color: T.text }}>
          {fs.file.name}
        </Typography>
        {fs.status === 'uploading' && (
          <LinearProgress variant="determinate" value={fs.progress} sx={{ mt: 1, height: 3, borderRadius: 5 }} />
        )}
        {fs.status === 'success' && (
          <Typography sx={{ fontSize: 10, color: T.success, mt: 0.5 }}>✓ สกัดข้อมูลเข้า PostgreSQL สำเร็จ</Typography>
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