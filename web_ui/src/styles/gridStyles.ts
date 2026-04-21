// ../styles/gridStyles.ts
export const dataGridStyle = {
  border: 'none',
  backgroundColor: '#0f172a', 
  color: '#f8fafc',

  // 1. จัดการหัวตาราง (บังคับพื้นหลังเข้ม)
  '& .MuiDataGrid-columnHeaders': {
    backgroundColor: '#1e293b !important', // พื้นหลังแถบหัวตาราง
    color: '#ffffff',
    borderBottom: '1px solid #334155',
  },
  '& .MuiDataGrid-columnHeader': {
    backgroundColor: '#1e293b !important', // พื้นหลังแต่ละเซลล์ในหัวตาราง
  },
  '& .MuiDataGrid-filler': {
    backgroundColor: '#1e293b !important', // พื้นหลังส่วนที่ว่างท้ายหัวตาราง (ป้องกันช่องขาวขวาสุด)
  },

  // 2. จัดการแถวตอนแก้ไข (ป้องกัน "แถวขาว" ตอนกด Double Click)
  '& .MuiDataGrid-row.Mui-editing': {
    backgroundColor: '#1e293b !important', // เปลี่ยนจากสีขาวเป็นสีเข้ม
    '& .MuiDataGrid-cell': {
      backgroundColor: '#1e293b !important',
    }
  },

  // 3. จัดการช่อง Input ตอนพิมพ์ (Cell ที่กำลังพิมพ์)
  '& .MuiDataGrid-editInputCell': {
    backgroundColor: '#334155 !important', // สีพื้นหลังช่องที่กำลังพิมพ์
    padding: '0 10px',
    '& .MuiInputBase-root': {
      color: '#ffffff', // สีตัวหนังสือตอนพิมพ์
    },
    '& input': {
      color: '#ffffff !important', // บังคับตัวหนังสือใน input เป็นสีขาว
      textAlign: 'left',
    }
  },

  // 4. เส้นคั่นและส่วนอื่นๆ
  '& .MuiDataGrid-cell': {
    borderBottom: '1px solid #1e293b',
    color: '#cbd5e1',
  },
  '& .MuiDataGrid-cell:focus': {
    outline: 'none', // เอากรอบสีน้ำเงินออก
  },
  
  // 5. จัดการ Footer (ข้างล่างตาราง)
  '& .MuiDataGrid-footerContainer': {
    backgroundColor: '#0f172a',
    color: '#ffffff',
    borderTop: '1px solid #1e293b',
  },
  '& .MuiTablePagination-root': {
    color: '#ffffff',
  },
  '& .MuiDataGrid-cell--editing': {
    backgroundColor: '#151d30 !important', // สีพื้นหลังเซลล์ตอนแก้
    boxShadow: '0 0 0 1px #8b5cf6 inset !important', // กรอบสีม่วงตอนกด
  },
  '& .MuiDataGrid-cell--editing .MuiInputBase-root': {
    backgroundColor: '#151d30 !important',
    color: '#e2e8f0 !important',
  },

  '& .MuiSelect-select': {
    backgroundColor: '#151d30 !important',
    color: '#e2e8f0 !important',
  },
  // เปลี่ยนสีไอคอน (ลูกศร Dropdown / ปฏิทิน) ให้เป็นสีม่วงเข้าธีม
  '& .MuiDataGrid-cell--editing .MuiSvgIcon-root': {
    color: '#8b5cf6 !important', 
  },
  // เจาะเข้าถึงตัวช่องกรอกด้านใน (ครอบคลุมทั้ง Input ธรรมดา และ Dropdown ทุกชนิด)
  '& .MuiDataGrid-cell--editing .MuiInputBase-input, & .MuiDataGrid-cell--editing .MuiSelect-select, & .MuiDataGrid-cell--editing .MuiNativeSelect-select': {
    backgroundColor: '#151d30 !important',
    color: '#e2e8f0 !important',
    padding: '0 10px !important',
    colorScheme: 'dark !important', // บังคับปฏิทินเป็นสีดำ
  },
  '& .MuiDataGrid-cell--editing .MuiInputBase-input': {
    backgroundColor: '#151d30 !important',
    color: '#e2e8f0 !important',
    WebkitTextFillColor: '#e2e8f0 !important', // 🚨 บังคับสีตัวอักษรให้เป็นสีขาว (แก้ตัวหนังสือดำ)
    padding: '0 10px !important',
    colorScheme: 'dark !important', 
  },
  
  // 💡 4. ทะลวงเข้าช่อง Dropdown (Select)
  '& .MuiDataGrid-cell--editing .MuiSelect-select, & .MuiDataGrid-cell--editing .MuiNativeSelect-select': {
    backgroundColor: '#151d30 !important',
    color: '#e2e8f0 !important',
    WebkitTextFillColor: '#e2e8f0 !important', // 🚨 บังคับสีตัวอักษร Dropdown
  },
};
