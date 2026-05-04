import re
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
    print(">>> [START] detect_bank_from_pdf: กำลังตรวจสอบชื่อธนาคารจาก PDF")
    try:
        header_text = doc[0].get_text()[:500].lower()
        for bank_name, config in BANK_CONFIGS.items():
            for sig in config["signature"]:
                if sig in header_text:
                    print(f"<<< [END] detect_bank_from_pdf: สำเร็จ -> ตรวจพบธนาคาร {bank_name}")
                    return bank_name
    except Exception as e:
        print(f"!!! [ERROR] detect_bank_from_pdf: {e}")
    
    print("<<< [END] detect_bank_from_pdf: ไม่พบ Signature ที่ตรงกัน -> กลับไปใช้ UNKNOWN")
    return "UNKNOWN"

def get_db_transactions():
    print(">>> [START] get_db_transactions: กำลังดึงข้อมูลจาก Database")
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cur = conn.cursor()
        
        query = """
            SELECT check_passed_date, amount, details, receiver, ac_no, id, pv_no, print_no
            FROM invoices 
            WHERE is_processed = false 
            AND amount IS NOT NULL 
            AND amount > 0
        """
        cur.execute(query)
        rows = cur.fetchall()
        
        db_list = []
        for r in rows:
            # DB เก็บเป็น 1500 (ไม่มีคอมม่า) แต่ใน PDF มักจะเป็น 1,500.00
            raw_amount = float(r[1]) if r[1] else 0.0
            formatted_amount = "{:,.2f}".format(raw_amount) # แปลงเป็น 1,500.00 ส่งให้ AI ช่วยดู
            
            db_list.append({
                "check_passed_date": str(r[0]) if r[0] else None, 
                "amount_raw": raw_amount,           # เก็บค่าดิบไว้ใช้เอง
                "amount_fmt": formatted_amount,     # ส่งค่ามีคอมม่าให้ AI จับคู่ภาพ
                "details": str(r[2] or ""), 
                "receiver": str(r[3] or ""),
                "ac_no": str(r[4] or ""),  
                "invoice_id": r[5], 
                "pv_no": str(r[6] or ""),
                "print_no": str(r[7] or "")
            })
        
        cur.close()
        conn.close()
        print(f"<<< [END] get_db_transactions: สำเร็จ -> พบข้อมูล {len(db_list)} รายการ")
        return db_list
        
    except Exception as e:
        print(f"!!! [ERROR] get_db_transactions: {e}")
        return []
        
    except Exception as e:
        # พิมพ์ Error ออกมาดูแบบชัดๆ เผื่อชื่อคอลัมน์ใน DB ไม่ตรง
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
    

