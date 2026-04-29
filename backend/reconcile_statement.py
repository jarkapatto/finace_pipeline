import sys
import os
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))
import fitz
from google import genai
from google.genai import types
import json
import psycopg2
from config import settings

client = genai.Client(api_key=settings.API_KEY)
FONT_PATH = r"C:\Users\HP\coder\jubchai\etl_project\backend\assets\2.3.2 THSarabunNew.ttf"

DB_CONFIG = {
    "dbname": settings.DB_NAME,
    "user": settings.DB_USER,
    "password": settings.DB_PASSWORD,
    "host": settings.DB_HOST,
    "port": settings.DB_PORT
}
BANK_CONFIGS = {
    "KBANK": {
        "signature": ["kasikornbank", "กสิกรไทย"],
        "text_x": 170,       # 🎯 พิกัดแกน X สำหรับพิมพ์ข้อความ (กสิกรอยู่ซ้ายๆ)
        "text_width": 150    # ความกว้างกล่องข้อความ
    },
    "BBL": {
        "signature": ["Bangkok Bank", "ธนาคารกรุงเทพ"],
        "text_x": 250,       # 🎯 พิกัดแกน X กรุงเทพ (Description จะขยับมาตรงกลางหน่อย)
        "text_width": 160
    },
    "KRUNGSRI": {
        "signature": ["krungsri", "กรุงศรี", "mufg"],
        "text_x": 180,       # 🎯 พิกัดแกน X กรุงศรี (คำอธิบายอยู่ค่อนข้างไปทางขวา)
        "text_width": 170
    },
    "UNKNOWN": {
        "signature": [],
        "text_x": 260,
        "text_width": 160
    }
}

def detect_bank_from_pdf(doc):
    try:
        # 🎯 ท่าไม้ตาย: ดึงข้อความมาแค่ 500 ตัวอักษรแรก ([:500]) 
        # เพื่อบังคับให้มันหา Signature แค่บริเวณโลโก้หัวกระดาษเท่านั้น!
        header_text = doc[0].get_text()[:500].lower()
        
        for bank_name, config in BANK_CONFIGS.items():
            for sig in config["signature"]:
                if sig in header_text:
                    print(f"✅ ตรวจพบธนาคารจากหัวกระดาษ: {bank_name}")
                    return bank_name
    except Exception as e:
        print(f"⚠️ ตรวจหาธนาคารไม่สำเร็จ: {e}")
    
    print("⚠️ ไม่ทราบธนาคาร ใช้ค่าเริ่มต้น (UNKNOWN)")
    return "UNKNOWN"

def get_db_transactions():
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cur = conn.cursor()
        
        # 💡 1. เปลี่ยนมาดึง check_pass_date แทน pay_date (เช็คชื่อคอลัมน์ใน DB ให้ตรงด้วยนะครับ)
        query = "SELECT check_passed_date, amount, details, receiver FROM invoices"
        cur.execute(query)
        rows = cur.fetchall()
        
        # 💡 2. แพ็คลง JSON โดยใช้ key ว่า check_pass_date 
        db_list = [
            {
                "check_passed_date": str(r[0]), 
                "amount": float(r[1]), 
                "details": str(r[2] or ""), 
                "receiver": str(r[3] or "")
            } 
            for r in rows
        ]
        
        cur.close()
        conn.close()
        return db_list
    except Exception as e:
        print(f"❌ DB Error: {e}")
        return []


