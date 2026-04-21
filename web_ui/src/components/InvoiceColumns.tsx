import { GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { Chip, Typography } from '@mui/material';


const parseDateString = (val: any) => {
  if (!val || val === '-') return null;
  const dateObj = new Date(val);
  return isNaN(dateObj.getTime()) ? null : dateObj;
};

// 💡 2. ตัวโชว์หน้าจอ: Date Object -> String (DD/MM/YY พ.ศ.) ให้คนอ่านง่าย
const formatDateToThaiString = (params: any) => {
  const val = params.value;
  if (!val || !(val instanceof Date) || isNaN(val.getTime())) return '';
  
  const d = val.getDate().toString().padStart(2, '0');
  const m = (val.getMonth() + 1).toString().padStart(2, '0');
  const y = (val.getFullYear() + 543).toString().slice(-2); // เอา พ.ศ. 2 หลัก
  return `${d}/${m}/${y}`;
};

// 💡 แก้ฟังก์ชันนี้ในไฟล์ columns ของโบรครับ
const setDateToIsoString = (value: any, row: any, field: string) => {
  if (value instanceof Date && !isNaN(value.getTime())) {
    // ❌ อย่าใช้ value.toISOString() เพราะมันจะลบเวลาออก 7 ชม. จนวันที่ถอยหลัง
    
    // ✅ ใช้ท่านี้แทน: ดึง ปี-เดือน-วัน ของเครื่องเราตรงๆ ไม่สน UTC
    const year = value.getFullYear();
    const month = (value.getMonth() + 1).toString().padStart(2, '0');
    const day = value.getDate().toString().padStart(2, '0');
    
    const localIsoDate = `${year}-${month}-${day}`; // จะได้ "2026-04-20" เป๊ะๆ
    
    return { ...row, [field]: localIsoDate };
  }
  return { ...row, [field]: value };
};
export const getInvoiceColumns = (bankOptions: any[] = []): GridColDef[] => [
  { 
    field: 'actual_pay_date', 
    headerName: 'วันที่จ่าย', 
    width: 110, 
    editable: true,
    type: 'date',
    valueGetter: (value) => parseDateString(value),
    valueFormatter: (value, row) => formatDateToThaiString({ value }), 
    valueSetter: (value, row) => setDateToIsoString(value, row, 'actual_pay_date')
  },
  { 
    field: 'pay_date', 
    headerName: 'วันที่สั่งจ่าย', 
    width: 110, 
    editable: true,
    type: 'date',
    valueGetter: (value) => parseDateString(value), 
    valueFormatter: (value, row) => formatDateToThaiString({ value }),
    valueSetter: (value, row) => setDateToIsoString(value, row, 'pay_date')
  },
  { 
    field: 'ac_no', 
    headerName: 'บัญชี', 
    width: 200, 
    editable: true,
    type: 'singleSelect',
    valueOptions: bankOptions // 👈 ใช้ข้อมูลจาก Database
  },
  { field: 'print_no', headerName: 'เลขที่พิมพ์', width: 150, editable: true },
  { field: 'pv_no', headerName: 'pv_no', width: 130, editable: true },
  { field: 'details', headerName: 'รายละเอียด ', width: 200, editable: true },
  { field: 'receiver', headerName: 'ผู้รับเงิน ', width: 180, editable: true },
  { 
    field: 'amount', 
    headerName: 'จำนวนเงิน ', 
    width: 140, 
    type: 'number', 
    editable: true,
    valueFormatter: (value) => {
      if (value == null) return '0 ฿';
      return `${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2 })} ฿`;
    }
  },
  { 
    field: 'check_passed_date', 
    headerName: 'วันที่เช็คผ่าน', 
    width: 100, 
    editable: true,
    type: 'date',
    valueGetter: (value) => parseDateString(value),
    valueFormatter: (value, row) => formatDateToThaiString({ value }),
    valueSetter: (value, row) => setDateToIsoString(value, row, 'check_passed_date')
  }, 
  { 
    field: 'is_processed', 
    headerName: 'ผ่าน ✅', 
    type: 'boolean', 
    width: 120,
    editable: true,
    renderCell: (params: GridRenderCellParams) => (
      params.value ? 
      <Chip label="ผ่านแล้ว" color="success" size="small" variant="outlined" /> : 
      <Chip label="รอดำเนินการ" color="warning" size="small" variant="outlined" />
    )
  },
];