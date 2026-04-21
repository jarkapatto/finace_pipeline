export interface Invoice {
  id: number;
  actual_pay_date: string;
  pay_date: string;
  ac_no: string;
  print_no: string;
  pv_no: string;
  details: string;
  receiver: string;
  amount: number;
  check_passed_date: string;
  is_processed: boolean;
  // เพิ่มบรรทัดนี้ลงไป (เลือกเอาว่าจะให้เป็น string ทั่วไป หรือระบุค่าที่ยอมรับได้)
  status: 'paid' | 'pending' | 'overdue' | string; 
}