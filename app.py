import streamlit as st
import os
import pandas as pd
import time
from datetime import datetime
# นำเข้าฟังก์ชันจาก main.py (ตรวจสอบว่าใน main.py ชื่อฟังก์ชันตรงกัน)
from main import EXCEL_FILE, get_text_from_any_pdf, parse_data_with_gemini_vision, append_to_bank_account 
from streamlit_extras.let_it_rain import rain
from openpyxl.worksheet.datavalidation import DataValidation

# ฟังก์ชันบันทึก DataFrame กลับลง Excel
def update_excel_file(df):
    if 'date_for_filter' in df.columns:
        df = df.drop(columns=['date_for_filter'])
    df.to_excel(EXCEL_FILE, index=False)

# --- 1. ตั้งค่าหน้าเว็บ ---
st.set_page_config(page_title="AI Accounting Scan", page_icon="📄", layout="wide")

# --- 2. ส่วนหัวโปรแกรม ---
st.title("📄 ระบบจัดการข้อมูลบัญชี")
st.info("อัปโหลดไฟล์ PDF เพื่อให้ AI วิเคราะห์รูปภาพและสกัดข้อมูลลงตารางโดยอัตโนมัติ")

# --- 3. ส่วนการอัปโหลดและสแกน ---
with st.expander("📤 อัปโหลดไฟล์ PDF ใหม่เพื่อสแกนด้วย Gemini", expanded=True):
    col_up1, col_up2 = st.columns([3, 1])
    with col_up1:
        uploaded_file = st.file_uploader("เลือกไฟล์ PDF", type="pdf", label_visibility="collapsed", accept_multiple_files=True,)
    with col_up2:
        if uploaded_file: # ตัวแปรนี้ตอนนี้เป็น list ของไฟล์
            if st.button("🔍 เริ่มสกัดข้อมูลด้วย AI", use_container_width=True, type="primary"):
                # 1. สร้างตัวบอกสถานะ
                progress_bar = st.progress(0)
                status_text = st.empty()
                
                # 2. วนลูปจัดการทีละไฟล์ใน list
                for index, file in enumerate(uploaded_file):
                    # แสดงชื่อไฟล์ที่กำลังทำอยู่
                    status_text.text(f"กำลังประมวลผล ({index+1}/{len(uploaded_file)}): {file.name}")
                    
                    # สร้าง path ชั่วคราว (ใช้ file.name แทน uploaded_file.name)
                    temp_path = f"temp_{file.name}"
                    
                    with open(temp_path, "wb") as f:
                        f.write(file.getbuffer())
                    
                    try:
                        # 3. ส่งให้ Gemini Vision สแกน
                        with st.spinner(f"AI กำลังวิเคราะห์ {file.name}..."):
                            extracted_data = parse_data_with_gemini_vision(temp_path)
                        
                        if extracted_data and "error" not in extracted_data:
                            append_to_bank_account(extracted_data)
                            st.toast(f"✅ บันทึก {file.name} สำเร็จ!", icon="📄")
                        else:
                            st.error(f"❌ ไฟล์ {file.name} มีปัญหา: {extracted_data.get('error')}")
                        
                        # --- พักเบรกป้องกัน Rate Limit 429 ---
                        if index < len(uploaded_file) - 1:
                            time.sleep(5) # ปรับตามโควตาของคุณ (สายฟรีแนะนำ 15-20 วินาที)

                    except Exception as e:
                        st.error(f"💥 เกิดข้อผิดพลาดร้ายแรงกับ {file.name}: {e}")
                    
                    finally:
                        if os.path.exists(temp_path):
                            os.remove(temp_path)
                    
                    # อัปเดตแถบความคืบหน้า
                    progress_bar.progress((index + 1) / len(uploaded_file))

                st.success(f"🎉 ประมวลผลเสร็จสิ้นทั้งหมด {len(uploaded_file)} รายการ!")
                st.balloons()
                st.rerun()

st.divider()    

# --- 4. ส่วนแสดงข้อมูลตารางและการค้นหา ---
st.subheader("📊 รายการข้อมูลทั้งหมด")

