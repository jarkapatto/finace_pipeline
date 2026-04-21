import React, { useState, useRef, useEffect } from "react";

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
    // 💡 1. กล่องนอกสุด: เอา h-full และ flex ออก ปล่อยให้มันเป็นแค่จุดเกาะ (relative) ธรรมดา
    <div className="relative w-full" ref={dropdownRef}>
      
      {/* 💡 2. กล่องแสดงผล: จัดให้อยู่ตรงกลาง (items-center) และเอา className ที่โยนมาจากฟอร์มมาใช้ */}
      <div 
        className={`flex items-center w-full cursor-text focus-within:ring-1 focus-within:ring-[#3b82f6] focus-within:border-[#3b82f6] transition-all
          ${className ? className : "bg-[#070b14] border border-[rgba(99,179,237,0.3)] rounded-lg px-2 py-1.5 text-xs"}
        `}
        onClick={() => setIsOpen(true)}
      >
        <span className="text-[#ffffff] mr-2 flex-shrink-0 flex items-center justify-center">🔍</span>
        
        {/* 💡 3. ตัวช่องกรอก: สั่ง p-0 m-0 border-none เพื่อไม่ให้มันไปแอบดันกล่องให้เบี้ยว */}
        <input
          type="text"
          className="w-full bg-transparent text-[#ffffff] placeholder-[#ffffff] focus:outline-none p-0 m-0 border-none ring-0"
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
            type="button" // 💡 4. ใส่ type="button" กันเหนียว ไม่ให้มันเผลอกด Submit ฟอร์มตอนคลิกล้างค่า
            className="text-[#64748b] hover:text-[#ef4444] ml-2 flex-shrink-0 flex items-center justify-center"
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
        <div className="absolute top-full left-0 z-50 w-full min-w-[250px] mt-1 bg-[#0f172a] border border-[#3b82f6]/50 rounded-lg shadow-[0_4px_20px_rgba(0,0,0,0.5)] max-h-[250px] overflow-y-auto custom-scrollbar">
          {filteredOptions.length > 0 ? (
            <ul className="py-1">
              {filteredOptions.map((opt, index) => (
                <li
                  key={`${opt.id || 'no-id'}-${opt.account_no || 'no-acc'}-${index}`}
                  className={`px-3 py-2 cursor-pointer transition-colors text-sm border-b border-[rgba(99,179,237,0.05)] last:border-0
                    ${selectedValue === opt.id ? "bg-[#3b82f6]/20 text-white" : "text-[#94a3b8] hover:bg-[#1e293b] hover:text-[#93c5fd]"}`}
                  onClick={() => {
                    onChange(opt.id);
                    setSearchTerm("");
                    setIsOpen(false); 
                  }}
                >
                  <div className="flex flex-col">
                    <span className="font-bold text-white">
                      {getDisplayName(opt)}
                    </span>
                    <span className="text-xs text-[#64748b] mt-0.5">
                      {opt.account_no} • {getDisplayGroup(opt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-4 py-3 text-sm text-[#64748b] text-center">
              ไม่พบบัญชีที่ค้นหา
            </div>
          )}
        </div>
      )}
    </div>
  );
}
