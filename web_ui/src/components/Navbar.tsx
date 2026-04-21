// frontend/src/components/Navbar.tsx
'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Navbar() {
    const pathname = usePathname();
    const isActive = (path: string) => pathname === path ? "text-white bg-white/10" : "text-gray-400 hover:text-white";

    return (
        // Wrapper ตัวนี้สำคัญมาก: ห้ามมี bg-color เด็ดขาด มันต้องเป็นแค่กล่องล่องหนสำหรับจัดตำแหน่ง
        <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-50 w-fit max-w-3xl px-4 pointer-events-none">

            {/* ตัวแคปซูล: pointer-events-auto เพื่อให้กดปุ่มได้ */}
            <nav className="pointer-events-auto bg-[#151d30]/90 backdrop-blur-md flex items-center justify-center px-4 py-3 rounded-2xl shadow-2xl border border-white/10">

                <div className="hidden md:flex items-center gap-2 text-sm font-medium">
                    <Link href="/" className={`px-4 py-2 rounded-lg transition-all ${isActive('/')}`}>
                        Dashboard หลัก
                    </Link>
                    <Link href="/verify-statement" className={`px-4 py-2 rounded-lg transition-all ${isActive('/verify-statement')}`}>
                        Verify Statement
                    </Link>
                    <Link href="/manual-entry" className={`px-4 py-2 rounded-lg transition-all ${isActive('/manual-entry')}`}>
                        เพิ่มข้อมูลมือ
                    </Link>
                    <Link href="/cash-flow" className={`px-4 py-2 rounded-lg transition-all ${isActive('/cash-flow')}`}>
                        cash flow
                    </Link>
                </div>


            </nav>
        </div>
    );
}