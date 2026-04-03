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
from dotenv import load_dotenv

# 1. ตั้งค่า Path และ API Key
pytesseract.pytesseract.tesseract_cmd = os.getenv("TESSERACT_PATH")
load_dotenv()
client = Groq(api_key=os.environ.get("GROQ_API_KEY"))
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

def parse_data_with_groq(raw_text):
    if not raw_text.strip():
        return {"invoice_no": None, "date": None, "company_name": None, "total_amount": 0}

    # ปรับ Prompt เพื่อจัดการ Outliner อย่าง BR6900131
    prompt = f"""
    วิเคราะห์ข้อความจากใบแจ้งหนี้/ใบวางบิล และสกัดข้อมูลเป็น JSON ตามเงื่อนไขที่เคร่งครัดดังนี้:

    1. **invoice_no (เลขที่พิมพ์):** - ให้ดึงเฉพาะเลขที่อยู่ 'มุมขวาบนสุด' ของเอกสารเท่านั้น (เช่น BR6900131)
    - ห้ามดึงเลขที่จากตารางรายการเด็ดขาด

    2. **date (วันที่สั่งจ่าย):** - ให้ดึงวันที่ที่อยู่คู่กับ invoice_no ในโซน 'มุมขวาบนสุด' เท่านั้น

    3. **company_name (รายละเอียด):** - นี่คือส่วนที่สำคัญที่สุด: ให้มองหาชื่อบริษัทหรือชื่อบัญชีที่อยู่ 'โซนล่างสุด' ของเอกสาร
    - มักจะอยู่ใกล้กับคำว่า 'หมายเหตุ', 'ชื่อบัญชี', หรือ 'เลขที่บัญชี'
    - ตัวอย่าง: ในไฟล์ BR ให้ข้ามชื่อที่หัวกระดาษ และไปดึงชื่อ 'บจก. อินแกรมไมโคร (ประเทศไทย) ขอนแก่น' ที่อยู่ด้านล่างมาแทน

    4. **total_amount (จำนวนเงิน):** - ยอดเงินรวมสุทธิ (Grand Total) ที่เป็นตัวเลข float เท่านั้น

    Text to analyze:
    {raw_text}
    """
    
    try:
        chat = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            response_format={"type": "json_object"}
        )
        return json.loads(chat.choices[0].message.content)
    except Exception as e:
        print(f"API Error: {e}")
        return {"error": str(e)}

def append_to_bank_account(data):
    book = load_workbook(EXCEL_FILE)
    sheet = book.active
    new_row = sheet.max_row + 1
    
    # หยอดข้อมูล 1-8 (A-H) ตามที่พิมพ์มาจากหน้าเว็บ
    sheet.cell(row=new_row, column=1).value = data.get('pay_date')      # A
    sheet.cell(row=new_row, column=2).value = data.get('date')          # B
    sheet.cell(row=new_row, column=3).value = data.get('ac_no')         # C
    sheet.cell(row=new_row, column=4).value = data.get('invoice_no')    # D
    sheet.cell(row=new_row, column=5).value = data.get('pv')            # E
    sheet.cell(row=new_row, column=6).value = data.get('company_name')  # F
    sheet.cell(row=new_row, column=7).value = data.get('receiver')      # G
    sheet.cell(row=new_row, column=8).value = data.get('total_amount')  # H
    
    book.save(EXCEL_FILE)

# --- ส่วนการรัน Pipeline ตลอดเวลา ---
if __name__ == "__main__":
    print("🚀 ระบบ Pipeline (Groq + Tesseract) เริ่มทำงาน...")
    print("กรุณาลากไฟล์ PDF ใส่โฟลเดอร์ 01_Inbox")

    while True:
        # หาไฟล์ใน Inbox
        files = [f for f in os.listdir('01_Inbox') if f.lower().endswith('.pdf')]
        
        for filename in files:
            inbox_path = os.path.join('01_Inbox', filename)
            proc_path = os.path.join('02_Processing', filename)
            
            try:
                # 1. ย้ายไฟล์เข้า Processing เพื่อเริ่มทำงาน
                shutil.move(inbox_path, proc_path)
                print(f"🔄 กำลังประมวลผล: {filename}")
                
                # 2. สกัดข้อความ
                raw_text = get_text_from_any_pdf(proc_path)
                
                # 3. ให้ AI วิเคราะห์ข้อมูล
                extracted_data = parse_data_with_groq(raw_text)
                
                if extracted_data:
                    # 4. บันทึกลง Excel (Append ต่อท้าย)
                    append_to_bank_account(extracted_data)
                    
                    # 5. ย้ายไป Done เมื่อเสร็จ
                    shutil.move(proc_path, os.path.join('03_Done', filename))
                    print(f"✅ บันทึกสำเร็จ: {filename}")
                else:
                    raise Exception("AI could not extract data")

                # พักสักครู่เพื่อป้องกัน Rate Limit ของ Groq
                time.sleep(2)

            except Exception as e:
                print(f"❌ เกิดข้อผิดพลาดที่ไฟล์ {filename}: {e}")
                # ย้ายไฟล์ที่มีปัญหาไปโฟลเดอร์ Error
                if os.path.exists(proc_path):
                    shutil.move(proc_path, os.path.join('04_Error', filename))

        # ตรวจสอบ Inbox ทุกๆ 5 วินาที
        time.sleep(5)

def update_excel_file(df):
    """บันทึก DataFrame กลับลงในไฟล์ Excel (ทับไฟล์เดิม)"""
    df.to_excel(EXCEL_FILE, index=False)