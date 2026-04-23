from fastapi import FastAPI, UploadFile, File, BackgroundTasks, HTTPException, Depends
from sqlalchemy.orm import sessionmaker, Session
import sys
import os
import json
import time
import shutil
import pandas as pd
from sqlalchemy import UniqueConstraint, create_engine, Column, Integer, String, Float, Boolean, text, DateTime, Date, func 
from sqlalchemy.ext.declarative import declarative_base
from google import genai
from pdf2image import convert_from_path
from fastapi.middleware.cors import CORSMiddleware
import io
from fastapi.responses import StreamingResponse ,FileResponse
from sqlalchemy import desc
from reconcile_statement import run_reconcile
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))
import fitz
from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime, time, timedelta
from fastapi import Request
from sqlalchemy import func
import traceback
from config import settings



# --- 1. SETTINGS & DATABASE SETUP ---
client = genai.Client(api_key=settings.API_KEY)
# เปลี่ยน password เป็นของคุณ และเปลี่ยน db เป็น etl_db
DATABASE_URL = settings.DATABASE_URL
engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()
path_to_poppler = r'C:\poppler\Release-25.12.0-0\poppler-25.12.0\Library\bin'

class Invoice(Base):
    __tablename__ = "invoices"
    id = Column(Integer, primary_key=True, index=True)
    actual_pay_date = Column(String)
    pay_date = Column(String)
    print_no = Column(String(255), nullable=True)
    ac_no = Column(String)
    pv_no = Column(String)
    details = Column(String)
    receiver = Column(String)
    amount = Column(Float)
    check_passed_date = Column(String, nullable=True)
    is_processed = Column(Boolean, default=False)



class BankAccountDB(Base):
    __tablename__ = "bank_accounts"

    id = Column(Integer, primary_key=True, index=True)
    
    # รหัสบัญชี/รหัสย่อ (เช่น 'F', 'A', 'I')
    account_no = Column(String, unique=True, index=True) 
    
    # 💡 เพิ่มชื่อบัญชีเต็มๆ (เช่น 'ธ.กสิกรไทย OD-20.5ล้าน')
    account_name = Column(String, nullable=True) 
    
    company_group = Column(String, nullable=True) 
    current_balance = Column(Float, default=0.0) 
    is_active = Column(Boolean, default=True)

class BankTransactionDB(Base):
    __tablename__ = "bank_transactions"

    id = Column(Integer, primary_key=True, index=True)
    account_no = Column(String, index=True)
    transaction_date = Column(DateTime, default=datetime.now) # วัน/เวลาที่เกิดรายการ
    
    amount_in = Column(Float, default=0.0)      # เงินเข้า
    amount_out = Column(Float, default=0.0)     # เงินออก
    balance_after = Column(Float, default=0.0)  # ยอดเงินคงเหลือ
    
    reference_id = Column(String, nullable=True) # อ้างอิง เช่น INV-32
    note = Column(String, nullable=True)         # หมายเหตุ

Base.metadata.create_all(bind=engine) # สร้างตารางทันทีที่รัน 

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # อนุญาตหน้าบ้านของเรา
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/invoices")
def get_invoices(db: Session = Depends(get_db)):
    try:
        # สั่ง query และใช้ .order_by(desc(Invoice.id)) 
        # เพื่อให้อันที่ ID สูงสุด (เพิ่มใหม่) อยู่บนสุดเสมอ
        invoices = db.query(Invoice).order_by(desc(Invoice.id)).all()
        return invoices
    except Exception as e:
        # ถ้าพังจะบอกสาเหตุชัดเจนใน Console ของ Backend
        print(f"Database Error: {e}")
        raise HTTPException(status_code=500, detail="Internal Server Error")
    
@app.post("/api/upload")
async def upload_invoice(file: UploadFile = File(...)):
    print(f"\n🚀 [DEBUG] เริ่มสแกนไฟล์ PV: {file.filename}")
    temp_path = f"temp_{file.filename}"
    
    with open(temp_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    try:
        # 1. ให้ AI สแกน
        extracted_data = parse_data_with_gemini_vision(temp_path)
        print(f"🧠 [DEBUG] AI อ่านค่าได้: {extracted_data}")
        
        # 2. ส่งไปเซฟลง DB
        is_saved = save_to_db(extracted_data)
        
        if is_saved:
            return {"message": "สกัดและบันทึกข้อมูลสำเร็จ", "data": extracted_data}
        else:
            return {"error": "AI อ่านข้อมูลได้ แต่บันทึกฐานข้อมูลไม่สำเร็จ (ดูสาเหตุใน Terminal)"}
            
    except Exception as e:
        print(f"💥 [DEBUG] ระบบ Upload พัง: {str(e)}")
        return {"error": f"เกิดข้อผิดพลาด: {str(e)}"}
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)

