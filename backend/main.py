import asyncio
import subprocess
from fastapi import Body, FastAPI, Form, UploadFile, File, BackgroundTasks, HTTPException, Depends, Request, APIRouter, Query, Depends
import psycopg2
from sqlalchemy.orm import sessionmaker, Session
import sys
import os
import json
import time
import shutil
import pandas as pd
from sqlalchemy import UniqueConstraint, create_engine, Column, Integer, String, Float, Boolean, text, DateTime, Date, func, extract, desc, cast
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.exc import IntegrityError
from google import genai
from pdf2image import convert_from_path
from fastapi.middleware.cors import CORSMiddleware
import io
from fastapi.responses import StreamingResponse ,FileResponse, Response
from reconcile_statement import BANK_CONFIGS, DB_CONFIG, FONT_PATH, detect_bank_from_pdf, get_db_transactions, get_ai_pairing, get_pairing_preview, run_reconcile
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))
import fitz
from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime, time, timedelta
import traceback
from config import settings 
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from io import BytesIO
from fastapi import Query, Depends, Response
from sqlalchemy import extract, cast, Date
from sqlalchemy.orm import Session
from io import BytesIO
from openpyxl import Workbook
from openpyxl.styles import PatternFill, Font, Alignment
import datetime
from datetime import datetime
from openpyxl.utils import get_column_letter
from typing import Optional


# --- 1. SETTINGS & DATABASE SETUP ---
client = genai.Client(api_key=settings.API_KEY)
# เปลี่ยน password เป็นของคุณ และเปลี่ยน db เป็น etl_db
DATABASE_URL = settings.DATABASE_URL
engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()
path_to_poppler = r'C:\poppler\Release-25.12.0-0\poppler-25.12.0\Library\bin'
EXCEL_FILE_PATH = r"C:\Users\HP\coder\jubchai\etl_project\sheets_project.xlsx"
JSON_FILE_PATH = r"C:\Users\HP\coder\jubchai\etl_project\sheets_data.json"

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
    sort_order = Column(Integer, default=999)

class BankUpdatePayload(BaseModel):
    is_active: Optional[bool] = None
    company_group: Optional[str] = None
    current_balance: Optional[float] = None
    sort_order: Optional[int] = 999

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

