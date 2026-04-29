import { GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { Box, Chip, IconButton, Typography } from '@mui/material';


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
export const getInvoiceColumns = (
  bankOptions: any[] = [], 
  handleDeleteClick: (id: number) => void,
  handleToggleStatus: (id: number, currentStatus: boolean) => void
): GridColDef[] => [
  { 
    field: 'actual_pay_date', 
    headerName: 'วันที่จ่าย', 
    width: 120, 
    editable: true,
    type: 'date',
    valueGetter: (value) => parseDateString(value),
    valueFormatter: (value, row) => formatDateToThaiString({ value }), 
    valueSetter: (value, row) => setDateToIsoString(value, row, 'actual_pay_date')
  },
  { 
    field: 'pay_date', 
    headerName: 'วันที่สั่งจ่าย', 
    width: 120, 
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
  { field: 'print_no', headerName: 'เลขที่พิมพ์', width: 100, editable: true },
  { field: 'pv_no', headerName: 'pv_no', width: 100, editable: true },
  { field: 'details', headerName: 'รายละเอียด ', width: 200, editable: true },
  { field: 'receiver', headerName: 'ผู้รับเงิน ', width: 170, editable: true },
  { 
    field: 'amount', 
    headerName: 'จำนวนเงิน ', 
    width: 120, 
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
    width: 120, 
    editable: true,
    type: 'date',
    valueGetter: (value) => parseDateString(value),
    valueFormatter: (value, row) => formatDateToThaiString({ value }),
    valueSetter: (value, row) => setDateToIsoString(value, row, 'check_passed_date')
  }, 
  {
    field: 'is_processed',
    headerName: 'ผ่าน ✅',
    width: 120,
    // ไม่ต้องใส่ editable: true ก็ได้ครับ เพราะเราจะใช้ปุ่ม Chip กดสลับค่าตรงๆ เลย ไวกว่า
    renderCell: (params: any) => {
      const isPaid = params.row.is_processed;
      return (
        <Chip 
          label={isPaid ? "ผ่านแล้ว" : "รอดำเนินการ"} 
          color={isPaid ? "success" : "warning"} 
          size="small" 
          variant="outlined" 
          // 💡 เสียบฟังก์ชันคลิกอันเดิมกลับเข้าไป!
          onClick={() => handleToggleStatus(params.row.id, isPaid)} 
          sx={{ 
            fontWeight: 600,
            cursor: 'pointer', // ให้เมาส์เปลี่ยนเป็นรูปนิ้วตอนชี้
            transition: 'all 0.2s',
            '&:hover': {
              backgroundColor: isPaid ? 'rgba(46, 125, 50, 0.1)' : 'rgba(237, 108, 2, 0.1)',
            }
          }}
        />
      );
    }
  },
  {
    field: 'actions',
    headerName: 'จัดการ',
    width: 80,
    sortable: false,
    renderCell: (params: any) => (
      <IconButton 
        onClick={() => handleDeleteClick(params.row.id)}
        sx={{ 
          color: '#ef4444', // สีแดง
          '&:hover': { background: 'rgba(239, 68, 68, 0.1)' }
        }}
      >
        🗑️
      </IconButton>
    )
  }
];