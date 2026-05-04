'use client';
import { useState, useEffect } from 'react';
import { SearchableAccountSelect } from '../../components/SearchableAccountSelect';
import { useAppTheme } from '../context/ThemeContext'; 

interface InvoiceRow extends Record<string, any> {
    tempId: string;
}

export default function ManualEntryPage() {
    const { T, isDarkMode } = useAppTheme();
    const [banks, setBanks] = useState<any[]>([]);
    const [formData, setFormData] = useState({
        pv_no: '', ac_no: '', pay_date: '', actual_pay_date: '',
        receiver: '', amount: '', details: '', check_passed_date: '',
        print_no: '', is_processed: 'false'
    });
    const [queue, setQueue] = useState<InvoiceRow[]>([]);
    const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');

    useEffect(() => {
        const fetchBanks = async () => {
            try {
                const res = await fetch('http://127.0.0.1:8000/api/banks');
                const data = await res.json();
                setBanks(data);
                if (data.length > 0 && !formData.ac_no) {
                    setFormData(prev => ({ ...prev, ac_no: data[0].account_no }));
                }
            } catch (err) { console.error(err); }
        };
        fetchBanks();
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const addToQueue = () => {
        if (!formData.pv_no || !formData.amount) {
            alert("กรุณากรอกเลข PV และจำนวนเงิน");
            return;
        }
        const newRow: InvoiceRow = { 
            ...formData, tempId: crypto.randomUUID(),
            amount: parseFloat(formData.amount) || 0 
        };
        setQueue([...queue, newRow]);
        setFormData(prev => ({ ...prev, pv_no: '', amount: '' }));
    };

    const handleBulkSubmit = async () => {
        if (queue.length === 0) return;
        setSubmitStatus('submitting');
        try {
            await Promise.all(queue.map(row => 
                fetch('http://127.0.0.1:8000/api/invoices', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...row, is_processed: row.is_processed === 'true' })
                })
            ));
            setSubmitStatus('success');
            setQueue([]);
            setTimeout(() => setSubmitStatus('idle'), 3000);
        } catch (error) {
            setSubmitStatus('error');
            setTimeout(() => setSubmitStatus('idle'), 3000);
        }
    };

    const inputStyle = "w-full border rounded-[10px] px-3 py-2 text-sm placeholder-gray-500 focus:outline-none focus:border-[#8b5cf6] focus:ring-1 focus:ring-[#8b5cf6] transition-all";
    const labelStyle = "block text-[11px] font-bold mb-1 uppercase tracking-wider opacity-80";

    return (
        <div className="w-full min-h-screen p-4 md:p-8 transition-colors duration-300" style={{ backgroundColor: T.bg }}>
            <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row gap-6 items-stretch">
                
                {/* ─── ฝั่งซ้าย: ฟอร์มกรอกข้อมูล (Equal Height Column) ─── */}
                <div className="lg:w-5/12 flex flex-col">
                    <div className="flex-grow border rounded-[24px] p-6 shadow-xl flex flex-col" style={{ backgroundColor: T.surface, borderColor: T.border }}>
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#8b5cf6] to-[#d946ef] flex items-center justify-center text-white shadow-lg">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </div>
                            <div>
                                <h2 className="font-bold text-lg leading-tight" style={{ color: T.text }}>Entry Draft</h2>
                                <p className="text-[11px]" style={{ color: T.muted }}>กรอกข้อมูลเพื่อเตรียมความพร้อม</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2">
                                <label className={labelStyle} style={{ color: T.text }}>เลขที่ PV</label>
                                <input type="text" name="pv_no" value={formData.pv_no} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }} />
                            </div>
                            <div className="col-span-2">
                                <label className={labelStyle} style={{ color: T.text }}>เลขที่บัญชี</label>
                                <SearchableAccountSelect options={banks} selectedValue={banks.find(b => b.account_no === formData.ac_no)?.id || null} onChange={(id) => { const b = banks.find(x => x.id === id); if (b) setFormData({ ...formData, ac_no: b.account_no }); }} className={inputStyle} />
                            </div>
                            <div>
                                <label className={labelStyle} style={{ color: T.text }}>วันที่จ่าย</label>
                                <input type="date" name="pay_date" value={formData.pay_date} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border, colorScheme: isDarkMode ? 'dark' : 'light' }} />
                            </div>
                            <div>
                                <label className={labelStyle} style={{ color: T.text }}>วันที่จ่ายจริง</label>
                                <input type="date" name="actual_pay_date" value={formData.actual_pay_date} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border, colorScheme: isDarkMode ? 'dark' : 'light'}} />
                            </div>
                            <div className="col-span-2">
                                <label className={labelStyle} style={{ color: T.text }}>ผู้รับเช็ค</label>
                                <input type="text" name="receiver" value={formData.receiver} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }} />
                            </div>
                            <div>
                                <label className={labelStyle} style={{ color: T.text }}>จำนวนเงิน</label>
                                <input type="number" name="amount" value={formData.amount} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }} />
                            </div>
                            <div>
                                <label className={labelStyle} style={{ color: T.text }}>สถานะ</label>
                                <select name="is_processed" value={formData.is_processed} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }}>
                                    <option value="false">⏳ ยังไม่ผ่าน</option>
                                    <option value="true">✅ ผ่านแล้ว</option>
                                </select>
                            </div>
                            <div>
                                <label className={labelStyle} style={{ color: T.text }}>วันที่เช็คผ่าน</label>
                                <input type="date" name="check_passed_date" value={formData.check_passed_date} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border, colorScheme: isDarkMode ? 'dark' : 'light'}} />
                            </div>
                            <div>
                                <label className={labelStyle} style={{ color: T.text }}>เลขที่พิมพ์</label>
                                <input type="text" name="print_no" value={formData.print_no} onChange={handleChange} className={inputStyle} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }} />
                            </div>
                            <div className="col-span-2">
                                <label className={labelStyle} style={{ color: T.text }}>รายละเอียด</label>
                                <textarea name="details" rows={1} value={formData.details} onChange={handleChange} className={`${inputStyle} resize-none`} style={{ backgroundColor: T.bg, color: T.text, borderColor: T.border }}></textarea>
                            </div>
                        </div>

                        <button onClick={addToQueue} className="w-full py-3.5 mt-6 bg-gradient-to-r from-[#8b5cf6] to-[#7c3aed] text-white rounded-xl font-bold shadow-[0_10px_20px_rgba(139,92,246,0.3)] hover:shadow-[0_15px_25px_rgba(139,92,246,0.4)] hover:-translate-y-0.5 transition-all active:scale-95 flex items-center justify-center gap-2">
                           <span>➕ เพิ่มลงคิวรายการ</span>
                        </button>
                    </div>
                </div>

                {/* ─── ฝั่งขวา: รายการในคิว (Equal Height + Compact Cards) ─── */}
                <div className="lg:w-7/12 flex flex-col">
                    <div className="flex-grow border rounded-[24px] p-6 shadow-inner flex flex-col bg-gray-50/50 dark:bg-black/10" style={{ borderColor: T.border }}>
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="font-bold text-lg" style={{ color: T.text }}>Queue Preview <span className="ml-2 px-2 py-0.5 bg-[#8b5cf6] text-white text-xs rounded-full">{queue.length}</span></h2>
                            {queue.length > 0 && <button onClick={() => setQueue([])} className="text-xs font-semibold text-red-500 hover:text-red-600 transition-colors">ล้างคิวทั้งหมด</button>}
                        </div>

                        <div className="flex-grow overflow-y-auto max-h-[580px] pr-2 custom-scrollbar space-y-3">
                            {queue.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center border-2 border-dashed rounded-3xl opacity-40" style={{ borderColor: T.border }}>
                                    <p className="text-sm font-medium" style={{ color: T.muted }}>ไม่พบรายการรอประมวลผล</p>
                                </div>
                            ) : (
                                queue.map((row) => (
                                    <div key={row.tempId} className="group relative border rounded-xl p-3.5 bg-white dark:bg-[#1a1a1a] shadow-sm hover:shadow-md transition-all border-l-4" style={{ backgroundColor: T.surface, borderColor: T.border }}>
                                        <div className="flex justify-between items-start">
                                            <div className="flex flex-col">
                                                <span className="text-[10px] font-bold" style={{ color: T.text }}>{row.pv_no}</span>
                                                <span className="text-[13px] font-bold" style={{ color: T.text }}>{row.receiver || 'ไม่ระบุผู้รับ'}</span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-[14px] font-black" style={{ color: T.text }}>฿{row.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                <div className="text-[10px] opacity-60" style={{ color: T.muted }}>วันที่จ่าย:{ row.pay_date || 'ไม่ระบุวันที่'}</div>
                                                <div className="text-[10px] opacity-60" style={{ color: T.muted }}>วันที่จ่ายจริง:{ row.actual_pay_date || 'ไม่ระบุวันที่'}</div>
                                            </div>
                                        </div>
                                        <div className="mt-2 flex gap-4 text-[10px]" style={{ color: T.muted }}>
                                            <span> {row.ac_no}</span>
                                            {row.is_processed === 'true' && <span className="text-green-500 font-bold">● ผ่านแล้ว</span>}
                                            {row.details && <span> รายละเอียด: {row.details}</span>}
                                        </div>
                                        <button onClick={() => setQueue(queue.filter(q => q.tempId !== row.tempId))} className="absolute -right-2 -top-2 bg-red-500 text-white w-6 h-6 rounded-full flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-all hover:scale-110">✕</button>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="mt-6">
                            <button onClick={handleBulkSubmit} disabled={queue.length === 0 || submitStatus === 'submitting'}
                                className={`w-full py-4 rounded-2xl font-black text-lg transition-all shadow-xl flex items-center justify-center gap-3
                                    ${submitStatus === 'success' ? 'bg-green-500 text-white' : 
                                      submitStatus === 'error' ? 'bg-red-500 text-white' : 
                                      'bg-gray-900 dark:bg-white dark:text-gray-900 hover:scale-[1.01] active:scale-95'}
                                    disabled:opacity-30 disabled:grayscale disabled:cursor-not-allowed`}
                            >
                                {submitStatus === 'submitting' ? '🚀 PROCESSING...' : 
                                 submitStatus === 'success' ? '✅ COMPLETED' : 
                                 submitStatus === 'error' ? '❌ FAILED' : `เพิ่มข้อมูล ${queue.length} แถว`}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}