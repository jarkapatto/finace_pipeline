from datetime import datetime
import os
import json
import time
import shutil
import pytesseract
import pdfplumber
import pandas as pd
from pdf2image import convert_from_path
from groq import Groq
from openpyxl import load_workbook
import google.generativeai as genai

genai.configure(api_key='AIzaSyAf7tq_Y3GlzKYl4VlvFJBynYBkJWfI4XA')
EXCEL_FILE = "cheque EDIT 7 update (บันทึกอัตโนมัติ).1.xlsx"
SHEET_NAME = "เช็คออก"  


# สร้างโฟลเดอร์ถ้ายังไม่มี
for folder in ['01_Inbox', '02_Processing', '03_Done', '04_Error']:
    os.makedirs(folder, exist_ok=True)

def get_text_from_any_pdf(file_path):
    """สกัดข้อความจาก PDF (รองรับทั้ง Text และ Image)"""
    with pdfplumber.open(file_path) as pdf:
        text = "".join([page.extract_text() or "" for page in pdf.pages])
    
    if len(text.strip()) < 20:
        print(f"--- ไฟล์ {file_path} เป็นภาพ กำลังใช้ OCR ---")
        # หากแจ้งว่าหา poppler ไม่เจอ ให้ระบุ poppler_path=r'C:/poppler/bin'
        images = convert_from_path(file_path) 
        text = "".join([pytesseract.image_to_string(img, lang='tha+eng') for img in images])
    
    return text.encode('utf-8', 'ignore').decode('utf-8')

def parse_data_with_gemini_vision(file_path):
    try:
        # 1. แปลง PDF เป็นรูปภาพ (อย่าลืมเช็ค poppler นะครับ)
        path_to_poppler = r'C:\poppler-25.12.0\Library\bin'

        images = convert_from_path(file_path, first_page=1, last_page=1, poppler_path=path_to_poppler)
        img = images[0]
        
        # 2. ลองเปลี่ยนชื่อโมเดลเป็นตัวล่าสุด
        model = genai.GenerativeModel(model_name='gemini-3.1-flash-lite-preview')
        
        prompt = """
        Analyze this invoice image and extract data as JSON:
        1. **pv (เลขที่พิมพ์):** - ให้ดึงเฉพาะเลขที่อยู่ 'มุมขวาบนสุด' ของเอกสารเท่านั้น (เช่น BR6900131)
        - ห้ามดึงเลขที่จากตารางรายการเด็ดขาด

        2. **pay_date (วันที่สั่งจ่าย):** - ให้ดึงวันที่ที่อยู่คู่กับ pv ในโซน 'มุมขวาบนสุด' เท่านั้น

        3. **company_name:** (ผู้รับเช็ค) - นี่คือส่วนที่สำคัญที่สุด: ให้มองหาชื่อบริษัทหรือชื่อบัญชีที่อยู่ 'โซนซ้ายล่างสุด' ของเอกสาร
        - มักจะอยู่ใกล้กับคำว่า 'หมายเหตุ', 'ชื่อบัญชี', หรือ 'เลขที่บัญชี'
        - ตัวอย่าง: ในไฟล์ BR ให้ข้ามชื่อที่หัวกระดาษ และไปดึงชื่อ 'บจก. อินแกรมไมโคร (ประเทศไทย) ขอนแก่น' ที่อยู่ด้านซ้ายล่างมาแทน

        4. **total_amount (จำนวนเงิน):** - ยอดเงินรวมสุทธิ (Grand Total) ที่เป็นตัวเลข float เท่านั้น

        5. **actual_pay_date (วันที่จ่าย):** - ให้มองหาในตารางรายการ 
        - ดึงวันที่ที่อยู่ 'บรรทัดล่างสุด' หรือ 'ท้ายสุด' 'ในตาราง' (มักเป็นวันที่ทำรายการจริง เช่น 06/01/69 หรือ 07/01/69)
    
        6. **details:** (รายละเอียด) - ดึงข้อความที่อยู่หลังคำว่า 'หมายเหตุ' หรือ 'คำอธิบาย' ที่อยู่เหนือตารางรายการ
        - หากไม่เจอ ให้ใช้ชื่อบริษัทผู้รับเงินที่อยู่โซนซ้ายล่าง
        
        7. **ac_no (A/C no(account)):** - มองหาชื่อธนาคารคู่กับเลขบัญชี 'ในตาราง' ที่มีวันที่จ่ายจริง (actual_pay_date) อยู่ในบรรทัดเดียวกัน
        - มักจะอยู่แถวเดียวกับวันที่จ่ายจริง (actual_pay_date) ที่อยู่บรรทัดล่างสุดของตารางรายการ
        - ให้ดึงชื่อบัญชีธนาคารและเลขบัญชีมารวมกัน เช่น "KBank 123-4-56789-0"
    
        """
        
        # 3. ระบุพารามิเตอร์ให้ชัดเจน
        response = model.generate_content(
            contents=[prompt, img],
            generation_config={"response_mime_type": "application/json"}
        )
        
        return json.loads(response.text)
    except Exception as e:
        # คืนค่า Error กลับไปเพื่อให้ระบบรู้ว่าไม่สำเร็จ
        return {"error": str(e)}
    