@app.post("/api/scan-check")
async def scan_check(file: UploadFile = File(...), db: Session = Depends(get_db)):
    print(f"🔥 BOOM! Request Hit /api/scan-check | File: {file.filename}")
    temp_path = f"scan_{file.filename}"
    with open(temp_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    try:
        # 1. สั่ง AI สแกน
        statement_data = parse_statement_with_gemini(temp_path)
        match_count = 0
        
        # 2. ตรวจสอบ Format
        if not isinstance(statement_data, list):
            if isinstance(statement_data, dict):
                statement_data = [statement_data]
            else:
                print("❌ AI returned non-list format")
                return {"success": False, "error": "AI data format error"}

        # 3. ลูปจับคู่และอัปเดต
        for item in statement_data:
            if not isinstance(item, dict): continue

            ref = str(item.get('reference_no', '')).strip()
            stmt_date = item.get('date')
            
            print(f"🔎 Testing match for: '{ref}'")

            if not ref: continue

            # อัปเดต DB โดยใช้ทั้ง pv_no และ print_no
            query = text("""
                UPDATE invoices 
                SET check_passed_date = :c_date, is_processed = True 
                WHERE TRIM(LOWER(pv_no)) = TRIM(LOWER(:ref)) 
                   OR TRIM(LOWER(print_no)) = TRIM(LOWER(:ref))
            """)
            result = db.execute(query, {"c_date": stmt_date, "ref": ref})
            match_count += result.rowcount
            
        db.commit()
        print(f"✅ Finished! Matched: {match_count} rows")
        return {"success": True, "match_count": match_count}
    except Exception as e:
        print(f"❌ Error in scan_check: {e}")
        return {"success": False, "error": str(e)}
    finally:
        if os.path.exists(temp_path): os.remove(temp_path)

@app.get("/api/export")
def export_excel():
    db = SessionLocal()
    df = pd.read_sql("SELECT * FROM invoices", engine)
    db.close()
    # ส่งไฟล์ Excel กลับไปที่หน้าบ้าน
    output = io.BytesIO()
    df.to_excel(output, index=False)
    output.seek(0)
    return StreamingResponse(output, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

@app.put("/api/invoices/{invoice_id}")
async def update_invoice(invoice_id: int, request: Request, db: Session = Depends(get_db)):
    data = await request.json()
    print(f"\n🔍 [DEBUG] เริ่มอัปเดต Invoice ID: {invoice_id}")

    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        return {"error": "ไม่พบข้อมูลเช็ค"}

    # 1. เช็คสถานะเก่า vs ใหม่
    old_status = bool(invoice.is_processed)
    new_status = bool(data.get("is_processed", old_status))
    print(f"🔄 สถานะ: {old_status} -> {new_status}")

    # 2. ค้นหาบัญชีธนาคาร (ด่านที่มักจะพลาด)
    ac_no_to_find = str(invoice.ac_no).strip()
    bank = db.query(BankAccountDB).filter(BankAccountDB.account_no == ac_no_to_find).first()
    print(f"🏦 บัญชีที่ต้องการ: '{ac_no_to_find}' | เจอใน DB ไหม? -> {'✅ เจอ' if bank else '❌ ไม่เจอ'}")

    # 3. อัปเดตข้อมูล Invoice หลัก
    for key, value in data.items():
        if key != 'id': setattr(invoice, key, value)
    invoice.is_processed = new_status

    # 4. 🚀 เริ่มกระบวนการจด Transaction (จะทำก็ต่อเมื่อสถานะเปลี่ยนเท่านั้น)
    if bank and (old_status != new_status):
        # ล้างลูกน้ำในจำนวนเงิน
        raw_amount = str(invoice.amount).replace(',', '') if invoice.amount else '0'
        tx_amount = float(raw_amount)

        if old_status == False and new_status == True:
            # ✅ ติ๊กถูก = เงินออก
            new_tx = BankTransactionDB(
                account_no=bank.account_no,
                amount_in=0.0,
                amount_out=tx_amount,
                balance_after=bank.current_balance,
                reference_id=invoice.id,
                note=f"จ่ายเช็ค: {invoice.pv_no or ''}"
            )
            db.add(new_tx)
            print(f"📝 จด Transaction: [เงินออก] {tx_amount} บาท")

        elif old_status == True and new_status == False:
            # ❌ ติ๊กออก = คืนเงินเข้า
            new_tx = BankTransactionDB(
                account_no=bank.account_no,
                amount_in=tx_amount,
                amount_out=0.0,
                balance_after=bank.current_balance,
                reference_id=invoice.id,
                note="ยกเลิกการจ่ายเช็ค (คืนเงิน)"
            )
            db.add(new_tx)
            print(f"📝 จด Transaction: [คืนเงินเข้า] {tx_amount} บาท")

    try:
        db.commit()
        print("✅ บันทึกทุกอย่างสำเร็จ!")
        return {"status": "success"}
    except Exception as e:
        db.rollback()
        print(f"❌ [ERROR]: {str(e)}")
        return {"error": str(e)}
# --- 3. CORE LOGIC (ยกมาจากของเดิมคุณ) ---

def parse_data_with_gemini_vision(file_path):
    try:
        images = convert_from_path(file_path, first_page=1, last_page=1)
        # ส่งรูปภาพและ prompt ไปที่โมเดลใหม่
        prompt = """
        Analyze this invoice image and extract data as JSON:
        **กฎเหล็กเรื่องวันที่ (CRITICAL DATE FORMATTING):**
        ข้อมูลวันที่ทั้งหมดที่สกัดได้ (เช่น actual_pay_date, pay_date) บังคับให้ตอบกลับในรูปแบบ YYYY-MM-DD (ปี ค.ศ. เท่านั้น) ห้ามตอบเป็นรูปแบบอื่นเด็ดขาด!
        - หากปีในเอกสารเป็น พ.ศ. (เช่น 69 หรือ 2569) ให้แปลงเป็นปี ค.ศ. เสมอ (โดยนำ พ.ศ. ลบด้วย 543)
        - ตัวอย่างที่ 1: "30/03/69" ต้องแปลงเป็น "2026-03-30"
        - ตัวอย่างที่ 2: "15 เม.ย. 69" ต้องแปลงเป็น "2026-04-15"

        1. **pv (เลขที่พิมพ์):** - ให้ดึงเฉพาะเลขที่อยู่ 'มุมขวาบนสุด' ของเอกสารเท่านั้น (เช่น BR6900131)
        - ห้ามดึงเลขที่จากตารางรายการเด็ดขาด

        2. **pay_date (วันที่สั่งจ่าย):** - ให้ดึงวันที่ที่อยู่คู่กับ pv ในโซน 'มุมขวาบนสุด' เท่านั้น

        3. **company_name:** (ผู้รับเช็ค) - นี่คือส่วนที่สำคัญที่สุด: ให้มองหาชื่อบริษัทหรือชื่อบัญชีที่อยู่ 'โซนซ้ายล่างสุด' ของเอกสาร
        - มักจะอยู่ใกล้กับคำว่า 'หมายเหตุ', 'ชื่อบัญชี', หรือ 'เลขที่บัญชี'
        - ตัวอย่าง: ในไฟล์ BR ให้ข้ามชื่อที่หัวกระดาษ และไปดึงชื่อ 'บจก. อินแกรมไมโคร (ประเทศไทย) ขอนแก่น' ที่อยู่ด้านซ้ายล่างมาแทน

        4. **total_amount (จำนวนเงิน):** - ยอดเงินรวมสุทธิ (Grand Total) ที่เป็นตัวเลข float เท่านั้น

        5. **actual_pay_date (วันที่จ่าย):** - ให้มองหาในตารางรายการ  
        - ดึงวันที่ที่อยู่ 'บรรทัดล่างสุด' หรือ 'ท้ายสุด' 'ในตาราง' (มักเป็นวันที่ทำรายการจริง เช่น 06/01/69 หรือ 07/01/69)
        - ต้องดึงมาให้ได้แม้ในกรณีที่มีหลายบรรทัดในตารางรายการ และต้องดึงวันที่ที่อยู่บรรทัดล่างสุดของตารางรายการเท่านั้น (ไม่ใช่วันที่ที่อยู่โซนอื่น)
        - เพราะวันที่จ่ายจริงจะมีเสมอในตารางรายการ และจะอยู่บรรทัดล่างสุดของตารางรายการเสมอ
        - **กรณีที่ 2 (ใบรับวางบิล):** หากไม่เจอโหมดแรก ให้มองหาคอลัมน์ 'ครบกำหนด' ในตารางรายการ แล้วดึงวันที่ใน 'แถวสุดท้าย' (Last Row) ของคอลัมน์นั้นมาแทน (เช่น 14/04/69) [cite: 41, 52]
    
        6. **details:** (รายละเอียด) - ดึงข้อความที่อยู่หลังคำว่า 'หมายเหตุ' หรือ 'คำอธิบาย' ที่อยู่เหนือตารางรายการ
        - หากไม่เจอ ให้ใช้ชื่อบริษัทผู้รับเงินที่อยู่โซนซ้ายล่าง
        
        7. **ac_no (A/C no(account)):** - มองหาชื่อธนาคารคู่กับเลขบัญชี 'ในตาราง' ที่มีวันที่จ่ายจริง (actual_pay_date) อยู่ในบรรทัดเดียวกัน
        - มักจะอยู่แถวเดียวกับวันที่จ่ายจริง (actual_pay_date) ที่อยู่บรรทัดล่างสุดของตารางรายการ
        - ให้ดึงชื่อบัญชีธนาคารและเลขบัญชีมารวมกัน เช่น "KBank 123-4-56789-0"
        - ห้ามดึงเลขบัญชีจากโซนอื่นเด็ดขาด ให้ดึงเฉพาะเลขบัญชีที่อยู่ในแถวเดียวกับวันที่จ่ายจริง (actual_pay_date) ที่อยู่บรรทัดล่างสุดของตารางรายการเท่านั้น
        - หากไม่เจอ ให้ใส่ค่าเป็น "-" แทน
    
        """
        response = client.models.generate_content(
            model='gemini-3.1-flash-lite-preview',
            contents=[prompt, images[0]],
            config={'response_mime_type': 'application/json'}
        )
        return json.loads(response.text)
    except Exception as e:
        return {"error": str(e)}
    
def parse_statement_with_gemini(file_path):
    """ฟังก์ชันสแกน Statement เพื่อดึงรายการจ่ายเงินทั้งหมด"""
    try:

        # แปลงทุกหน้าของ Statement เป็นรูปภาพ
        images = convert_from_path(file_path, poppler_path=path_to_poppler, dpi=300)
        
        prompt = """
        วิเคราะห์ไฟล์รายละเอียดการชำระเงิน (Bank Statement / Payment Detail) นี้ และสกัดข้อมูลรายการจ่ายเงินทั้งหมดออกมาเป็นรูปแบบ JSON list
        โดยให้ปฏิบัติตามกฎอย่างเคร่งครัดดังนี้:

        **กฎเหล็กเรื่องวันที่ (CRITICAL DATE FORMATTING):**
        ข้อมูลวันที่ทั้งหมดที่สกัดได้ (เช่น actual_pay_date, pay_date) บังคับให้ตอบกลับในรูปแบบ YYYY-MM-DD (ปี ค.ศ. เท่านั้น) ห้ามตอบเป็นรูปแบบอื่นเด็ดขาด!
        - หากปีในเอกสารเป็น พ.ศ. (เช่น 69 หรือ 2569) ให้แปลงเป็นปี ค.ศ. เสมอ (โดยนำ พ.ศ. ลบด้วย 543)
        - ตัวอย่างที่ 1: "30/03/69" ต้องแปลงเป็น "2026-03-30"
        - ตัวอย่างที่ 2: "15 เม.ย. 69" ต้องแปลงเป็น "2026-04-15"

        1. **reference_no**: ให้มองหาในคอลัมน์ 'รายการ' หรือ 'Description'
        - สกัดเฉพาะรหัสที่อยู่หลังคำว่า "รายละเอียดของรายการ :" 
        - ตัวอย่างเช่น: "E86900017", "OE6900125", "PV1385-06", "PV1385-08"
        - ข้อมูลนี้สำคัญมาก เพราะต้องใช้จับคู่กับคอลัมน์ 'เลขที่พิมพ์' ใน Excel

        2. **date**: ดึงวันที่จากช่อง "วันที่มีผล/วันที่หักเงิน" 

        3. **amount**: สกัด "จำนวนเงิน"
        - ส่งกลับเป็นตัวเลขทศนิยม (float) และไม่ต้องใส่เครื่องหมายคอมมา (,)

        4. **receiver_name**: สกัด "ชื่อผู้รับเงิน"

        ให้ส่งกลับเฉพาะ JSON list ของ Object เท่านั้น (ห้ามมีคำอธิบายอื่น)
        ตัวอย่างผลลัพธ์:
        [
        {"reference_no": "E86900017", "date": "2026-04-15", "amount": 23074.00, "receiver_name": "นาย สมชาย ตริยางกูรศรี"},
        {"reference_no": "PV1385-06", "date": "2026-04-01", "amount": 30000.00, "receiver_name": "นางวิภา เหลาอยู่คง"}
        ]
        """
        
        # ส่งรูปภาพทุกหน้าไปให้ AI วิเคราะห์
        response = client.models.generate_content(
            model='gemini-3.1-flash-lite-preview',
            contents=[prompt, *images] ,
            config={'response_mime_type': 'application/json'}
        )

        print(f"🤖 AI RAW DATA: {response.text}")
        return json.loads(response.text)

    except Exception as e:
        print(f"❌ AI Parse Error: {e}")
        return []

def save_to_db(data): 
    if not data or "error" in data: 
        print("❌ [DEBUG] ข้อมูลที่สกัดมาว่างเปล่า หรือ AI ส่ง Error มา")
        return False
    
    db = SessionLocal()
    try:
        print(f"📥 [DEBUG] เตรียมยัดข้อมูลลงตาราง Invoices: {data}")
        new_row = Invoice(
            actual_pay_date = data.get('actual_pay_date', '-'),
            pay_date = data.get('pay_date', '-'),
            ac_no = data.get('ac_no', '-'),
            pv_no = data.get('pv', '-'),
            details = data.get('details', '-'),
            receiver = data.get('company_name', '-'),
            # 💡 ใส่ดัก Error กรณี AI อ่านจำนวนเงินมาติดลูกน้ำ หรือตัวอักษร
            amount = float(str(data.get('total_amount', 0)).replace(',', ''))
        )
        db.add(new_row)
        db.commit()
        print("✅ [DEBUG] บันทึก PV ลง Database สำเร็จ!")
        return True
    except Exception as e:
        db.rollback()
        print(f"🚨 [DEBUG] DATABASE พังตอนเซฟ PV: {str(e)}")
        return False
    finally:
        db.close()

# --- 4. API ENDPOINTS ---

@app.get("/")
def home():
    return {"status": "Running", "db": "Connected to etl_db"}

@app.post("/run-pipeline")
def start_pipeline(background_tasks: BackgroundTasks):
    """Endpoint สั่งรัน Pipeline (ไม่ต้องเปิด While True ค้างไว้เอง)"""
    background_tasks.add_task(run_etl_pipeline)
    return {"message": "Pipeline started in background"}

# --- 5. PIPELINE FUNCTION ---

def run_etl_pipeline():
    for folder in ['01_Inbox', '02_Processing', '03_Done', '04_Error']:
        os.makedirs(folder, exist_ok=True)

    while True:
        files = [f for f in os.listdir('01_Inbox') if f.lower().endswith('.pdf')]
        for filename in files:
            inbox_path = os.path.join('01_Inbox', filename)
            proc_path = os.path.join('02_Processing', filename)
            try:
                shutil.move(inbox_path, proc_path)
                extracted_data = parse_data_with_gemini_vision(proc_path)
                
                if extracted_data and "error" not in extracted_data:
                    save_to_db(extracted_data)
                    shutil.move(proc_path, os.path.join('03_Done', filename))
                else:
                    shutil.move(proc_path, os.path.join('04_Error', filename))
            except Exception as e:
                print(f"❌ Error: {e}")
        time.sleep(5)


@app.post("/api/verify-statement")
async def verify_statement(file: UploadFile = File(...)):
    temp_input = f"temp_{file.filename}"
    with open(temp_input, "wb") as buffer:
        buffer.write(await file.read())
    
    try:
        # เรียกใช้ฟังก์ชันเขียน PDF ของเรา
        output_file = run_reconcile(temp_input) 
        return FileResponse(output_file, media_type='application/pdf', filename="verified.pdf")
    finally:
        if os.path.exists(temp_input): os.remove(temp_input)

class InvoiceCreate(BaseModel):
    actual_pay_date: str
    pay_date: str
    ac_no: str
    pv_no: str
    details: str
    receiver: str
    amount: float
    check_passed_date: Optional[str] = None # ปล่อยว่าง (Null) ได้
    is_processed: bool                      # รับเป็น Boolean (True/False)
    print_no: Optional[str] = None          # ปล่อยว่าง (Null) ได้

@app.post("/api/invoices")
def create_invoice(invoice: InvoiceCreate, db: Session = Depends(get_db)):
    try:
        # แปลงข้อมูลจาก React (Pydantic) ให้กลายเป็นข้อมูล Database (SQLAlchemy)
        db_invoice = Invoice(
            actual_pay_date=invoice.actual_pay_date,
            pay_date=invoice.pay_date,
            ac_no=invoice.ac_no,
            pv_no=invoice.pv_no,
            details=invoice.details,
            receiver=invoice.receiver,
            amount=invoice.amount,
            check_passed_date=invoice.check_passed_date,
            is_processed=invoice.is_processed,
            print_no=invoice.print_no
        )
        
        # สั่งบันทึกลง Database
        db.add(db_invoice)
        db.commit()
        
        # รีเฟรชเพื่อดึงค่า ID ที่ Database สร้างให้กลับมา
        db.refresh(db_invoice)
        
        return {
            "status": "success", 
            "message": "บันทึกข้อมูลสำเร็จ", 
            "data": db_invoice
        }
        
    except Exception as e:
        # ถ้าพัง ให้ Rollback ข้อมูลกลับ จะได้ไม่ค้างในระบบ
        db.rollback()
        print(f"❌ Database Error: {e}")
        raise HTTPException(status_code=500, detail="ไม่สามารถบันทึกข้อมูลลงฐานข้อมูลได้")


# 💡 เพิ่ม API สำหรับดึงข้อมูลเช็คทั้งหมด (Invoices) ส่งให้หน้า Cash Flow
@app.get("/api/invoices")
def get_all_invoices(db: Session = Depends(get_db)):
    # ดึงข้อมูลจากตาราง invoices ทั้งหมด
    invoices = db.query(Invoice).all()
    return invoices


class BalanceUpdate(BaseModel):
    current_balance: float

# แก้ที่ Path และ Parameter
@app.put("/api/banks/{bank_id:int}") 
async def update_bank_balance(bank_id: int, data: BalanceUpdate, db: Session = Depends(get_db)):
    try:
        # 💡 เปลี่ยนจากหาด้วย account_no เป็นหาด้วย id (Primary Key)
        bank = db.query(BankAccountDB).filter(BankAccountDB.id == bank_id).first()
        
        if not bank:
            raise HTTPException(status_code=404, detail=f"ไม่พบบัญชี ID: {bank_id}")

        old_balance = bank.current_balance if bank.current_balance is not None else 0.0
        new_balance = data.current_balance
        diff = new_balance - old_balance

        # อัปเดตยอดเงิน
        bank.current_balance = new_balance

        # จด Statement (ใช้ bank.account_no ที่ดึงมาจาก DB ได้เลย)
        if diff != 0:
            new_tx = BankTransactionDB(
                account_no=bank.account_no, 
                amount_in=diff if diff > 0 else 0.0,
                amount_out=abs(diff) if diff < 0 else 0.0,
                balance_after=new_balance,
                reference_id="MANUAL",
                note="ปรับปรุงยอดเงินด้วยมือ"
            )
            db.add(new_tx)

        db.commit()
        return {"status": "success", "new_balance": bank.current_balance}

    except Exception as e:
        db.rollback()
        print(f"❌ [API ERROR]: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
    
@app.get("/api/export-cashflow-table")
def export_cashflow_table(db: Session = Depends(get_db)):
    try:
        # 1. กำหนดช่วงวันที่ (วันนี้ ถึง วันนี้+7)
        today = datetime.now().date()
        date_range = [today + timedelta(days=i) for i in range(8)]
        date_cols = [d.strftime('%Y-%m-%d') for d in date_range]
        
        # 💡 เปลี่ยนตรงนี้: ดึง Invoice ทั้งหมดที่ pay_date อยู่ใน list date_cols ของเรา
        # ไม่สนว่า is_processed จะเป็น True หรือ False
        invoices = db.query(Invoice).filter(Invoice.pay_date.in_(date_cols)).all()

        banks = db.query(BankAccountDB).order_by(BankAccountDB.id.asc()).all()
        data_list = []

        for bank in banks:
            clean_bank_acc = str(bank.account_no).strip()
            
            row = {
                "กลุ่มธุรกิจ": bank.company_group,
                "A/C (บัญชี)": f"{bank.account_name} ({clean_bank_acc})",
                "ยอดปัจจุบัน (TODAY)": bank.current_balance
            }
            
            # เราจะสร้าง Projection แบบ Dynamic
            running_balance = bank.current_balance
            
            for d_str in date_cols:
                # รวมยอดเงินออกของบัญชีนี้ ในวันที่นี้
                day_amount = sum(
                    inv.amount for inv in invoices 
                    if str(inv.ac_no).strip() == clean_bank_acc 
                    and str(inv.pay_date).strip() == d_str
                )
                
                # แสดงเป็นยอดติดลบในแต่ละช่องวันที่
                row[d_str] = -day_amount if day_amount > 0 else 0
                
                # 💡 ถ้าเป็นยอดของ "วันนี้" เราจะไม่หัก balance (เพราะยอด balance ปัจจุบันมันหักไปแล้วตอนติ๊กถูก)
                # แต่ถ้าเป็นยอด "พรุ่งนี้เป็นต้นไป" เราจะหักเพื่อดู Projection
                if d_str != date_cols[0]: 
                    running_balance -= day_amount
            
            row["ยอดคงเหลือ (PROJ.)"] = running_balance
            data_list.append(row)

        # แปลงเป็น Excel
        df = pd.DataFrame(data_list)
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='Cashflow_Projection')
        output.seek(0)
        
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=CashFlow_Full_{today}.xlsx"}
        )
    except Exception as e:
        print(f"❌ [EXPORT ERROR]: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
    


@app.get("/api/banks")
def get_bank_accounts(db: Session = Depends(get_db)):
    print("🚀 [1] หน้าบ้านเรียก API /api/banks เข้ามาแล้ว!")
    try:
        banks = db.query(BankAccountDB).filter(BankAccountDB.is_active == True).all()
        print(f"🏦 [2] เจอข้อมูลบัญชีตั้งต้น: {len(banks)} บัญชี")
        
        if not banks:
            print("⚠️ [จบงาน] ไม่เจอบัญชีเลย (อาจจะถูกปิด is_active หมด)")
            return []

        result = []
        today = date.today()
        day_minus_1 = today - timedelta(days=1)
        day_minus_2 = today - timedelta(days=2)
        
        # 💡 สร้างตัวแปร End of Day (23:59:59.999999) เพื่อกวาดรายการของวันนั้นให้ครบ
        eod_minus_1 = datetime.combine(day_minus_1, time.max)
        eod_minus_2 = datetime.combine(day_minus_2, time.max)
        
        print(f"📅 [3] ขอบเขตเวลา: T-1 (<= {eod_minus_1}), T-2 (<= {eod_minus_2})")

        for bank in banks:
            # 💡 ดึงของ 1 วันก่อน โดยใช้ eod_minus_1
            bal_1 = db.query(BankTransactionDB).filter(
                BankTransactionDB.account_no == bank.account_no,
                BankTransactionDB.transaction_date <= eod_minus_1
            ).order_by(desc(BankTransactionDB.transaction_date), desc(BankTransactionDB.id)).first()

            # 💡 ดึงของ 2 วันก่อน โดยใช้ eod_minus_2
            bal_2 = db.query(BankTransactionDB).filter(
                BankTransactionDB.account_no == bank.account_no,
                BankTransactionDB.transaction_date <= eod_minus_2
            ).order_by(desc(BankTransactionDB.transaction_date), desc(BankTransactionDB.id)).first()

            val_1 = bal_1.balance_after if bal_1 else 0.0 
            val_2 = bal_2.balance_after if bal_2 else 0.0 

            result.append({
                "id": bank.id,
                "account_no": bank.account_no,
                "account_name": bank.account_name,
                "company_group": bank.company_group,
                "current_balance": bank.current_balance,
                "balance1DayAgo": val_1,
                "balance2DaysAgo": val_2
            })
            
        print("✅ [4] จัดเตรียมข้อมูลเสร็จสมบูรณ์! กำลังส่งไปให้หน้าบ้าน...")
        return result

    except Exception as e:
        print("❌================ ERROR ระเบิดตู้ม ================❌")
        print(f"สาเหตุ: {str(e)}")
        traceback.print_exc() 
        print("❌==================================================❌")
        return []

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
    