if os.path.exists(EXCEL_FILE):
    try:
        df = pd.read_excel(EXCEL_FILE)

        if not df.empty:
            ac_options = [
                "(T.T.COM O/D-3M) 4119-2",
                "(T.T.COM ศก.) 3970-7", 
                "(T.T.COM อจ.) 1641-9", 
                "(T.T.COM BBL) 9805-9 ออมทรัพย์", 
                "(T.T.COM-นครพนม) BBL 7233-8", 
                "(T.T.COM-อำนาจ) BBL 2076-2", 
                "(T.T.COM-UOB) 3272-8 (O/D 5M) กระแสรายวัน", 
                "(T.T.COM-UOB) 7403-1 ออมทรัพย์", 
                "(T.T.COM อจ.) 9172-3 ออมทรัพย์", 
                "(KTB-อุบลฯ ออมทรัพย์) 0032-2", 
                "(KTB-ศก. ออมทรัพย์) 8328-2"
            ]

            invoice_options = ["Net", "หักอัตโนมัติ"]

            # จัดการ Data Type (ป้องกัน Error จากไฟล์ Excel)
            if 'จำนวนเงิน' in df.columns:
                df['จำนวนเงิน'] = pd.to_numeric(df['จำนวนเงิน'], errors='coerce').fillna(0.0)
            
            if 'ผ่าน' not in df.columns:
                df['ผ่าน'] = False
            else:
                df['ผ่าน'] = df['ผ่าน'].map({True: True, False: False, 1: True, 0: False, "True": True, "False": False}).fillna(False)
            
            if 'วันที่เช็คผ่าน' not in df.columns:
                df['วันที่เช็คผ่าน'] = "-"
            else:
                df['วันที่เช็คผ่าน'] = df['วันที่เช็คผ่าน'].fillna("-")

            df = df.fillna("-")

            # ส่วนการค้นหา
            search_query = st.text_input("🔍 ค้นหาในตาราง...", placeholder="พิมพ์ข้อมูลที่ต้องการค้นหา")
            
            # กรองข้อมูล
            filtered_df = df.copy()
            if search_query:
                filtered_df = filtered_df[filtered_df.apply(lambda row: row.astype(str).str.contains(search_query, case=False).any(), axis=1)]

            st.caption(f"พบข้อมูลทั้งหมด {len(filtered_df)} รายการ")

            if 'วันที่จ่าย' in df.columns:
                df['วันที่จ่าย'] = pd.to_datetime(df['วันที่จ่าย'], dayfirst=True, errors='coerce').dt.date
            if 'วันที่สั่งจ่าย' in df.columns:
                df['วันที่สั่งจ่าย'] = pd.to_datetime(df['วันที่สั่งจ่าย'], dayfirst=True, errors='coerce').dt.date
            if 'วันที่เช็คผ่าน' in df.columns:
                df['วันที่เช็คผ่าน'] = pd.to_datetime(df['วันที่เช็คผ่าน'], dayfirst=True, errors='coerce').dt.date

            filtered_df = df.copy()
            if search_query:
                filtered_df = filtered_df[filtered_df.apply(lambda row: row.astype(str).str.contains(search_query, case=False).any(), axis=1)]
            display_df = filtered_df.copy()
            # ตารางแก้ไขข้อมูล
            text_columns = ['รายละเอียด', 'เลขที่พิมพ์', 'A/C no(account)']
            for col in text_columns:
                if col in display_df.columns:
                    display_df[col] = display_df[col].fillna("-")

            # ตารางแก้ไขข้อมูล
            edited_df = st.data_editor(
                display_df, # ใช้ตัวที่จัดการค่าว่างแบบเจาะจงแล้ว
                width="stretch",
                height=500,
                hide_index=True,
                column_config={
                    "วันที่จ่าย": st.column_config.DateColumn(
                        "📅 วันที่จ่าย (A)",
                        format="DD/MM/YYYY",
                        help="คลิกเพื่อเลือกวันที่"
                    ),
                    "วันที่สั่งจ่าย": st.column_config.DateColumn(
                        "📅 วันที่สั่งจ่าย (B)",
                        format="DD/MM/YYYY",
                        help="คลิกเพื่อเลือกวันที่"
                    ),
                    "ผ่าน": st.column_config.CheckboxColumn("ผ่าน ✅"),
                    "A/C no(account)": st.column_config.TextColumn("💳 บัญชี (C)",  width="medium"),
                    "เลขที่พิมพ์": st.column_config.TextColumn(
                        "📝 เลขที่พิมพ์ (E)", 
                        help="พิมพ์เลขสลิป หรือใช้คำว่า Net, หักอัตโนมัติ",
                    ),
                    "วันที่เช็คผ่าน": st.column_config.DateColumn(
                        "วันที่เช็คผ่าน", 
                        format="DD/MM/YYYY", 
                        
                    ),
                    "รายละเอียด": st.column_config.TextColumn("รายละเอียด (F)", width="medium"),
                    "จำนวนเงิน": st.column_config.NumberColumn("จำนวนเงิน (H)", format="%.2f")
                }
            )

            col_save, col_dl = st.columns([1, 1])
            with col_save:
                if st.button("💾 ยืนยันบันทึกการแก้ไขทั้งหมด", use_container_width=True, type="primary"):
                    for idx in edited_df.index:
                        original_idx = filtered_df.index[idx]
                        df.loc[original_idx] = edited_df.loc[idx]
                            
                    
                    update_excel_file(df)
                    
                    # เอฟเฟกต์ฉลองเมื่อบันทึกสำเร็จ
                    rain(emoji="🎈", font_size=54, falling_speed=5, animation_length="infinite")
                    st.balloons()
                    st.success("🎉 บันทึกการเปลี่ยนแปลงลงไฟล์ Excel เรียบร้อยแล้ว!")
                    st.toast("อัปเดตข้อมูลสำเร็จ", icon="💾")
                    
                    time.sleep(2)
                    st.rerun()

            with col_dl:
                with open(EXCEL_FILE, "rb") as file:
                    st.download_button("📥 ดาวน์โหลดไฟล์ Excel", file, file_name="finaceac.xlsx", use_container_width=True)
        else:
            st.info("ยังไม่มีข้อมูลในระบบ ลองอัปโหลดไฟล์ PDF เพื่อเริ่มต้น")
            
    except Exception as e:
        st.error(f"เกิดข้อผิดพลาดในการโหลดข้อมูล: {e}")
else:
    st.warning("ไม่พบไฟล์ finaceac.xlsx ระบบจะสร้างไฟล์ใหม่เมื่อมีการสแกนครั้งแรก")