def format_to_excel_date(date_str):
    """
    แปลงวันที่จาก AI ให้เป็น Python Datetime (ค.ศ.) 
    เพื่อส่งให้ Excel ไปแสดงผลเป็น พ.ศ. ผ่าน Format
    """
    if not date_str or date_str == "-":
        return None

    # ล้างข้อมูลเบื้องต้น
    date_clean = str(date_str).strip().replace("-", "/")
    
    try:
        parts = date_clean.split("/")
        if len(parts) == 3:
            day = int(parts[0])    # ตัดเลข 0 นำหน้า
            month = int(parts[1])  # ตัดเลข 0 นำหน้า
            year_val = parts[2]
            
            # ตรวจสอบและจัดการปีให้เป็น ค.ศ. (AD)
            if len(year_val) == 2:
                # ถ้ามาเป็น '69' (พ.ศ.) ให้มองเป็น 2026 (ค.ศ.)
                year = 2000 + int(year_val) - 43 
            else:
                year = int(year_val)
                # ถ้าปีที่ได้มาเป็น พ.ศ. (เช่น 2569) ให้ลบออกเหลือ ค.ศ. (2026)
                if year > 2400:
                    year -= 543
            
            # ส่งกลับเป็นค่าวันที่มาตรฐาน (ค.ศ.)
            return datetime(year, month, day)
            
    except Exception as e:
        print(f"⚠️ พยายามแปลงวันที่ {date_str} แต่เกิดข้อผิดพลาด: {e}")
        return date_str

