import React, { useState, useRef, useEffect } from "react";
import { useAppTheme } from '../app/context/ThemeContext';

interface AccountOption {
  id: number;
  account_no: string;
  // 💡 รองรับทั้ง 2 แบบ เผื่อ API ส่งมาชื่อไหนก็รับได้หมด
  name?: string;
  account_name?: string; 
  group?: string;
  company_group?: string;
}

interface Props {
  options: AccountOption[];
  selectedValue: number | null;
  onChange: (id: number) => void;
  placeholder?: string;
  className?: string;
}

export function SearchableAccountSelect({ options, selectedValue, onChange, placeholder = "พิมพ์ค้นหาบัญชี...", className }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { T, isDarkMode } = useAppTheme();
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedAccount = options.find((opt) => opt.id === selectedValue);

  // 💡 ฟังก์ชันช่วยดึงชื่อที่ถูกต้อง (ถ้าไม่มี account_name ให้ไปหา name, ถ้าไม่มีอีกให้โชว์เลขบัญชีแทนไปเลย)
  // 💡 ใส่ ? กันเหนียวเผื่อ opt หาย และปิดท้ายด้วย || "" เพื่อการันตีว่ามันจะเป็น String เสมอ
  const getDisplayName = (opt: AccountOption) => opt?.account_name || opt?.name || opt?.account_no || "";
  const getDisplayGroup = (opt: AccountOption) => opt?.company_group || opt?.group || "ไม่ระบุกลุ่ม";

  const filteredOptions = options.filter(
    (opt) => {
      if (!opt) return false; // ถ้าไม่มีข้อมูล opt เลย ให้ข้ามไป
      return (
        getDisplayName(opt).toLowerCase().includes(searchTerm.toLowerCase()) ||
        (opt.account_no || "").includes(searchTerm) ||
        getDisplayGroup(opt).toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
  );

  return (
    <div className="relative w-full" ref={dropdownRef}>
      
      {/* 💡 1. กล่องแสดงผล: จัดการลบ bg/border ที่ถูกฝังตายตัวออก */}
      <div 
        className={`flex items-center w-full cursor-text focus-within:ring-1 focus-within:ring-[#3b82f6] focus-within:border-[#3b82f6] transition-all
          ${className ? className : "border rounded-lg px-2 py-1.5 text-xs"}
        `}
        // 💡 ใส่สีพื้นหลังและสีขอบด้วย T.bg / T.border (กรณีที่ไม่ได้ส่ง className เข้ามา)
        style={!className ? { backgroundColor: T.bg, borderColor: T.border } : {}}
        onClick={() => setIsOpen(true)}
      >
        {/* ไอคอนแว่นขยาย เปลี่ยนเป็น T.muted จะได้ไม่แยงตา */}
        <span className="mr-2 flex-shrink-0 flex items-center justify-center" style={{ color: T.muted }}>🔍</span>
        
        {/* 💡 2. ตัวช่องกรอก: ให้ตัวหนังสือดึงสีจาก T.text เสมอ */}
        <input
          type="text"
          className="w-full bg-transparent focus:outline-none p-0 m-0 border-none ring-0"
          style={{ color: T.text }} // 💡 สีตัวหนังสือตอนพิมพ์
          placeholder={selectedAccount ? `${getDisplayName(selectedAccount)} (${selectedAccount.account_no})` : placeholder}
          value={searchTerm}
          onChange={(e) => {   
            setSearchTerm(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
        />
        
        {/* ปุ่ม (X) เพื่อล้างค่า */}
        {searchTerm && (
          <button 
            type="button" 
            className="ml-2 flex-shrink-0 flex items-center justify-center hover:opacity-70 transition-opacity"
            style={{ color: T.muted }} // 💡 สีปุ่มกากบาท
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setSearchTerm("");
            }}
          >
            ✕
          </button>
        )}
      </div>

      {/* ── ลิสต์ Dropdown ── */}
      {isOpen && (
        <div 
          className="absolute top-full left-0 z-50 w-full min-w-[250px] mt-1 rounded-lg shadow-[0_4px_20px_rgba(0,0,0,0.15)] max-h-[250px] overflow-y-auto custom-scrollbar"
          // 💡 3. กล่อง Dropdown ใช้ T.surface และ T.border
          style={{ backgroundColor: T.surface, border: `1px solid ${T.border}` }}
        >
          {filteredOptions.length > 0 ? (
            <ul className="py-1">
              {filteredOptions.map((opt, index) => {
                // 💡 เช็คว่าบัญชีนี้กำลังถูกเลือกอยู่ไหม
                const isSelected = selectedValue === opt.id;
                
                return (
                  <li
                    key={`${opt.id || 'no-id'}-${opt.account_no || 'no-acc'}-${index}`}
                    // เอาสี hover แบบตายตัวออก ใช้ opacity ช่วยแทน
                    className="px-3 py-2 cursor-pointer transition-all text-sm border-b last:border-0 hover:opacity-80"
                    style={{
                      borderColor: T.border, // เส้นคั่นระหว่างรายการ
                      // 💡 ถ้าถูกเลือก ให้พื้นหลังเป็นสีฟ้าอ่อนๆ (ใช้ hex + ความโปร่งใส 20%)
                      backgroundColor: isSelected ? `${T.accent}33` : 'transparent',
                    }}
                    onClick={() => {
                      onChange(opt.id);
                      setSearchTerm("");
                      setIsOpen(false); 
                    }}
                  >
                    <div className="flex flex-col">
                      <span className="font-bold" style={{ color: isSelected ? T.accent : T.text }}>
                        {getDisplayName(opt)}
                      </span>
                      <span className="text-xs mt-0.5" style={{ color: T.muted }}>
                        {opt.account_no} • {getDisplayGroup(opt)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-3 text-sm text-center" style={{ color: T.muted }}>
              ไม่พบบัญชีที่ค้นหา
            </div>
          )}
        </div>
      )}
    </div>
  );
}