def get_ai_pairing(image_bytes, db_data, bank_name):
    db_json_str = json.dumps(db_data, ensure_ascii=False)
    
    prompt = f"""
    Analyze this bank statement image from {bank_name}. 
    Match the transactions with this database data: {db_json_str}
    
    Task: Find the transactions on the bank statement that exactly match the 'amount' and 'check_passed_date'.
    Return a JSON list of matched items with their exact 'amount' text as shown in the PDF.
    
    Format: [{{ "details": "string", "receiver": "string", "amount_str": "string" }}]
    Example: [{{ "details": "ค่าเน็ต", "receiver": "บริษัท ทรู", "amount_str": "3,768.00" }}]
    
    Return ONLY JSON. If no match, return [].
    """
    
    response = client.models.generate_content(
        model="gemini-3.1-flash-lite-preview",
        contents=[prompt, types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg")]
    )
    
    text_res = response.text.strip()
    if "```json" in text_res:
        text_res = text_res.split("```json")[1].split("```")[0].strip()
    elif "```" in text_res:
        text_res = text_res.split("```")[1].split("```")[0].strip()
        
    try:
        return json.loads(text_res)
    except:
        print("⚠️ AI คืนค่าที่ไม่ใช่ JSON หรือหาคู่ไม่เจอ")
        return []
    
def draw_checkmark(page, x, y):
    """ วาดเครื่องหมายถูกสีเขียวที่พิกัด x, y """
    # กำหนดความกว้างและความสูงของเครื่องหมายถูก
    size = 11
    
    # จุดที่ 1: จุดเริ่มของหางสั้น (ซ้ายบนของตัวเครื่องหมายถูก)
    p1 = fitz.Point(x, y - size/2)
    # จุดที่ 2: จุดหักมุม (จุดต่ำสุด)
    p2 = fitz.Point(x + size/3, y)
    # จุดที่ 3: จุดปลายของหางยาว (ขวาบน)
    p3 = fitz.Point(x + size, y - size)

    # ลากเส้น p1 -> p2 (หางสั้น)
    page.draw_line(p1, p2, color=(0, 0.6, 0), width=1.5)
    # ลากเส้น p2 -> p3 (หางยาว)
    page.draw_line(p2, p3, color=(0, 0.6, 0), width=1.5)

def run_reconcile(input_pdf_path):
    doc = fitz.open(input_pdf_path)
    my_db_data = get_db_transactions()
    
    if not my_db_data: return None

    # 🎯 ตรวจหาว่าไฟล์นี้คือแบงก์อะไร!
    bank_name = detect_bank_from_pdf(doc)
    bank_settings = BANK_CONFIGS[bank_name]

    for page in doc:
        pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))
        img_bytes = pix.tobytes("jpeg")
        try:
            # 🎯 ส่งชื่อธนาคารไปบอก AI ด้วย
            matches = get_ai_pairing(img_bytes, my_db_data, bank_name)
            
            for item in matches:
                search_text = item.get('amount_str', '')
                if not search_text: continue
                
                text_instances = page.search_for(search_text)
                if text_instances:
                    inst = text_instances[0] 
                    
                    # 🎯 ใช้พิกัด X จาก Config ของธนาคารนั้นๆ
                    real_x = bank_settings["text_x"]
                    text_width = bank_settings["text_width"]
                    
                    details_text = item.get('details', '') or ''
                    receiver_text = item.get('receiver', '') or ''
                    
                    if receiver_text and receiver_text in details_text:
                        details_text = details_text.replace(receiver_text, "").strip()
                        if details_text.endswith('-'):
                            details_text = details_text[:-1].strip()

                    if receiver_text:
                        combined_text = f"{details_text}\n({receiver_text})"
                    else:
                        combined_text = details_text
                        
                    rect_y0 = inst.y0 - 5
                    rect_y1 = inst.y1 + 50      
                    # 🎯 ความกว้างกล่องข้อความปรับตามธนาคาร
                    rect_x1 = real_x + text_width      
                    
                    text_rect = fitz.Rect(real_x, rect_y0, rect_x1, rect_y1)
                    
                    page.insert_textbox(
                        text_rect, 
                        combined_text, 
                        fontfile=FONT_PATH, 
                        fontname="thai", 
                        fontsize=11, 
                        color=(1, 0, 0),
                        align=0 
                    )
                    
                    # วาดเครื่องหมายถูกที่ตำแหน่งเดิม (หลังตัวเลขยอดเงิน)
                    draw_checkmark(page, inst.x1 + 10, inst.y1 - 2)
                    
        except Exception as e:
            print(f"❌ Error reconciliation loop: {e}")
            continue

    output_path = "backend/outputs/verified_statement.pdf"
    os.makedirs("backend/outputs", exist_ok=True)
    doc.save(output_path)
    print('บันทึกสำเร็จแล้วที่:', output_path)
    doc.close()
    return output_path
