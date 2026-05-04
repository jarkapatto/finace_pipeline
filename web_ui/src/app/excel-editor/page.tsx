"use client";

export default function RawExcelPage() {
  const openExcel = async () => {
    try {
      const res = await fetch("http://127.0.0.1:8000/api/open-native-excel");
      const data = await res.json();
      if (data.status === "success") {
        alert("📊 เปิด Microsoft Excel ให้แล้วครับ! แก้ไขเสร็จแล้วอย่าลืมกด Save ใน Excel นะ");
      } else {
        alert("เกิดข้อผิดพลาด: " + data.message);
      }
    } catch (e) {
      alert("เรียก API ไม่สำเร็จครับ");
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gray-100">
      <h1 className="text-2xl font-bold mb-6 text-gray-800">🚀 ETL Pipeline (Raw Mode)</h1>
      
      <div className="bg-white p-8 rounded-lg shadow-md text-center">
        <p className="mb-4 text-gray-600">ไม่ต้องใช้ตารางจำลองแล้ว เปิดแก้ไฟล์ต้นฉบับตรงๆ เลย!</p>
        
        <button 
          onClick={openExcel}
          className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-bold rounded-lg shadow-lg transition-transform active:scale-95"
        >
          📂 เปิดแก้ไขไฟล์ด้วย MS Excel
        </button>

        <div className="mt-8 pt-4 border-t">
          <button className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow">
            🔄 นำข้อมูลเข้าสู่ระบบ (Process Data)
          </button>
        </div>
      </div>
    </div>
  );
}