// src/styles/gridStyles.ts

export const getDataGridStyle = (T: any, isDarkMode: boolean) => ({
  border: 'none',
  backgroundColor: T.bg, 
  color: T.text,

  // 1. พื้นฐานตาราง
  '& .MuiDataGrid-main': {
    backgroundColor: T.bg,
  },

  // 🎯 ล้างบางสีพื้นหลังของทุกลูกสมุนในช่อง Edit
  '& .MuiInputBase-root, & .MuiInputBase-input, & .MuiDataGrid-editInputCell': {
    backgroundColor: 'transparent !important', // ปล่อยให้สี T.surface ด้านบนโชว์ออกมา
    color: `${T.text} !important`,
    WebkitTextFillColor: `${T.text} !important`,
    outline: 'none !important',
  },

  // 🎯 เจาะจงช่องวันที่และตัวเลือก (มักจะมีสีขาว/ดำแฝงมา)
  '& .MuiDataGrid-cell--editing input, & .MuiDataGrid-cell--editing select': {
    backgroundColor: `${T.surface} !important`,
    color: `${T.text} !important`,
    WebkitTextFillColor: `${T.text} !important`,
    colorScheme: isDarkMode ? 'dark !important' : 'light !important',
  },

  // 🎯 ป้องกัน Browser Autofill (ตัวการที่ทำให้ช่องเป็นสีขาว/เหลือง)
  '& input:-webkit-autofill': {
    WebkitBoxShadow: `0 0 0 1000px ${T.surface} inset !important`,
    WebkitTextFillColor: `${T.text} !important`,
    transition: 'background-color 5000s ease-in-out 0s',
  },

  // 3. หัวตาราง
  '& .MuiDataGrid-columnHeaders': {
    backgroundColor: `${T.surface} !important`,
    color: T.text,
    borderBottom: `1px solid ${T.border}`,
  },

  // 4. เส้นคั่นและ Footer
  '& .MuiDataGrid-cell': {
    borderBottom: `1px solid ${T.border}`,
  },
  '& .MuiDataGrid-footerContainer': {
    backgroundColor: T.bg,
    borderTop: `1px solid ${T.border}`,
    color: T.text,
  },
  '& .MuiTablePagination-root': {
    color: T.text,
  },
  
  "& .MuiDataGrid-columnHeader": {
    backgroundColor: `${T.surface} !important`,
  },
  "& .MuiDataGrid-filler": {
    backgroundColor: `${T.surface} !important`,
  },

  // 2. จัดการแถวตอนแก้ไข
  "& .MuiDataGrid-row.Mui-editing": {
    backgroundColor: `${T.surface} !important`,
    "& .MuiDataGrid-cell": {
      backgroundColor: `${T.surface} !important`,
    },
  },

  "& .MuiDataGrid-cell--editing .MuiInputBase-root": {
    backgroundColor: `${T.surface} !important`,
    color: `${T.text} !important`,
  },
  "& .MuiSelect-select": {
    backgroundColor: `${T.surface} !important`,
    color: `${T.text} !important`,
  },
  "& .MuiDataGrid-cell--editing .MuiSvgIcon-root": {
    color: `${T.accent} !important`,
  },
  "& .MuiDataGrid-cell--editing .MuiInputBase-input": {
    backgroundColor: `${T.surface} !important`,
    color: `${T.text} !important`,
    WebkitTextFillColor: `${T.text} !important`,
    padding: "0 10px !important",
  },
  "& .MuiDataGrid-cell--editing .MuiSelect-select, & .MuiDataGrid-cell--editing .MuiNativeSelect-select":
    {
      backgroundColor: `${T.surface} !important`,
      color: `${T.text} !important`,
      WebkitTextFillColor: `${T.text} !important`,
    },

  // ── แถม: ปรับสี Scrollbar ให้เข้ากับธีม (สำหรับ Chrome/Edge/Safari) ──
  "& ::-webkit-scrollbar": {
    width: "8px",
    height: "8px",
  },
  "& ::-webkit-scrollbar-track": {
    background: T.bg,
  },
  "& ::-webkit-scrollbar-thumb": {
    background: isDarkMode ? "#334155" : "#cbd5e1",
    borderRadius: "10px",
  },
  "& ::-webkit-scrollbar-thumb:hover": {
    background: T.accent,
  },

  // 🎯 ล้างพื้นหลังที่ติดมากับ MUI ให้หมด
  '& .MuiInputBase-root, & .MuiInputBase-input': {
    backgroundColor: 'transparent !important', 
    color: `${T.text} !important`,
    WebkitTextFillColor: `${T.text} !important`,
    border: 'none !important',
    outline: 'none !important',
  },

  // 🎯 สำหรับช่อง Input ตอนพิมพ์
  '& .MuiDataGrid-editInputCell': {
    backgroundColor: `${T.surface} !important`, // ใช้สีเดียวกับพื้นผิวตาราง
    color: `${T.text} !important`,
    '& input': {
      backgroundColor: 'transparent !important',
      color: `${T.text} !important`,
      WebkitTextFillColor: `${T.text} !important`,
    }
  },

  // 🎯 สำหรับพวก Date Picker และ Select ที่ชอบสีเพี้ยน
  '& .MuiDataGrid-cell--editing .MuiInputBase-input, & .MuiDataGrid-cell--editing .MuiSelect-select': {
    backgroundColor: 'transparent !important',
    color: `${T.text} !important`,
    WebkitTextFillColor: `${T.text} !important`,
    padding: '0 10px !important',
    // 💡 สำคัญ: บังคับไอคอนและตัวเลือกในระบบให้เปลี่ยนตามโหมด
    colorScheme: isDarkMode ? 'dark !important' : 'light !important', 
  },

  // 🎯 ป้องกัน Browser Autofill พ่นสีขาวใส่ (ตัวการหลัก!)
  '& input:-webkit-autofill, & input:-webkit-autofill:hover, & input:-webkit-autofill:focus': {
    WebkitBoxShadow: `0 0 0 1000px ${T.surface} inset !important`,
    WebkitTextFillColor: `${T.text} !important`,
    transition: 'background-color 5000s ease-in-out 0s',
  },
  '& .MuiDataGrid-editInputCell input': {
  all: 'unset', // ล้างค่าพื้นฐานจาก Browser ทิ้งทั้งหมด
  width: '100%',
  height: '100%',
  padding: '0 10px',
  backgroundColor: 'transparent !important',
  color: `${T.text} !important`,
  WebkitTextFillColor: `${T.text} !important`,
},
// ── ☢️ THE NUCLEAR OPTION FOR EDITING ──
  '& .MuiDataGrid-cell--editing': {
    backgroundColor: `${T.surface} !important`,
    color: `${T.text} !important`,
  },

  // 🎯 เจาะจงไปที่ทุกลูกสมุนที่อยู่ในช่องที่กำลังแก้ไข
  '& .MuiDataGrid-editInputCell, & .MuiInputBase-root, & .MuiInputBase-input': {
    backgroundColor: 'transparent !important',
    background: 'none !important',
    color: `${T.text} !important`,
    WebkitTextFillColor: `${T.text} !important`, // บังคับ Chrome
  },

  // 🎯 สำหรับช่อง Date/Select โดยเฉพาะ
  '& .MuiDataGrid-cell--editing input[type="date"], & .MuiDataGrid-cell--editing select': {
    backgroundColor: 'transparent !important',
    color: `${T.text} !important`,
    colorScheme: isDarkMode ? 'dark' : 'light', // บังคับ UI ระบบให้เปลี่ยนสี
  },
});
