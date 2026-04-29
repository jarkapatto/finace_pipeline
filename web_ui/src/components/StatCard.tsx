import React from "react";
import { Box, Typography } from "@mui/material";

// 💡 1. ประกาศ Interface เพื่อบอกว่าการ์ดนี้ต้องการข้อมูลอะไรบ้าง
interface StatCardProps {
  label: string;
  value: string | number;
  emoji: string;
  color: string;
  gradient: string;
  sub: React.ReactNode;
  T: any; // รับตัวแปรกล่องสี T มาจากหน้าหลัก
}

// 💡 2. ตัว Component
export default function StatCard({
  label,
  value,
  emoji,
  color,
  gradient,
  sub,
  T,
}: StatCardProps) {
  return (
    <Box
      sx={{
        background: T.surface,
        border: `1px solid ${T.border}`,
        borderRadius: "24px",
        p: 3,
        position: "relative",
        overflow: "hidden",
        transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        boxShadow: `0 10px 30px -10px rgba(0,0,0,0.2)`,
        "&:hover": {
          transform: "translateY(-5px)",
          boxShadow: `0 20px 40px -10px ${color}40`,
          borderColor: color,
        },
      }}
    >
      {/* เอฟเฟกต์แสงสีด้านบนการ์ด */}
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "4px",
          background: gradient,
        }}
      />

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          mb: 2,
        }}
      >
        <Box>
          <Typography
            sx={{ color: T.muted, fontSize: 14, fontWeight: 600, mb: 0.5 }}
          >
            {label}
          </Typography>
          <Typography
            sx={{
              color: T.text,
              fontSize: 32,
              fontWeight: 800,
              fontFamily: "Sora, sans-serif",
            }}
          >
            {value}
          </Typography>
        </Box>
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: "16px",
            background: `${color}15`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 24,
            border: `1px solid ${color}30`,
          }}
        >
          {emoji}
        </Box>
      </Box>

      <Typography
        sx={{
          fontSize: 13,
          color: T.muted,
          display: "flex",
          alignItems: "center",
          gap: 0.5,
        }}
      >
        {sub}
      </Typography>
    </Box>
  );
}
