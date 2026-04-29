'use client';
import { useState, useEffect } from 'react';
import { SearchableAccountSelect } from '../../components/SearchableAccountSelect';
import { useAppTheme } from '../context/ThemeContext'; 

export default function ManualEntryPage() {
    const [formData, setFormData] = useState({
        pv_no: '',
        ac_no: '',
        pay_date: '',
        actual_pay_date: '',
        receiver: '',
        amount: '',
        details: '',
        check_passed_date: '',
        print_no: '',
        is_processed: 'false'
    });
    const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
    const { T, isDarkMode } = useAppTheme();
    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitStatus('submitting');
        try {
            const res = await fetch('http://127.0.0.1:8000/api/invoices', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData,
                    amount: parseFloat(formData.amount) || 0,
                    is_processed: formData.is_processed === 'true'
                })
            });

            if (res.ok) {
                setSubmitStatus('success');
                setFormData({ pv_no: '', ac_no: '', pay_date: '', actual_pay_date: '', receiver: '', amount: '', details: '', check_passed_date: '', print_no: '', is_processed: 'false' });
                setTimeout(() => setSubmitStatus('idle'), 3000);
            } else throw new Error('บันทึกไม่สำเร็จ');
        } catch (error) {
            setSubmitStatus('error');
        }
    };
    // 💡 1. เพิ่ม State เก็บรายชื่อบัญชี
    const [banks, setBanks] = useState<any[]>([]);

    // 💡 2. ดึงข้อมูลตอนเปิดหน้าเว็บ
    useEffect(() => {
        const fetchBanks = async () => {
            try {
                const res = await fetch('http://127.0.0.1:8000/api/banks');
                const data = await res.json();
                setBanks(data);

                // ตั้งค่าเริ่มต้นให้ฟอร์ม (ถ้ามีบัญชีให้เลือก)
                if (data.length > 0 && !formData.ac_no) {
                    setFormData(prev => ({ ...prev, ac_no: data[0].account_no }));
                }
            } catch (err) {
                console.error(err);
            }
        };
        fetchBanks();
    }, []);
    
    
    // 💡 โคลนสไตล์มาจากหน้า Verify Statement 100%
    // 💡 1. inputStyle: ลบสี border และ text ของเดิมออก (เพราะเราใช้ style={{...}} คุมแทนแล้ว)
    // ส่วน focus:border และ focus:ring สีม่วง เก็บไว้ได้เลยครับ สวยดีและเข้ากับทุกโหมด!
    const inputStyle = "w-full border rounded-[12px] px-4 py-3 placeholder-gray-500 focus:outline-none focus:border-[#8b5cf6] focus:ring-1 focus:ring-[#8b5cf6] transition-colors";
    
    // 💡 2. labelStyle: ลบ text-[#64748b] ออก
    const labelStyle = "block text-[12px] font-bold mb-1.5 uppercase tracking-wide";

    return (
        // 💡 1. พื้นหลังหน้าเว็บหลัก ใช้ T.bg
        <div 
            className="w-full flex flex-col min-h-[80vh] p-10 transition-colors duration-300"
            style={{ backgroundColor: T.bg }}
        >
            {/* Header จัดชิดซ้ายให้เหมือนหน้าหลัก */}
            <div className="w-full mb-8">
                <h1 className="text-3xl font-bold mb-2 tracking-wide" style={{ color: T.text }}>
                    ✍️ Manual Data Entry
                </h1>
                <p style={{ color: T.muted }}>
                    เพิ่มข้อมูลรายการ
                </p>
            </div>

            {/* ส่วนกล่องฟอร์ม */}
            <div className="w-full max-w-4xl mx-auto flex-grow flex flex-col justify-start">

                {/* 💡 2. พื้นหลังการ์ดฟอร์มและเส้นขอบ ใช้ T.surface และ T.border */}
                <div 
                    className="border rounded-[24px] p-8 md:p-10 w-full shadow-[0_24px_60px_rgba(0,0,0,0.15)] relative overflow-hidden transition-colors duration-300"
                    style={{ backgroundColor: T.surface, borderColor: T.border }}
                >
                    {/* Background Glow (คงสีม่วงไว้เป็น Accent ได้สวยดีครับ) */}
                    <div className="absolute -top-24 -right-24 w-[300px] h-[300px] bg-[radial-gradient(circle,_rgba(139,92,246,0.15)_0%,_transparent_70%)] pointer-events-none" />

                    {/* หัวการ์ดที่มีไอคอนสีม่วง */}
                    <div className="flex items-center gap-4 mb-8">
                        {/* ไอคอนผมปล่อยสีม่วงไว้นะครับ เพราะมันเข้ากับธีม Accent */}
                        <div className="w-11 h-11 rounded-[12px] shrink-0 bg-gradient-to-br from-[#8b5cf6] to-[#a855f7] shadow-[0_0_20px_rgba(139,92,246,0.4)] flex items-center justify-center">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                        </div>
                        <div>
                            <h2 className="font-bold text-[18px] leading-tight" style={{ color: T.text }}>Database Entry Form</h2>
                            <p className="text-[12px] mt-0.5" style={{ color: T.muted }}>กรอกข้อมูลให้ครบถ้วนเพื่อบันทึกลง PostgreSQL</p>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                            {/* 🚨 สำคัญ: 
                              ในโค้ดของพี่ชายมีการเรียกใช้ className={labelStyle} และ className={inputStyle} 
                              อย่าลืมไปแก้ตัวแปร 2 ตัวนั้นด้านบนฟังก์ชันให้รองรับธีมด้วยนะครับ! 
                              (ผมมีตัวอย่างโค้ดให้ดูด้านล่าง)
                            */}
                            <div>
                                <label className={labelStyle} style={{ color: T.muted }}>เลขที่ PV </label>
                                <input type="text" name="pv_no" value={formData.pv_no} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }} />
                            </div>

                            <div>
                                <label className={labelStyle} style={{ color: T.muted }}>เลขที่บัญชี (ac_no)</label>
                                <SearchableAccountSelect
                                    options={banks} 
                                    selectedValue={banks.find(b => b.account_no === formData.ac_no)?.id || null} 
                                    onChange={(id) => {
                                        const selectedBank = banks.find(b => b.id === id);
                                        if (selectedBank) {
                                            setFormData({ ...formData, ac_no: selectedBank.account_no });
                                        }
                                    }}
                                    // โยนสไตล์ให้ SearchableAccountSelect เพื่อให้สีตรงกัน
                                    className={inputStyle}
                                />
                            </div>

                            <div>
                                <label className={labelStyle} style={{ color: T.muted }}>วันที่จ่าย (pay_date)</label>
                                <input type="date" name="pay_date" value={formData.pay_date} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border,colorScheme: isDarkMode ? 'dark' : 'light' }} />
                            </div>

                            <div>
                                <label className={labelStyle} style={{ color: T.muted }}>วันที่จ่ายจริง (actual_pay_date)</label>
                                <input type="date" name="actual_pay_date" value={formData.actual_pay_date} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border,colorScheme: isDarkMode ? 'dark' : 'light'}} />
                            </div>

                            <div>
                                <label className={labelStyle} style={{ color: T.muted }}>ผู้รับเช็ค</label>
                                <input type="text" name="receiver" value={formData.receiver} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }} />
                            </div>

                            <div>
                                <label className={labelStyle} style={{ color: T.muted }}>จำนวนเงิน</label>
                                <div className="relative">
                                    <span className="absolute left-4 top-3 font-medium" style={{ color: T.muted }}>฿</span>
                                    <input type="number" name="amount" step="0.01" value={formData.amount} onChange={handleChange}
                                        className={`${inputStyle} pl-10`} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }} />
                                </div>
                            </div>

                            <div>
                                <label className={labelStyle} style={{ color: T.muted }}>เช็คผ่าน</label>
                                <select name="is_processed" value={formData.is_processed} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }}>
                                    <option value="false">⏳ ยังไม่ผ่าน</option>
                                    <option value="true">✅ ผ่านแล้ว</option>
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={labelStyle} style={{ color: T.muted }}>วันที่เช็คผ่าน <span className="lowercase font-normal opacity-70">(opt)</span></label>
                                    <input type="date" name="check_passed_date" value={formData.check_passed_date} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border ,colorScheme: isDarkMode ? 'dark' : 'light'}} />
                                </div>
                                <div>
                                    <label className={labelStyle} style={{ color: T.muted }}>เลขที่พิมพ์ <span className="lowercase font-normal opacity-70">(opt)</span></label>
                                    <input type="text" name="print_no" value={formData.print_no} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }} />
                                </div>
                            </div>

                            <div className="md:col-span-2">
                                <label className={labelStyle} style={{ color: T.muted }}>รายละเอียด</label>
                                <textarea name="details" rows={2} value={formData.details} onChange={handleChange} placeholder="ระบุรายละเอียด..."
                                    className={`${inputStyle} resize-none`} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }}></textarea>
                            </div>
                        </div>

                        {/* 💡 3. เส้นคั่นปุ่ม Submit เปลี่ยนสีตาม T.border */}
                        <div className="mt-8 pt-6 border-t" style={{ borderColor: T.border }}>
                            <button type="submit" disabled={submitStatus === 'submitting'}
                                className={`w-full py-3.5 rounded-[12px] font-bold text-white transition-all duration-200 
                                    ${submitStatus === 'success' ? 'bg-[#10b981] shadow-[0_4px_14px_rgba(16,185,129,0.3)]' :
                                    submitStatus === 'error' ? 'bg-[#ef4444] shadow-[0_4px_14px_rgba(239,68,68,0.3)]' :
                                    'hover:brightness-110 shadow-lg'
                                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                                // 💡 ถ้าไม่ใช่ success/error ให้ใช้สี accent จากธีม
                                style={submitStatus === 'idle' || submitStatus === 'submitting' ? { backgroundColor: T.accent } : {}}
                            >
                                {submitStatus === 'submitting' ? 'กำลังบันทึกข้อมูล...' :
                                    submitStatus === 'success' ? '✅ บันทึกข้อมูลสำเร็จเรียบร้อย!' :
                                    submitStatus === 'error' ? '❌ เกิดข้อผิดพลาด กรุณาตรวจสอบข้อมูล' :
                                    'บันทึกข้อมูลเข้า Database'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}