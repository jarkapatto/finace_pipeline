'use client';
import { useState } from 'react';
// นำเข้า Component ใหม่ที่เราสร้างขึ้นเพื่อการ Reconcile โดยเฉพาะ
import StatementReconciler from '../../components/StatementReconciler';
import Link from 'next/link';
export default function VerifyPage() {
    // หน้านี้จะทำหน้าที่เป็น Container หลัก
    // โดยส่งมอบหน้าที่การประมวลผลให้ StatementReconciler จัดการ

    return (
        <div className="p-10 bg-[#0b1120] min-h-screen flex flex-col ">
            
            {/* ส่วนหัวของหน้าจอ */}
            <div className="w-full max-w-5xl mb-8">
                <h1 className="text-3xl font-bold text-white mb-2">🏦 AI Bank Comment </h1>
                <p className="text-gray-400">ระบบเปรียบเทียบรายการเดินบัญชีกับฐานอมูลอัตโนมัติ</p>
            </div>
            <div className="w-full max-w-4xl mx-auto">
                <StatementReconciler />
            </div>

            {/* ส่วน Footer หรือคำแนะนำเพิ่มเติม */}
            <div className="mt-12 text-center">
                <p className="text-sm text-gray-500">
                    * ระบบจะดึงข้อมูลจากตาราง invoices เพื่อจับคู่ยอดเงิน
                </p>
                <p className="text-sm text-gray-500">
                    * ไฟล์ PDF ที่ได้จะมีเครื่องหมาย Checkmark กำกับรายการที่ตรงกัน
                </p>
            </div>
        </div>
        
    );
}