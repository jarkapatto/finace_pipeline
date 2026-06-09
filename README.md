Markdown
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

**DevOps & Deployment (โปรดักชัน)**
* **Nginx:** Reverse Proxy และจัดการขนาดไฟล์อัปโหลด
* **PM2:** Process Manager สำหรับรัน Frontend และ Backend
* **Gunicorn & Uvicorn:** WSGI/ASGI Server สำหรับรัน FastAPI บน Production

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
💻 Local Development (วิธีติดตั้งและรันทดสอบในเครื่อง)
1. ฝั่ง Backend (Python)
เข้าไปที่โฟลเดอร์ backend แล้วติดตั้ง Dependencies:

Bash
pip install fastapi uvicorn sqlalchemy psycopg2-binary pymupdf openai
ตั้งค่า Environment Variables (สร้างไฟล์ .env):

ข้อมูลโค้ด
OPENROUTER_API_KEY=your_openrouter_api_key_here
DATABASE_URL=postgresql://user:password@localhost/dbname
ALLOWED_ORIGIN=http://localhost:3000
รันเซิร์ฟเวอร์ FastAPI:

Bash
uvicorn main:app --reload
เซิร์ฟเวอร์จะรันที่ http://127.0.0.1:8000

2. ฝั่ง Frontend (Next.js)
เข้าไปที่โฟลเดอร์ frontend และติดตั้งแพ็กเกจ:

Bash
npm install
ตั้งค่า Environment Variables (สร้างไฟล์ .env หรือ .env.local):

ข้อมูลโค้ด
NEXT_PUBLIC_API_URL=[http://127.0.0.1:8000](http://127.0.0.1:8000)
รันระบบหน้าบ้าน:

Bash
npm run dev
ระบบจะพร้อมใช้งานที่ http://localhost:3000

🚀 Production Deployment (การนำขึ้น Server จริง)
คู่มือสำหรับการนำระบบขึ้นรันบนเซิร์ฟเวอร์ (เช่น Ubuntu) ด้วย Nginx และ PM2

1. ตั้งค่า Environment Variables ให้ถูกต้อง
Frontend (.env): ห้ามใช้ localhost หรือโดเมนสมมติที่เครื่อง Client ไม่รู้จัก ให้ใช้ IP จริงหรือโดเมนจริงของเซิร์ฟเวอร์ และต้องมี http:// หรือ https:// เสมอ

ข้อมูลโค้ด
NEXT_PUBLIC_API_URL=[http://192.168.99.171](http://192.168.99.171)
Backend (.env): ตั้งค่า CORS อนุญาต IP ของเครื่อง Frontend

ข้อมูลโค้ด
ALLOWED_ORIGIN=[http://192.168.99.171](http://192.168.99.171)
2. รันระบบด้วย PM2
ติดตั้ง PM2 (ถ้ายังไม่มี): npm install -g pm2

ปลุกฝั่ง Backend (FastAPI + Gunicorn):

Bash
cd backend
pm2 start "gunicorn main:app -w 2 -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8000" --name "backend"
Build และปลุกฝั่ง Frontend (Next.js):
หมายเหตุ: ต้องสั่ง npm run build ทุกครั้งที่มีการแก้ไขโค้ดหรือไฟล์ .env

Bash
cd frontend
npm run build
pm2 start npm --name "frontend" -- run start
บันทึกสถานะให้ PM2 รันอัตโนมัติเมื่อเปิดเซิร์ฟเวอร์:

Bash
pm2 save
pm2 startup
3. ตั้งค่า Nginx (Reverse Proxy & Upload Size)
เพื่อรองรับการอัปโหลดไฟล์ Excel/PDF ขนาดใหญ่ ป้องกัน Error 413 Request Entity Too Large ให้ตั้งค่า Nginx ดังนี้:

เปิดไฟล์ตั้งค่า Nginx (เช่น /etc/nginx/sites-available/default):

Nginx
server {
    listen 80;
    server_name your_domain_or_ip;

    # 💥 ปรับขยายเพดานอัปโหลดไฟล์เป็น 100MB ป้องกันบั๊ก 413
    client_max_body_size 100M;

    # ชี้ Frontend ไปที่ Port 3000 (Next.js)
    location / {
        proxy_pass [http://127.0.0.1:3000](http://127.0.0.1:3000);
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # ชี้ Backend API ไปที่ Port 8000 (FastAPI)
    location /api/ {
        proxy_pass [http://127.0.0.1:8000](http://127.0.0.1:8000);
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
ตรวจสอบและรีโหลด Nginx:

Bash
sudo nginx -t
sudo systemctl reload nginx