router = APIRouter()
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

    # 2. อัปเดตข้อมูล Invoice หลัก
    for key, value in data.items():
        if key != 'id': setattr(invoice, key, value)
    
    invoice.is_processed = new_status

    # 3. จัดการวันที่เช็คผ่าน (บันทึกไว้ดูเป็นประวัติเฉยๆ)
    if old_status == False and new_status == True:
        invoice.check_passed_date = datetime.now().date()
    elif old_status == True and new_status == False:
        invoice.check_passed_date = None

    try:
        db.commit()
        print("✅ บันทึก Invoice สำเร็จ! (ไม่มีการยุ่งกับยอดเงินบัญชีธนาคาร)")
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
        - ตัวเลขรหัส "PV1385-06" หรือ อื่นๆ ที่มีรูปแบบคล้ายกัน ให้เปลี่ยนเครื่องหมายขีดกลาง (-) เป็น (/) แล้วส่งกลับ เช่น "PV1385/06" แล้วส่งกลับเป็น "PV1385/06" เพื่อให้ตรงกับเลขที่พิมพ์ใน Excel 
        - ข้อมูลนี้สำคัญมาก เพราะต้องใช้จับคู่กับคอลัมน์ 'เลขที่พิมพ์' ใน Excel

        2. **date**: ดึงวันที่จากช่อง "วันที่มีผล/วันที่หักเงิน" 

        3. **amount**: สกัด "จำนวนเงิน"
        - ส่งกลับเป็นตัวเลขทศนิยม (float) และไม่ต้องใส่เครื่องหมายคอมมา (,)

        4. **receiver_name**: สกัด "ชื่อผู้รับเงิน"

        ให้ส่งกลับเฉพาะ JSON list ของ Object เท่านั้น (ห้ามมีคำอธิบายอื่น)
        ตัวอย่างผลลัพธ์:
        [
        {"reference_no": "E86900017", "date": "2026-04-15", "amount": 23074.00, "receiver_name": "นาย สมชาย ตริยางกูรศรี"},
        {"reference_no": "PV1385/06", "date": "2026-04-01", "amount": 30000.00, "receiver_name": "นางวิภา เหลาอยู่คง"} 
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

# Backend (FastAPI)
@app.delete("/api/invoices/{invoice_id}")
def delete_invoice(invoice_id: int):
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cur = conn.cursor()
        
        # 💡 สั่งลบข้อมูลจากฐานข้อมูล
        cur.execute("DELETE FROM invoices WHERE id = %s", (invoice_id,))
        conn.commit()
        
        cur.close()
        conn.close()
        return {"message": "Deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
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

# ==========================================
# 1. API สำหรับสแกนและพรีวิว (หาคู่แต่ยังไม่วาด)
# ==========================================
@app.post("/api/preview-reconcile")
async def preview_reconcile(file: UploadFile = File(...), db: Session = Depends(get_db)):
    print(f"\n=======================================================")
    print(f">>> [START] API: /api/preview-reconcile | รับไฟล์: {file.filename}")
    
    temp_input = f"temp_pre_{file.filename}"
    doc = None
    
    try:
        with open(temp_input, "wb") as buffer:
            buffer.write(await file.read())

        doc = fitz.open(temp_input)
        bank_name = detect_bank_from_pdf(doc) 
        
        print("  > กำลังดึงข้อมูลรอตรวจสอบจาก Database...")
        db_data = get_db_transactions() 
        
        all_pdf_amounts = [] 
        doc_date = None # 🎯 ตัวแปรเก็บวันที่ของเอกสาร
        total_pages = len(doc)
        print(f"  > 📄 พบเอกสาร PDF ทั้งหมด {total_pages} หน้า")

        for page_num, page in enumerate(doc):
            print(f"\n  > --- กำลังประมวลผล หน้าที่ {page_num + 1}/{total_pages} ---")
            pix = page.get_pixmap(matrix=fitz.Matrix(3, 3))
            img_bytes = pix.tobytes("jpeg")

            # AI ตอบกลับมาเป็น Dict: {"document_date": "2026-04-21", "amounts": [...]}
            ai_result = get_pairing_preview(client, img_bytes, bank_name)
            
            # 🎯 ถ้ายังไม่มีวันที่ และ AI หาวันที่เจอ ให้เก็บไว้ใช้เลย
            if not doc_date and ai_result.get("document_date"):
                doc_date = ai_result["document_date"]

            all_pdf_amounts.extend(ai_result.get("amounts", [])) 
            
            if total_pages > 1 and page_num < total_pages - 1:
                await asyncio.sleep(1) 

        print(f"\n  > 📅 วันที่เอกสารที่ AI พบ: {doc_date}")

        print(f"\n  > 💰 ยอดเงินที่ AI สกัดได้จากทุกหน้า รวม {len(all_pdf_amounts)} รายการ:")
        print(f"  > {all_pdf_amounts}")

        # 🎯 2. ให้ Python ทำหน้าที่จับคู่กับ Database
        matches = []
        used_db_ids = set()

        print("\n  > 🧠 กำลังใช้ Python เทียบยอดเงินกับ Database...")
        for amount_str in all_pdf_amounts:
            try:
                # แปลง "58,200.00" เป็น 58200.0
                pdf_val = float(str(amount_str).replace(",", "").strip())
            except ValueError:
                continue

            for db_row in db_data:
                db_id = db_row["invoice_id"]
                db_val = float(db_row["amount_raw"]) # ยอดเงินจาก DB

                # เงื่อนไข: ยอดเงินตรงกันเป๊ะ และยังไม่ถูกดึงไปโชว์
                if pdf_val == db_val and db_id not in used_db_ids:
                    matches.append({
                        "invoice_id": db_id,
                        "pv_no": db_row["pv_no"],
                        "ac_no": db_row["ac_no"],
                        "amount_str": amount_str, 
                        "details": db_row["details"],
                        "receiver": db_row["receiver"],
                        "document_date": doc_date,
                        "print_no": db_row.get("print_no", ""), # ใส่ .get กันเหนียวเผื่อ DB ไม่มีคอลัมน์นี้
                    })
                    used_db_ids.add(db_id)
        
        print("\n  > 📋 ข้อมูลที่จับคู่สำเร็จพร้อมส่งให้ Frontend (JSON):")
        try:
            print(json.dumps(matches, indent=4, ensure_ascii=False), flush=True)
        except Exception as e:
            print(f"  > ⚠️ พิมพ์ JSON ไม่ได้: {e}")

        print(f"<<< [END] API: preview-reconcile | จับคู่สำเร็จ {len(matches)} รายการ")
        print(f"=======================================================\n")
        
        return matches

    except Exception as e:
        print(f"!!! [ERROR] API preview-reconcile พัง: {e}")
        raise HTTPException(status_code=500, detail=str(e))
        
    finally:
        # 🎯 รวบการ Cleanup มาไว้ตรงนี้ที่เดียวให้จบ!
        import gc
        
        # 1. ปิดไฟล์ PDF ก่อน
        if doc is not None:
            doc.close()
            doc = None # เคลียร์ทิ้ง
            
        # 2. บังคับ Garbage Collector ทิ้งไฟล์จาก Memory 
        gc.collect()

        # 3. ลบไฟล์ และต้องมี Try-Except กันพัง API
        if os.path.exists(temp_input): 
            try:
                os.remove(temp_input)
                print(f"  > 🗑️ ลบไฟล์ชั่วคราวสำเร็จ: {temp_input}")
            except Exception as e:
                # ถ้าลบไม่ออกจริงๆ ก็แค่เตือน แต่ API จะยังส่ง matches กลับไปให้ React ได้ปกติ!
                print(f"  > ⚠️ ลบไฟล์ไม่ได้ (WinError 32) แต่ระบบรันต่อได้: {e}")


@app.post("/api/finalize-reconcile")
async def finalize_reconcile(
    file: UploadFile = File(...), 
    items: str = Form(...), 
    db: Session = Depends(get_db)
):
    """
    Step 2: รับรายการที่ลูกค้ายืนยัน -> วาด PDF -> อัปเดต Database
    """
    print(f"\n=======================================================")
    print(f">>> [START] API: /api/finalize-reconcile | รับไฟล์: {file.filename}")
    
    try:
        selected_items = json.loads(items)
        print(f"  > จำนวนรายการที่ผู้ใช้ยืนยัน: {len(selected_items)} รายการ")
    except json.JSONDecodeError:
        print("!!! [ERROR] JSON จากหน้าเว็บส่งมาผิดฟอร์แมต")
        raise HTTPException(status_code=400, detail="รูปแบบ JSON ไม่ถูกต้อง")

    temp_input = f"temp_fin_{file.filename}"
    output_pdf = f"verified_{file.filename}"
    
    try:
        # บันทึกไฟล์ที่รับมาอีกรอบ
        with open(temp_input, "wb") as buffer:
            buffer.write(await file.read())

        # 1. วาด PDF
        print("  > 1. กำลังวาด PDF ทับรายการที่ยืนยันแล้ว...")
        # (หมายเหตุ: เช็ก Argument ของ run_reconcile ให้ตรงกับที่พี่เขียนไว้ในไฟล์แยกด้วยนะครับ)
        run_reconcile(temp_input, output_pdf, selected_items, BANK_CONFIGS, FONT_PATH)
        
        # 2. อัปเดต Database
        print("  > 2. กำลังอัปเดตสถานะใน Database...")
        updated_count = 0
        for item in selected_items:
            invoice_id = item.get('invoice_id')
            doc_date_str = item.get('document_date') # 🎯 จะได้มาเป็น String เช่น "2026-04-21"
            
            if invoice_id:
                inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
                if inv:
                    inv.is_processed = True
                    
                    # 🎯 บันทึกเป็น String (VARCHAR) ลง Database ตรงๆ
                    if doc_date_str:
                        inv.check_passed_date = str(doc_date_str)
                    else:
                        # กันเหนียว: ถ้าหาใน PDF ไม่เจอ ให้ใช้วันที่ปัจจุบันแปลงเป็น String "YYYY-MM-DD"
                        inv.check_passed_date = datetime.now().strftime("%Y-%m-%d")
                        
                    updated_count += 1
                    
        db.commit()
        print(f"  > อัปเดต Database สำเร็จจำนวน {updated_count} รายการ")

        print(f"<<< [END] API: finalize-reconcile | กำลังส่งไฟล์ {output_pdf} กลับไปให้ผู้ใช้")
        print(f"=======================================================\n")
        
        return FileResponse(output_pdf, media_type='application/pdf', filename=output_pdf)

    except Exception as e:
        # ⚠️ สำคัญมาก: ถ้าวาด PDF พัง หรืออัปเดต DB ไม่ครบ ต้อง Rollback ย้อนคืนข้อมูลทั้งหมด
        db.rollback() 
        print(f"!!! [ERROR] API finalize-reconcile พัง (ทำการ Rollback DB แล้ว): {e}")
        raise HTTPException(status_code=500, detail=f"เกิดข้อผิดพลาด: {str(e)}")
        
    finally:
        # ลบไฟล์ชั่วคราว
        if os.path.exists(temp_input): 
            os.remove(temp_input)
            print(f"  > ลบไฟล์ชั่วคราวฝั่ง Input: {temp_input}")
            
        # หมายเหตุ: เราจะไม่ลบ output_pdf ตรงนี้ เพราะ FileResponse ต้องใช้ไฟล์นี้เพื่อส่งกลับไปให้หน้าเว็บ
        # (หากต้องการลบอัตโนมัติหลังส่งไฟล์เสร็จ ต้องใช้ BackgroundTasks ของ FastAPI ครับ)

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

    
@app.get("/api/export-cashflow-table")
def export_cashflow_table(db: Session = Depends(get_db)):
    try:
        # 1. เตรียมข้อมูลวันที่
        today = datetime.now().date()
        day_minus_1 = today - timedelta(days=1)
        day_minus_2 = today - timedelta(days=2)
        
        # ช่วงวันที่สำหรับจ่ายเงิน (วันนี้ + อีก 9 วันข้างหน้า = 10 วัน)
        dues_dates = [today + timedelta(days=i) for i in range(10)]
        
        thai_months = ["", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
        def format_thai(d): return f"{d.day} {thai_months[d.month]} {str(d.year)[-2:]}"

        # 🎯 ชื่อคอลัมน์
        col_t2 = format_thai(day_minus_2)
        col_t1 = format_thai(day_minus_1)
        col_today_bal = format_thai(today) + " " # ใส่ Space กัน Key ซ้ำ
        
        col_dues = [format_thai(d) for d in dues_dates]
        cols = ["Bank Account", col_t2, col_t1, col_today_bal] + col_dues + ["Balance"]
        
        # 🎯 ดึงบิลที่รอชำระ
        pending_invoices = db.query(Invoice).filter(Invoice.is_processed == False).all()
        
        # --- 🎯 2. ส่วนการจัดการลำดับ (Custom Sorting) ---
        company_order = [
            'ไทยยนต์', 'ไทยยนต์ทรัค', 'T.T.COM', 'ไทยยนต์ ออโต้โมทีฟ',
            'มิตซู', 'บ.ทีเพ้นท์', 'ทีทีแอ็ต', 'ที.ปิโตรเลียม',
            'ยอดทะลุเป้าคอฟฟี่', 'ขอนแก่น', 'ในเครือ'
        ]
        group_priority = {name: i for i, name in enumerate(company_order)}

        # ดึงเฉพาะบัญชีที่เปิดใช้งานอยู่
        banks = db.query(BankAccountDB).filter(BankAccountDB.is_active == True).all() 

        # ลอจิกการ Sort: เรียงกลุ่มตามลิสต์ -> เรียงตาม sort_order -> เรียงตามเลขบัญชี
        def sort_logic(bank):
            grp = bank.company_group or "อื่นๆ"
            group_rank = group_priority.get(grp, 999)
            order_rank = bank.sort_order if bank.sort_order is not None else 999
            return (group_rank, order_rank, str(bank.account_no))

        banks.sort(key=sort_logic)
        # ----------------------------------------------

        data_list = []
        current_group = None
        group_totals = {c: 0 for c in cols if c != "Bank Account"}
        grand_totals = {c: 0 for c in cols if c != "Bank Account"}

        def add_subtotal(group_name, totals):
            row = {"Bank Account": f"รวม {group_name}"}
            for k, v in totals.items(): row[k] = v
            data_list.append(row)

        for bank in banks:
            grp = bank.company_group or "อื่นๆ"
            if current_group != grp:
                if current_group is not None: add_subtotal(current_group, group_totals)
                current_group = grp
                for k in group_totals: group_totals[k] = 0

            clean_bank_acc = str(bank.account_no).strip()
            
            # --- 🎯 3. ดึงข้อมูลยอดเงินคงเหลือ ---
            latest_tx = db.query(BankTransactionDB)\
                .filter(BankTransactionDB.account_no == clean_bank_acc)\
                .order_by(desc(BankTransactionDB.transaction_date), desc(BankTransactionDB.id))\
                .first()
            val_current = latest_tx.balance_after if latest_tx else 0.0

            eod_t1 = datetime.combine(day_minus_1, time.max)
            eod_t2 = datetime.combine(day_minus_2, time.max)
            
            bal_t1_tx = db.query(BankTransactionDB)\
                .filter(BankTransactionDB.account_no == clean_bank_acc, BankTransactionDB.transaction_date <= eod_t1)\
                .order_by(desc(BankTransactionDB.transaction_date), desc(BankTransactionDB.id))\
                .first()
            
            bal_t2_tx = db.query(BankTransactionDB)\
                .filter(BankTransactionDB.account_no == clean_bank_acc, BankTransactionDB.transaction_date <= eod_t2)\
                .order_by(desc(BankTransactionDB.transaction_date), desc(BankTransactionDB.id))\
                .first()
            
            val_t1 = bal_t1_tx.balance_after if bal_t1_tx else 0.0
            val_t2 = bal_t2_tx.balance_after if bal_t2_tx else 0.0

            row = {
                "Bank Account": f"{clean_bank_acc}",
                col_t2: val_t2,
                col_t1: val_t1,
                col_today_bal: val_current 
            }

            for k in [col_t2, col_t1, col_today_bal]:
                group_totals[k] += row[k]
                grand_totals[k] += row[k]

            running_balance = val_current 
            
            # --- 🎯 4. คำนวณยอดจ่ายเงินรายวัน (Dues) ---
            today_str = today.strftime('%Y-%m-%d')
            dues_today_amt = sum(inv.amount for inv in pending_invoices if str(inv.ac_no).strip() == clean_bank_acc and str(inv.pay_date).strip() <= today_str)
            
            # เก็บเป็นค่าลบเหมือนเดิมครับ 
            val_today_dues = -dues_today_amt if dues_today_amt > 0 else 0
            row[col_dues[0]] = val_today_dues
            group_totals[col_dues[0]] += val_today_dues
            grand_totals[col_dues[0]] += val_today_dues
            running_balance += val_today_dues 

            for d, col_name in zip(dues_dates[1:], col_dues[1:]):
                d_str = d.strftime('%Y-%m-%d')
                day_amt = sum(inv.amount for inv in pending_invoices if str(inv.ac_no).strip() == clean_bank_acc and str(inv.pay_date).strip() == d_str)
                
                # เก็บเป็นค่าลบเหมือนเดิม
                val = -day_amt if day_amt > 0 else 0
                row[col_name] = val
                group_totals[col_name] += val
                grand_totals[col_name] += val
                running_balance += val
                    
            row["Balance"] = running_balance
            group_totals["Balance"] += running_balance
            grand_totals["Balance"] += running_balance
            data_list.append(row)

        if current_group is not None: add_subtotal(current_group, group_totals)
        
        row_grand = {"Bank Account": "รวม ทั้งหมด"}
        for k, v in grand_totals.items(): row_grand[k] = v
        data_list.append(row_grand)

        # 5. สร้างและตกแต่ง Excel
        df = pd.DataFrame(data_list)
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='Cashflow')
            ws = writer.sheets['Cashflow']
            
            f_bold = Font(name='Tahoma', size=10, bold=True)
            f_normal = Font(name='Tahoma', size=10)
            fill_header = PatternFill(start_color="F2F2F2", end_color="F2F2F2", fill_type="solid")
            fill_today_bal = PatternFill(start_color="FCE4D6", end_color="FCE4D6", fill_type="solid")
            fill_sub = PatternFill(start_color="FFF2CC", end_color="FFF2CC", fill_type="solid")
            fill_grand = PatternFill(start_color="F4B084", end_color="F4B084", fill_type="solid")
            border = Border(left=Side(style='thin'), right=Side(style='thin'), top=Side(style='thin'), bottom=Side(style='thin'))

            # 🎯 Format ที่ซ่อนเครื่องหมายลบ
            fmt_normal = '#,##0;#,##0;"-"'        # สีดำ (ยอดเงินยังพอ)
            fmt_alert = '#,##0;[Red]#,##0;"-"'   # สีแดง (เงินช็อตแล้ว!)
            fmt_balance = '#,##0;[Red]-#,##0;"-"' # ช่อง Balance โชว์ลบแดงปกติ

            for c_idx, cell in enumerate(ws[1]):
                cell.value = str(cell.value).strip() 
                cell.font, cell.border, cell.alignment = f_bold, border, Alignment(horizontal='center')
                if c_idx == 3: cell.fill = fill_today_bal
                else: cell.fill = fill_header

            ws.column_dimensions['A'].width = 45
            for i in range(2, len(df.columns) + 1):
                ws.column_dimensions[get_column_letter(i)].width = 13

            balance_col_idx = df.columns.get_loc("Balance")
            today_bal_idx = 3 # คอลัมน์ที่ 3 (Index 3) คือยอดเงินตั้งต้นของวันนี้

            for r_idx, row_cells in enumerate(ws.iter_rows(min_row=2), start=2):
                name = str(row_cells[0].value)
                is_sub = name.startswith("รวม ") and "ทั้งหมด" not in name
                is_grand = name == "รวม ทั้งหมด"

                # 🧠 อ่านยอดเงินตั้งต้นของบัญชีนี้ (จากคอลัมน์ col_today_bal)
                try:
                    current_running_bal = float(row_cells[today_bal_idx].value or 0)
                except (ValueError, TypeError):
                    current_running_bal = 0.0

                for c_idx, cell in enumerate(row_cells):
                    cell.border = border
                    cell.alignment = Alignment(horizontal='left' if c_idx == 0 else 'right')
                    
                    if c_idx > 0: 
                        # ถ้าเป็นคอลัมน์ช่วง "รายจ่ายรายวัน" (Dues)
                        if today_bal_idx < c_idx < balance_col_idx:
                            val = 0.0
                            try:
                                val = float(cell.value or 0)
                            except (ValueError, TypeError):
                                pass
                            
                            # จำลองการหักเงินไปเรื่อยๆ ในแต่ละวัน
                            current_running_bal += val # (val เป็นยอดติดลบ)
                            
                            # 🎯 ตัดสินใจให้สี: ถ้าหักแล้วเงินเก็บติดลบ ให้เป็นสีแดงทันที
                            if current_running_bal < 0:
                                cell.number_format = fmt_alert
                            else:
                                cell.number_format = fmt_normal
                                
                        elif c_idx == balance_col_idx:
                            cell.number_format = fmt_balance # ช่อง Balance สรุป
                        else:
                            cell.number_format = fmt_balance # ช่องเงินตั้งต้น

                    # จัดการสีพื้นหลังของแถวรวม (Subtotal / Grandtotal)
                    if is_grand: cell.font, cell.fill = f_bold, fill_grand
                    elif is_sub: cell.font, cell.fill = f_bold, fill_sub
                    else:
                        cell.font = f_normal
                        if c_idx == today_bal_idx: cell.fill = fill_today_bal

        output.seek(0)
        return StreamingResponse(output, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=CashFlow_Report_{today}.xlsx"})
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
    

@app.get("/api/export-invoices")
def export_main_transactions(month: str = Query(None), db: Session = Depends(get_db)):
    
    query = db.query(Invoice)
    
    if month:
        target_year, target_month = month.split("-")
        # 💡 ใช้ check_passed_date ในการ Filter ตามคำขอ
        query = query.filter(
            extract('year', cast(Invoice.check_passed_date, Date)) == int(target_year),
            extract('month', cast(Invoice.check_passed_date, Date)) == int(target_month)
        )
    
    # เรียงลำดับตามวันที่ผ่านเช็คล่าสุด
    transactions = query.order_by(Invoice.check_passed_date.desc()).all()

    export_columns = {
        "actual_pay_date": "วันที่จ่าย",
        "pay_date": "วันที่สั่งจ่าย",
        "ac_no": "เลขที่บัญชี",
        "print_no" : "เลขที่พิมพ์",
        "pv_no": "เลขที่ PV",
        "details": "รายละเอียด",
        "receiver": "ผู้รับเงิน",
        "amount": "จำนวนเงิน",
        "check_passed_date": "วันที่ผ่านเช็ค",
        "is_processed": "สถานะการจัดการ"
    }
    
    wb = Workbook()
    ws = wb.active
    ws.title = "Invoices Report"

    # 💡 2. ตั้งค่าหัวตาราง (สีเขียวแก่ตามสั่ง)
    dark_green_fill = PatternFill(start_color="064E3B", end_color="064E3B", fill_type="solid")
    white_font = Font(color="FFFFFF", bold=True)

    for col_num, (field, display_name) in enumerate(export_columns.items(), 1):
        cell = ws.cell(row=1, column=col_num, value=display_name)
        cell.fill = dark_green_fill
        cell.font = white_font
        cell.alignment = Alignment(horizontal="center")
        ws.column_dimensions[cell.column_letter].width = 20

    # 💡 3. วนลูปใส่ข้อมูลและแปลงค่า (Date Format & Tick Mark)
    for row_num, tx in enumerate(transactions, 2):
        for col_num, (field, _) in enumerate(export_columns.items(), 1):
            value = getattr(tx, field)
            
            # 🎯 1. จัดการคอลัมน์วันที่ (เพิ่ม actual_pay_date เข้าไปใน List)
            # เช็ค field ที่ต้องการแปลงวันที่ทั้งหมด
            date_fields = ["actual_pay_date", "pay_date", "check_passed_date"]
            if field in date_fields and value:
                try:
                    # พยายามแปลงจาก String yyyy-mm-dd
                    date_obj = datetime.strptime(str(value).split(' ')[0], "%Y-%m-%d")
                    value = date_obj.strftime("%d/%m/%Y")
                except Exception:
                    value = str(value)

            elif field == "print_no":
                # แปลงเป็น string เพื่อเช็คค่า " -2 " หรือ " -2.0 " หรือ "None"
                str_val = str(value).strip()
                
                if not value or str_val == "-2" or str_val == "-2.0" or str_val == "None":
                    value = ""
                else:
                    # ถ้าไม่ใช่ -2 ให้ลองแปลงเป็นตัวเลขเพื่อความสวยงามใน Excel
                    try:
                        # ถ้าเป็นตัวเลขที่น้อยกว่า 0 ก็ให้เป็นค่าว่างด้วย
                        if float(str_val) < 0:
                            value = ""
                    except ValueError:
                        pass

            # 🎯 3. แปลง Boolean เป็นติ๊กถูก
            elif field == "is_processed" or isinstance(value, bool):
                value = "✔" if value else "" 
            
            # ใส่ค่าลง Cell
            cell = ws.cell(row=row_num, column=col_num, value=value)

            # 🎯 4. จัดการจำนวนเงิน
            if field == "amount" and value:
                try:
                    cell.value = float(value)
                    cell.number_format = '#,##0.00'
                except:
                    pass
            
            # จัดกึ่งกลางสำหรับติ๊กถูก
            if value == "✔":
                cell.alignment = Alignment(horizontal="center")
                cell.font = Font(color="10B981", bold=True)

    # 💡 4. ส่งไฟล์กลับ
    stream = BytesIO()
    wb.save(stream)
    stream.seek(0)
    
    filename = f"Invoices_Full_Export_{month}.xlsx" if month else "Invoices_Full_Export_All.xlsx"
    return Response(
        content=stream.read(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )





# 🟢 1. [GET] ดึงข้อมูลบัญชีทั้งหมด + ยอดเงินย้อนหลัง
# ==========================================
@app.get("/api/banks")
def get_banks(db: Session = Depends(get_db)):
    print("\n🚀 [GET] หน้าบ้านกำลังขอข้อมูลบัญชีทั้งหมด...")
    try:
        banks = db.query(BankAccountDB).all()
        
        today = datetime.now().date()
        yesterday = today - timedelta(days=1)
        two_days_ago = today - timedelta(days=2)

        result = []
        for bank in banks:
            # ยอดปัจจุบัน (ล่าสุด)
            latest_tx = db.query(BankTransactionDB)\
                .filter(BankTransactionDB.account_no == bank.account_no)\
                .order_by(desc(BankTransactionDB.transaction_date), desc(BankTransactionDB.id))\
                .first()
            current_balance = latest_tx.balance_after if latest_tx else 0.0

            # ยอด 1 วันก่อน
            tx_1day = db.query(BankTransactionDB)\
                .filter(BankTransactionDB.account_no == bank.account_no, 
                        cast(BankTransactionDB.transaction_date, Date) <= yesterday)\
                .order_by(desc(BankTransactionDB.transaction_date), desc(BankTransactionDB.id))\
                .first()
            bal_1day = tx_1day.balance_after if tx_1day else 0.0

            # ยอด 2 วันก่อน
            tx_2days = db.query(BankTransactionDB)\
                .filter(BankTransactionDB.account_no == bank.account_no, 
                        cast(BankTransactionDB.transaction_date, Date) <= two_days_ago)\
                .order_by(desc(BankTransactionDB.transaction_date), desc(BankTransactionDB.id))\
                .first()
            bal_2days = tx_2days.balance_after if tx_2days else 0.0

            result.append({
                "id": bank.id,
                "account_no": bank.account_no,
                "account_name": bank.account_name,
                "company_group": bank.company_group,
                "is_active": bank.is_active,
                "current_balance": current_balance,
                "balance1DayAgo": bal_1day,
                "balance2DaysAgo": bal_2days,
                "sort_order": bank.sort_order
            })
            
        print(f"✅ ส่งข้อมูลให้หน้าบ้านแล้ว {len(result)} บัญชี")
        return result
    except Exception as e:
        print(f"❌ Error ใน GET /api/banks: {str(e)}")
        return []


# ==========================================
# 🟡 2. [PUT/PATCH] อัปเดตบัญชี (รวมร่าง แก้สถานะ + แก้ยอดเงิน)
# ==========================================
@app.put("/api/banks/{bank_id}")
@app.patch("/api/banks/{bank_id}")
def update_bank(bank_id: str, payload: BankUpdatePayload, db: Session = Depends(get_db)):
    print(f"\n🔥 [UPDATE HIT] กำลังแก้ไข ID/Account: {bank_id} | ข้อมูลที่ส่งมา: {payload}")
    try:
        # ค้นหาบัญชี (รองรับทั้งส่ง id มา หรือส่งเลขบัญชีมา)
        bank = db.query(BankAccountDB).filter(
            (BankAccountDB.account_no == bank_id) | (cast(BankAccountDB.id, String) == str(bank_id))
        ).first()
        
        if not bank:
            raise HTTPException(status_code=404, detail="ไม่พบบัญชีนี้ในระบบ")

        # อัปเดตสถานะ (สวิตช์เปิด/ปิด)
        if payload.is_active is not None:
            bank.is_active = payload.is_active
            print(f"✅ แก้สถานะเป็น: {bank.is_active}")
            
        # อัปเดตกลุ่มบริษัท
        if payload.company_group is not None:
            bank.company_group = payload.company_group
            print(f"✅ แก้กลุ่มบริษัทเป็น: {bank.company_group}")
            
        # 🎯 อัปเดตยอดเงินประจำวัน (จดลง Transaction)
        if payload.current_balance is not None:
            new_tx = BankTransactionDB(
                account_no=bank.account_no,
                amount_in=0.0,
                amount_out=0.0,
                balance_after=payload.current_balance, 
                reference_id="MANUAL-UPDATE",
                note="นักบัญชีปรับปรุงยอดประจำวัน"
            )
            db.add(new_tx)
            print(f"✅ บันทึกยอดเงินใหม่: {payload.current_balance} เข้าตาราง Transaction แล้ว")

        db.commit()
        return {"status": "success", "message": "อัปเดตข้อมูลสำเร็จ!"}

    except Exception as e:
        db.rollback()
        print(f"❌ [UPDATE ERROR]: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


# ==========================================
# 🔵 3. [POST] สร้างบัญชีใหม่
# ==========================================
@app.post("/api/banks")
def create_bank(payload: dict, db: Session = Depends(get_db)):
    print(f"\n➕ [POST] กำลังสร้างบัญชีใหม่: {payload}")
    
    existing_bank = db.query(BankAccountDB).filter(BankAccountDB.account_no == payload.get("account_no")).first()
    if existing_bank:
        print("❌ สร้างไม่ได้: เลขบัญชีซ้ำ!")
        raise HTTPException(status_code=400, detail="เลขบัญชีนี้มีอยู่ในระบบแล้ว!")

    new_bank = BankAccountDB(
        account_no=payload.get("account_no"),
        account_name=payload.get("account_name"),
        company_group=payload.get("company_group", "ไม่ระบุกลุ่ม"),
        is_active=True 
    )
    
    try:
        db.add(new_bank)
        db.flush() # ขอ ID จาก DB ก่อนเอาไปใช้ต่อ
        
        # 🎯 สร้างยอดตั้งต้น 0 บาท ลงใน Transaction ทันทีที่เปิดบัญชี
        initial_tx = BankTransactionDB(
            account_no=new_bank.account_no,
            balance_after=0.0,
            reference_id="OPEN-ACCOUNT",
            note="เปิดบัญชีใหม่"
        )
        db.add(initial_tx)
        
        db.commit()
        db.refresh(new_bank)
        print(f"✅ สร้างบัญชีสำเร็จ! ID ใหม่คือ: {new_bank.id}")
        return new_bank
    except Exception as e:
        db.rollback()
        print(f"❌ Database Error: {str(e)}")
        raise HTTPException(status_code=500, detail="เกิดข้อผิดพลาดในการบันทึกข้อมูล")


# ==========================================
# 🔴 4. [DELETE] ลบบัญชี
# ==========================================
@app.delete("/api/banks/{bank_id}")
def delete_bank(bank_id: int, db: Session = Depends(get_db)):
    print(f"\n🗑️ [DELETE HIT] กำลังพยายามลบบัญชี ID: {bank_id}")
    try:
        bank = db.query(BankAccountDB).filter(BankAccountDB.id == bank_id).first()
        if not bank:
            raise HTTPException(status_code=404, detail="ไม่พบบัญชีนี้ในระบบ")
        
        db.delete(bank)
        db.commit()
        print("✅ ลบบัญชีสำเร็จ!")
        return {"status": "success", "message": "ลบข้อมูลบัญชีเรียบร้อยแล้ว"}
        
    except IntegrityError as e:
        db.rollback()
        print("❌ ลบไม่ได้: ติด Foreign Key")
        raise HTTPException(
            status_code=400, 
            detail="ไม่สามารถลบได้! มีประวัติรายการผูกอยู่ แนะนำให้ปิดใช้งาน (สวิตช์สีแดง) แทนครับ"
        )
    except Exception as e:
        db.rollback()
        print(f"❌ [DELETE ERROR]: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))




def transform_fortune_to_df(sheet_data_2d):
    """ แปลงข้อมูล 2D Array จาก FortuneSheet ('data') เป็น DataFrame """
    if not sheet_data_2d:
        return pd.DataFrame()
        
    matrix = []
    for row in sheet_data_2d:
        if row is None: # ดักจับกรณีแถวว่าง
            continue
            
        row_data = []
        for cell in row:
            if isinstance(cell, dict):
                # FortuneSheet จะเก็บข้อความที่แสดงผลไว้ใน 'm' และค่าจริงๆ ใน 'v'
                val = cell.get('m') if cell.get('m') is not None else cell.get('v')
                row_data.append(val if val is not None else "")
            else:
                # กรณีเซลล์ว่าง (มักจะเป็น null)
                row_data.append(cell if cell is not None else "")
        matrix.append(row_data)
        
    return pd.DataFrame(matrix)

@app.get("/api/get-excel")
async def get_excel():
    if os.path.exists(JSON_FILE_PATH):
        with open(JSON_FILE_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    # ถ้าไม่มีไฟล์ ให้ส่งโครงสร้างเริ่มต้นไป
    return [{"name": "Sheet1", "status": 1, "order": 0, "celldata": []}]

@app.post("/api/save-excel")
async def save_excel(data_payload: list = Body(...)):
    # 🎯 เช็คว่าข้อมูลที่ส่งมาต้องไม่ว่างเปล่า
    if not data_payload or len(data_payload) == 0:
        return {"status": "error", "message": "ได้รับข้อมูลว่างเปล่า ยกเลิกการบันทึก"}

    try:
        # 1. บันทึกเป็น JSON เผื่อใช้เป็น Raw Data
        with open(JSON_FILE_PATH, "w", encoding="utf-8") as f:
            json.dump(data_payload, f, ensure_ascii=False, indent=4)

        # 2. แปลงลง Excel (ถ้ายังจำเป็นต้องใช้)
        with pd.ExcelWriter(EXCEL_FILE_PATH, engine='openpyxl') as writer:
            for sheet in data_payload:
                sheet_name = sheet.get('name', 'Sheet1')
                
                # 🚨 จุดเปลี่ยนสำคัญ: ดึงคีย์ 'data' แทน 'celldata'
                data_2d = sheet.get('data', []) 
                
                # แปลงร่างเป็น DataFrame
                df = transform_fortune_to_df(data_2d)
                
                # บันทึกลงชีท
                if not df.empty:
                    df.to_excel(writer, sheet_name=sheet_name, index=False, header=False)
                else:
                    # ถ้าชีทว่าง ก็สร้างชีทเปล่าๆ ไว้
                    pd.DataFrame().to_excel(writer, sheet_name=sheet_name)

        return {"status": "success"}
    except Exception as e:
        import traceback
        print(traceback.format_exc()) # ปริ้นท์ Error ดูใน Console ของ FastAPI
        return {"status": "error", "message": str(e)}

@app.get("/api/open-native-excel")
async def open_native_excel():
    try:
        # ระบุ Path ไฟล์ Excel ของพี่ (สมมติว่าชื่อ sheets_project.xlsx และอยู่ในโฟลเดอร์เดียวกัน)
        file_path = os.path.abspath("sheets_project.xlsx") 
        
        # 🎯 ใช้ sys.platform เพื่อเช็คระบบปฏิบัติการ
        if sys.platform.startswith('darwin'):       # macOS
            subprocess.call(('open', file_path))
        elif sys.platform.startswith('win'):        # Windows
            os.startfile(file_path)
        else:                                       # linux
            subprocess.call(('xdg-open', file_path))
            
        return {"status": "success", "message": "เปิด Excel สำเร็จแล้ว ไปแก้ไฟล์ได้เลย!"}
    except Exception as e:
        import traceback
        print(traceback.format_exc()) # ปริ้นท์ Error แบบเต็มๆ ใน Console เผื่อติดตรงอื่น
        return {"status": "error", "message": str(e)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
    