def get_pairing_preview(client, image_bytes, bank_name):
    print(f">>> [START] get_pairing_preview: สั่ง AI อ่านเฉพาะยอดเงินจาก PDF (ธนาคาร: {bank_name})")
    
    prompt = f"""
    คุณคือระบบ OCR สกัดข้อมูลจาก Bank Statement ของ {bank_name}

    ภารกิจ:
    1. ค้นหา "วันที่ของเอกสาร" หรือ "วันที่ทำรายการ" (Document Date) 
       - ให้แปลง พ.ศ. เป็น ค.ศ. (ลบด้วย 543)
       - ตอบในรูปแบบ YYYY-MM-DD เท่านั้น (เช่น 21 เมษายน 2569 ให้ตอบ 2026-04-21)
    2. หาเฉพาะตัวเลขในคอลัมน์ "เงินออก / หักบัญชี / Withdrawal" เท่านั้น
    
    กฎ:
    - amounts ให้เอามาแค่ตัวเลขและลูกน้ำ (เช่น "1,500.00")
    - หากหาวันที่ไม่เจอ ให้ใส่ document_date เป็น null

    ตอบกลับเป็น JSON Object แบบนี้เท่านั้น (ห้ามมีคำอธิบายอื่น):
    {{
        "document_date": "2026-04-21",
        "amounts": ["58200.00", "82725.56", "8261.00"]
    }}
    """

    try:
        response = client.models.generate_content(
            model="gemini-3.1-flash-lite-preview", 
            contents=[prompt, types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg")]
        )
        
        raw_text = response.text.strip()
        # เปลี่ยน Regex เป็นหาปีกกา {} สำหรับ JSON Object
        json_match = re.search(r'\{.*\}', raw_text, re.DOTALL)
        if json_match:
            result = json.loads(json_match.group(0))
            print(f"<<< [END] AI อ่านข้อมูลได้: วันที่={result.get('document_date')}, ยอด={len(result.get('amounts', []))} รายการ")
            return result
        return {"document_date": None, "amounts": []}
    except Exception as e:
        print(f"!!! [ERROR] AI: {e}")
        return {"document_date": None, "amounts": []}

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

def run_reconcile(input_pdf_path, output_pdf_path, selected_items, bank_configs, font_path):
    print(f"\n>>> [START] run_reconcile: กำลังเริ่มวาด PDF จากรายการที่ยืนยันแล้ว ({len(selected_items)} รายการ)")
    
    try:
        doc = fitz.open(input_pdf_path)
        
        # ตรวจหาธนาคาร เพื่อเอาพิกัด X ของแบงก์นั้นๆ
        bank_name = detect_bank_from_pdf(doc)
        bank_settings = bank_configs.get(bank_name, bank_configs["UNKNOWN"])

        for page_num, page in enumerate(doc):
            used_y_coords = [] # เก็บบรรทัดที่เคยวาดไปแล้วในหน้านี้ จะได้ไม่เขียนทับกัน

            for item in selected_items:
                search_text = item.get('amount_str', '').strip()
                if not search_text: 
                    continue
                
                # --- ระบบค้นหาแบบยืดหยุ่น (แก้ปัญหาหาพิกัดไม่เจอ) ---
                text_instances = page.search_for(search_text)
                
                if not text_instances and "," in search_text:
                    text_instances = page.search_for(search_text.replace(",", ""))
                    
                if not text_instances and "." in search_text:
                    text_instances = page.search_for(search_text.split(".")[0])
                # ----------------------------------------------------

                if text_instances:
                    target_inst = None
                    # กรองตำแหน่งที่ยังไม่เคยถูกเขียน (ป้องกันการเขียนทับกรณีเลขซ้ำ)
                    for inst in text_instances:
                        if not any(abs(inst.y0 - u_y) < 5 for u_y in used_y_coords):
                            target_inst = inst
                            used_y_coords.append(inst.y0)
                            break
                    
                    if target_inst:
                        real_x = bank_settings["text_x"]
                        text_width = bank_settings["text_width"]
                        
                        details_text = item.get('details', '') or ''
                        receiver_text = item.get('receiver', '') or ''
                        
                        # จัดฟอร์แมตข้อความ (ตัดชื่อผู้รับซ้ำซ้อน)
                        if receiver_text and receiver_text in details_text:
                            details_text = details_text.replace(receiver_text, "").strip()
                            if details_text.endswith('-'):
                                details_text = details_text[:-1].strip()

                        combined_text = f"{details_text}\n({receiver_text})" if receiver_text else details_text
                            
                        # วาดกล่องข้อความ
                        rect_y0 = target_inst.y0 - 5
                        rect_y1 = target_inst.y1 + 50      
                        rect_x1 = real_x + text_width      
                        text_rect = fitz.Rect(real_x, rect_y0, rect_x1, rect_y1)
                        
                        page.insert_textbox(
                            text_rect, combined_text, 
                            fontfile=font_path, fontname="thai-bold", 
                            fontsize=11, color=(1, 0, 0), align=0 
                        )
                        
                        # วาดเครื่องหมายถูกที่ตำแหน่งเดิม (หลังตัวเลขยอดเงิน)
                        draw_checkmark(page, target_inst.x1 + 10, target_inst.y1 - 2)

        # บันทึกไฟล์ทับตาม output_pdf_path ที่ส่งมาจาก API
        doc.save(output_pdf_path)
        doc.close()
        
        print(f"<<< [END] run_reconcile: วาด PDF สำเร็จ! บันทึกที่ -> {output_pdf_path}")
        return True
        
    except Exception as e:
        print(f"!!! [ERROR] run_reconcile (ตอนวาด PDF): {e}")
        raise e  # โยน Error กลับไปให้ API ทำการ Rollback DB