def append_to_bank_account(data):
    if not data or "error" in data:
        return

    try:
        book = load_workbook(EXCEL_FILE)
        sheet = book[SHEET_NAME] if SHEET_NAME in book.sheetnames else book.active 
        
        # หาแถวว่าง
        target_row = 2
        for row in range(2, sheet.max_row + 10): 
            if sheet.cell(row=row, column=1).value is None and \
               sheet.cell(row=row, column=5).value is None:
                target_row = row
                break
        
        # --- แปลงค่าเป็นวันที่ก่อนบันทึก ---
        # แปลงวันที่ให้เป็นปี พ.ศ.
        actual_pay_dt = format_to_excel_date(data.get('actual_pay_date'))
        pay_dt = format_to_excel_date(data.get('pay_date'))

        cell_a = sheet.cell(row=target_row, column=1)
        cell_b = sheet.cell(row=target_row, column=2)
        
        # ใส่ค่าที่เป็น Date Object ลงไป
        cell_a.value = actual_pay_dt
        cell_b.value = pay_dt

        # --- 2. ตั้งค่า Format เป็น ไทย เดือนย่อ ปี 2 หลัก (เช่น 30 มี.ค. 69) ---
        # [$-th-TH,804] คือ Locale ไทย + ปฏิทินพุทธศักราช
        # d mmm yy คือ วันที่(ไม่เติม0) เดือนย่อ ปี2หลัก
        thai_format = 'm/d/yyyy'
        
        cell_a.number_format = thai_format
        cell_b.number_format = thai_format
        sheet.cell(row=target_row, column=3).value = data.get('ac_no', '-')
        sheet.cell(row=target_row, column=4).value = data.get('print_no', '-')
        sheet.cell(row=target_row, column=5).value = data.get('pv', '-')
        sheet.cell(row=target_row, column=6).value = data.get('details', '-')
        sheet.cell(row=target_row, column=7).value = data.get('company_name', '-')
        sheet.cell(row=target_row, column=8).value = data.get('total_amount', 0)
        sheet.cell(row=target_row, column=9).value = "-" 
        sheet.cell(row=target_row, column=10).value = False 
        
        book.save(EXCEL_FILE)
        print(f"✅ บันทึกวันที่แบบ Date Object ลงแถวที่ {target_row}")
    except Exception as e:
        print(f"❌ Error ในการบันทึก Excel: {e}")
# --- ส่วนการรัน Pipeline ตลอดเวลา ---

if __name__ == "__main__":
    print("🚀 ระบบ Pipeline (Background Mode) เริ่มทำงาน...")
    print("กรุณาลากไฟล์ PDF ใส่โฟลเดอร์ 01_Inbox")

    while True:
        # หาไฟล์ใน Inbox
        files = [f for f in os.listdir('01_Inbox') if f.lower().endswith('.pdf')]
        
        for filename in files:
            inbox_path = os.path.join('01_Inbox', filename)
            proc_path = os.path.join('02_Processing', filename)
            
            try:
                shutil.move(inbox_path, proc_path)
                print(f"🔄 กำลังประมวลผล: {filename}")
                
                extracted_data = parse_data_with_gemini_vision(proc_path)
                
                # เช็คว่ามี error ใน dict หรือไม่
                if extracted_data and "error" not in extracted_data:
                    append_to_bank_account(extracted_data)
                    shutil.move(proc_path, os.path.join('03_Done', filename))
                    print(f"✅ บันทึกสำเร็จ: {filename}")
                else:
                    # ถ้า AI พ่น Error ออกมา ให้ย้ายไปโฟลเดอร์ Error แทน!
                    print(f"❌ AI Error: {extracted_data.get('error')}")
                    shutil.move(proc_path, os.path.join('04_Error', filename))
                    
            except Exception as e:
                print(f"❌ ระบบขัดข้อง: {e}")
                if os.path.exists(proc_path):
                    shutil.move(proc_path, os.path.join('04_Error', filename))

        # ตรวจสอบ Inbox ทุกๆ 5 วินาที
        time.sleep(5)


