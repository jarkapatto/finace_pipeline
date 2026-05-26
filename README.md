# 🏦 Smart Bank Reconciliation & Cash Flow Dashboard

ระบบจัดการกระแสเงินสด (Cash Flow) และกระทบยอดบัญชีธนาคารอัตโนมัติ (Bank Reconciliation) แบบ Full-Stack ที่ขับเคลื่อนด้วย **AI Vision** เพื่อลดงาน Data Entry และเพิ่มความแม่นยำในการทำบัญชี

## ✨ Features (ฟีเจอร์หลัก)

### 🤖 AI-Powered PDF Reconciliation
* **Smart OCR (via OpenRouter):** ผสานการทำงานกับ AI Vision ระดับท็อป (เช่น Qwen 2 VL, Gemini 2.0 Exp, Claude 3.5 Sonnet) ผ่าน OpenRouter API เพื่ออ่านข้อมูล Bank Statement รูปแบบ PDF และสกัดยอดเงิน/วันที่/เลขเช็ค ให้ออกมาเป็นโครงสร้าง JSON แบบแม่นยำ 100%
* **Row Signature Anti-Duplicate:** ระบบ "สแกนลายนิ้วมือบรรทัด" อัจฉริยะ ป้องกันบั๊กยอดเงินซ้ำกัน (แฝดเทียม) และรองรับเคสที่ลูกค้าสแกนเอกสารหน้าเดิมมาซ้ำซ้อน (แฝดแท้) โดยวิเคราะห์บริบทข้อความทั้งบรรทัดและยอดคงเหลือ
* **Smart PDF Annotation:** สแกนหาพิกัดและวาด **"เครื่องหมายถูกสีเขียว ✅"** พร้อมประทับตราข้อความลงบน PDF อัตโนมัติ 
  * รองรับ Custom Font ภาษาไทยตัวหนา (Bold `.ttf`) พร้อมขอบเรืองแสงสีขาว (White Stroke) เพื่อให้อ่านง่ายทะลุลายนํ้าธนาคาร
  * ระบบ Auto-wrapping และ Dynamic Bounding Box รองรับข้อความรายละเอียดที่ยาวหลายบรรทัดโดยไม่เกิด Error

### 📊 Cash Flow Matrix Table
* **Matrix Dashboard:** ตารางวิเคราะห์กระแสเงินสดรายบัญชีแบบ Real-time พร้อมคำนวณยอดยกมาและยอดคงเหลือ (Projected Balance) ล่วงหน้า
* **Sticky Columns:** ตรึงคอลัมน์ชื่อบัญชี (ซ้าย) และยอดคงเหลือ (ขวา) ทำให้เลื่อนดูข้อมูลวันที่ตรงกลางได้โดยที่ตารางไม่เสียทรง
* **Group Subtotals:** จัดกลุ่มบัญชีตามกลุ่มธุรกิจ พร้อมฟังก์ชันพับ/กาง (Accordion) และคำนวณยอดรวมของกลุ่มแบบอัตโนมัติ

### ⚡ Smart Data Entry (UX/UI)
* **Searchable Account Dropdown:** เปลี่ยน Dropdown ธรรมดาให้เป็นกล่องพิมพ์ค้นหาอัจฉริยะ (ค้นหาได้ทั้ง ชื่อบริษัท, เลขบัญชี และกลุ่มธุรกิจ)
* **MUI DataGrid Integration:** ผสานร่างกล่องค้นหาเข้ากับตาราง MUI DataGrid ให้สามารถดับเบิลคลิกเพื่อแก้ไข (Inline Edit) และ Auto-save ได้ทันที
* **Dark Mode UI:** ออกแบบ UI สไตล์ Modern Dark Theme (`#0f172a`, `#0e1525`) เน้นความสบายตาสำหรับฝ่ายบัญชีที่ต้องจ้องหน้าจอนานๆ

---

## 🛠️ Tech Stack (เครื่องมือที่ใช้)

**Frontend (หน้าบ้าน)**
* [Next.js](https://nextjs.org/) / React
* Tailwind CSS (Styling & Responsive)
* Material-UI (MUI) DataGrid
* TypeScript

**Backend (หลังบ้าน)**
* Python 3
* FastAPI (RESTful API)
* SQLAlchemy (ORM)
* PostgreSQL (Database)
* PyMuPDF / `fitz` (PDF Manipulation)
* OpenAI SDK (Configured for OpenRouter integration)

---

## 📂 Project Structure (โครงสร้างไฟล์สำคัญ)

```text
├── backend/
│   ├── main.py                     # API Routes หลัก (เช่น /api/banks)
│   ├── models.py                   # โครงสร้าง Database (SQLAlchemy)
│   └── reconcile_statement.py      # สคริปต์ AI สำหรับสแกน สกัดข้อมูล และวาด PDF
│
├── frontend/
│   ├── src/app/page.tsx            # หน้า Dashboard Matrix กระแสเงินสด
│   └── src/components/
│       ├── SearchableAccountSelect.tsx # Component กล่องค้นหาบัญชี
│       └── InvoiceColumns.tsx          # ตั้งค่าคอลัมน์และผสาน Search Component เข้า DataGrid
🚀 Getting Started (วิธีติดตั้งและรันโปรเจกต์)
1. ฝั่ง Backend (Python)
เข้าไปที่โฟลเดอร์ backend แล้วติดตั้ง Dependencies:

Bash
pip install fastapi uvicorn sqlalchemy psycopg2-binary pymupdf openai
ตั้งค่า Environment Variables (สร้างไฟล์ .env):

ข้อมูลโค้ด
OPENROUTER_API_KEY=your_openrouter_api_key_here
DATABASE_URL=postgresql://user:password@localhost/dbname
รันเซิร์ฟเวอร์ FastAPI:

Bash
uvicorn main:app --reload
เซิร์ฟเวอร์จะรันที่ http://127.0.0.1:8000

2. ฝั่ง Frontend (Next.js)
เข้าไปที่โฟลเดอร์ frontend และติดตั้งแพ็กเกจ:

Bash
npm install
# หรือ yarn install
รันระบบหน้าบ้าน:

Bash
npm run dev
ระบบจะพร้อมใช้งานที่ http://localhost:3000
