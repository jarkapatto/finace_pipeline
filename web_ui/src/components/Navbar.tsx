// frontend/src/components/Navbar.tsx
'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppTheme } from '../app/context/ThemeContext';

export default function Navbar() {
    const pathname = usePathname();
    const { T, isDarkMode } = useAppTheme();

    // 💡 1. สร้างฟังก์ชันคืนค่า Style สำหรับปุ่มเมนู
    const getLinkStyle = (path: string) => {
        const isActive = pathname === path;
        return {
            // ถ้าเลือกอยู่ ให้มีกรอบสีจางๆ (สว่างใช้สีดำจาง, มืดใช้สีขาวจาง)
            backgroundColor: isActive ? (isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)') : 'transparent',
            // สีตัวหนังสือ: ถ้าเลือกใช้สีหลัก (T.text) ถ้าไม่เลือกใช้สีรอง (T.muted)
            color: isActive ? T.text : T.muted,
            fontWeight: isActive ? 700 : 500
        };
    };

    return (
        // Wrapper ตัวนี้สำคัญมาก: ห้ามมี bg-color เด็ดขาด มันต้องเป็นแค่กล่องล่องหนสำหรับจัดตำแหน่ง
        <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-50 w-fit max-w-3xl px-4 pointer-events-none">

            {/* 💡 2. ตัวแคปซูล: เอา bg-[#...] และ border-white/10 ออก แล้วใช้ style คุมแทน */}
            <nav 
                className="pointer-events-auto backdrop-blur-md flex items-center justify-center px-4 py-3 rounded-2xl shadow-2xl border transition-all duration-300"
                style={{ 
                    // ใช้สีพื้นหลังแบบโปร่งใส 85% เพื่อให้ทะลุเห็นฉากหลังเบลอๆ
                    backgroundColor: isDarkMode ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.85)',
                    borderColor: T.border 
                }}
            >
                <div className="hidden md:flex items-center gap-2 text-sm">
                    {/* 💡 3. เอา getLinkStyle มาใส่ในแต่ละ Link */}
                    {/* ใช้ hover:opacity-80 แทนการเปลี่ยนสีตอนเอาเมาส์ชี้ เพื่อให้โค้ดสั้นและเนียน */}
                    <Link 
                        href="/" 
                        className="px-4 py-2 rounded-lg transition-all hover:opacity-80"
                        style={getLinkStyle('/')}
                    >
                        Dashboard หลัก
                    </Link>
                    <Link 
                        href="/manual-entry" 
                        className="px-4 py-2 rounded-lg transition-all hover:opacity-80"
                        style={getLinkStyle('/manual-entry')}
                    >
                        เพิ่มข้อมูลมือ
                    </Link>
                    <Link 
                        href="/cash-flow" 
                        className="px-4 py-2 rounded-lg transition-all hover:opacity-80"
                        style={getLinkStyle('/cash-flow')}
                    >
                        Cash Flow
                    </Link>

                </div>
            </nav>
        </div>
    );
}