def parse_statement_with_gemini(file_path):
    """ฟังก์ชันสแกน Statement เพื่อดึงรายการจ่ายเงินทั้งหมด"""
    try:
        # ใช้ Path Poppler เดิมของคุณ
        path_to_poppler = r'C:\poppler-25.12.0\Library\bin' 
        
        # แปลงทุกหน้าของ Statement เป็นรูปภาพ
        images = convert_from_path(file_path, poppler_path=path_to_poppler)
        
        model = genai.GenerativeModel(model_name='gemini-3.1-flash-lite-preview')
        
        prompt = """
        วิเคราะห์ไฟล์รายละเอียดการชำระเงิน (Bank Statement / Payment Detail) นี้ และสกัดข้อมูลรายการจ่ายเงินทั้งหมดออกมาเป็นรูปแบบ JSON list
        โดยให้ปฏิบัติตามกฎอย่างเคร่งครัดดังนี้:

        1. **reference_no**: ให้มองหาในคอลัมน์ 'รายการ' หรือ 'Description'
        - สกัดเฉพาะรหัสที่อยู่หลังคำว่า "รายละเอียดของรายการ :" 
        - ตัวอย่างเช่น: "E86900017", "OE6900125", "PV1385-06", "PV1385-08"
        - ข้อมูลนี้สำคัญมาก เพราะต้องใช้จับคู่กับคอลัมน์ 'เลขที่พิมพ์' ใน Excel

        2. **date**: ดึงวันที่จากช่อง "วันที่มีผล/วันที่หักเงิน" 
        - ให้ใช้รูปแบบ "DD/MM/YYYY" 
        - **สำคัญ**: ให้ใช้ปี พ.ศ. ตามที่ปรากฏในเอกสาร (เช่น 01-เม.ย.-2569 ให้เป็น 01/04/2569)

        3. **amount**: สกัด "จำนวนเงิน"
        - ส่งกลับเป็นตัวเลขทศนิยม (float) และไม่ต้องใส่เครื่องหมายคอมมา (,)

        4. **receiver_name**: สกัด "ชื่อผู้รับเงิน"

        ให้ส่งกลับเฉพาะ JSON list ของ Object เท่านั้น (ห้ามมีคำอธิบายอื่น)
        ตัวอย่างผลลัพธ์:
        [
        {"reference_no": "E86900017", "date": "01/04/2026", "amount": 23074.00, "receiver_name": "นาย สมชาย ตริยางกูรศรี"},
        {"reference_no": "PV1385-06", "date": "01/04/2026", "amount": 30000.00, "receiver_name": "นางวิภา เหลาอยู่คง"}
        ]
        """
        
        # ส่งรูปภาพทุกหน้าไปให้ AI วิเคราะห์
        response = model.generate_content(
            contents=[prompt, *images],
            generation_config={"response_mime_type": "application/json"}
        )
        return json.loads(response.text)
    except Exception as e:
        return {"error": str(e)}


def reconcile_statement(statement_data):
    """จับคู่เลข PV และเติมวันที่เช็คผ่าน โดยรักษา Format เดิมของ Excel"""
    if not os.path.exists(EXCEL_FILE):
        return 0
    
    try:
        # 1. ใช้ openpyxl โหลดไฟล์โดยตรง (ไม่ใช้ pandas ในการบันทึก)
        book = load_workbook(EXCEL_FILE)
        if SHEET_NAME not in book.sheetnames:
            return 0
        sheet = book[SHEET_NAME]
        
        # สร้าง Mapping ของ PV -> Row Number เพื่อความรวดเร็ว
        # คอลัมน์ E (index 5) คือ pv, คอลัมน์ I (index 9) คือ pasdat, คอลัมน์ J (index 10) คือ status
        pv_map = {}
        for row in range(2, sheet.max_row + 1):
            pv_val = sheet.cell(row=row, column=5).value
            if pv_val:
                pv_map[str(pv_val).strip().lower()] = row

        match_count = 0
        
        for item in statement_data:
            ref = str(item.get('reference_no', '')).strip().lower()
            stmt_date = item.get('date') # รูปแบบ DD/MM/YYYY จาก AI
            
            if ref in pv_map:
                target_row = pv_map[ref]
                
                # อัปเดตเฉพาะคอลัมน์ที่ต้องการ (I และ J)
                # คอลัมน์ I: วันที่เช็คผ่าน
                sheet.cell(row=target_row, column=9).value = stmt_date 
                # คอลัมน์ J: ผ่าน (status) - ใส่เป็น TRUE เพื่อให้ Excel เข้าใจ
                sheet.cell(row=target_row, column=10).value = True 
                
                match_count += 1
                print(f"🔗 Match & Updated Row {target_row}: {ref}")

        # บันทึกไฟล์ (รักษา Format เดิมไว้)
        book.save(EXCEL_FILE)
        return match_count
    except Exception as e:
        print(f"❌ Error ในการจับคู่: {e}")
        return 0