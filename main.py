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


# 1. ตั้งค่า Path และ API Key
'''pytesseract.pytesseract.tesseract_cmd = r'C:/Program Files/Tesseract-OCR/tesseract.exe'
client = Groq(api_key=os.getenv("GROQ_API_KEY"))'''


genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))
EXCEL_FILE = "finaceac.xlsx"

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
        images = convert_from_path(file_path, first_page=1, last_page=1)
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
    

def append_to_bank_account(data):
    """เพิ่มข้อมูลลงใน Excel และตรวจสอบค่าที่ได้"""
    if not data or "error" in data:
        print(f"⚠️ ข้อมูลว่างหรือมี Error: {data}")
        return

    book = load_workbook(EXCEL_FILE)
    sheet = book.active 
    
    new_row = sheet.max_row + 1
    
    # ดึงค่ามาตรวจสอบก่อนบันทึก
    actual_pay_date = data.get('actual_pay_date', '-') # A: วันที่จ่าย
    pay_date = data.get('pay_date', '-')              # B: วันที่สั่งจ่าย
    ac_no = data.get('ac_no', '-')                    # C: บัญชี
    pv_no = data.get('pv', '-')                       # E: pv
    receiver = data.get('company_name', '-')          # F: ผู้รับเช็ค (เดิมชื่อ company_name)
    details = data.get('details', '-')                # G: รายละเอียด (เดิมซ้ำกับ company_name)
    amount = data.get('total_amount', 0)       # จำนวนเงิน

    print(f"📝 บันทึกข้อมูลใหม่: {actual_pay_date} | {pay_date} | {ac_no} | {pv_no} | {details} | {amount}")

    # --- หยอดลงคอลัมน์ตามโครงสร้าง Excel ของคุณ ---
    sheet.cell(row=new_row, column=1).value = actual_pay_date # A
    sheet.cell(row=new_row, column=2).value = pay_date        # B
    sheet.cell(row=new_row, column=3).value = ac_no           # C
    sheet.cell(row=new_row, column=5).value = pv_no  
    sheet.cell(row=new_row, column=6).value = details          # E
    sheet.cell(row=new_row, column=7).value = receiver         # F: ผู้รับเช็ค         # G: รายละเอียด
    sheet.cell(row=new_row, column=8).value = amount           # H
    sheet.cell(row=new_row, column=9).value = "-"              # I
    sheet.cell(row=new_row, column=10).value = False        # J: ผ่าน (Checkbox) 
    
    book.save(EXCEL_FILE)
    print(f"💾 บันทึกลง Excel แถวที่ {new_row} เรียบร้อย")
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
