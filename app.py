import streamlit as st
import os
import pandas as pd
import time
from datetime import datetime
from main import (
    EXCEL_FILE, parse_data_with_gemini_vision, 
    append_to_bank_account, parse_statement_with_gemini, reconcile_statement
)
from streamlit_extras.let_it_rain import rain

# --- ฟังก์ชันจัดการวันที่ พ.ศ. ---
def format_thai_date(date_val):
    """แปลง Date Object หรือข้อความ ให้เป็นหน้าตา '30 มี.ค. 69'"""
    if pd.isnull(date_val) or date_val in ["-", "", "NaT"]:
        return "-"
    
    try:
        # ถ้าเป็น datetime object อยู่แล้ว (จากโค้ดใหม่ที่เราส่งมาจาก main)
        if isinstance(date_val, (datetime, pd.Timestamp)):
            dt = date_val
            day = dt.day
            month_idx = dt.month
            # ถ้าปีเป็น ค.ศ. (เช่น 2026) ให้แปลงเป็น พ.ศ. (69)
            year = dt.year + 543 if dt.year < 2400 else dt.year
        else:
            # ถ้าเป็นข้อความ '4/6/2569'
            parts = str(date_val).split(' ')[0].replace('-', '/').split('/')
            day = int(parts[0])
            month_idx = int(parts[1])
            year = int(parts[2])

        month_names = ["", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", 
                       "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
        
        short_year = str(year)[-2:] 
        return f"{day} {month_names[month_idx]} {short_year}"
    except:
        return str(date_val)

def update_excel_file(df):
    with pd.ExcelWriter(EXCEL_FILE, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name="เช็คออก")

st.set_page_config(page_title="AI Accounting Scan", page_icon="📄", layout="wide")
st.title("📄 ระบบจัดการข้อมูลบัญชี")

# --- 1. ส่วนสแกนใบสำคัญจ่าย (PDF Scan) ---
with st.expander("📤 อัปโหลดไฟล์ PDF เพื่อสแกนใบสำคัญจ่าย", expanded=False):
    uploaded_files = st.file_uploader("เลือกไฟล์ PDF", type="pdf", accept_multiple_files=True)
    if uploaded_files and st.button("🔍 เริ่มสกัดข้อมูล", type="primary"):
        for file in uploaded_files:
            temp_path = f"temp_{file.name}"
            with open(temp_path, "wb") as f: f.write(file.getbuffer())
            try:
                data = parse_data_with_gemini_vision(temp_path)
                if data and "error" not in data:
                    append_to_bank_account(data)
                    st.toast(f"✅ บันทึก {file.name} แล้ว")
            finally:
                if os.path.exists(temp_path): os.remove(temp_path)
        st.success("สแกนและบันทึกข้อมูลเรียบร้อย!")
        st.rerun()

# --- 2. ส่วนสแกน Statement (Reconcile) ---
with st.expander("🏦 สแกน Bank Statement (ตรวจสอบปี พ.ศ.)"):
    st.info("อัปโหลด Statement เพื่อดึงวันที่จ่าย (พ.ศ.) ไปเติมในช่อง 'วันที่เช็คผ่าน'")
    stmt_file = st.file_uploader("เลือกไฟล์ Statement PDF", type="pdf", key="stmt_thai_year")
    
    if stmt_file:
        if st.button("🔄 เริ่มตรวจสอบและจับคู่รายการ", use_container_width=True):
            temp_path = f"temp_stmt_{stmt_file.name}"
            with open(temp_path, "wb") as f:
                f.write(stmt_file.getbuffer())
            
            try:
                with st.spinner("AI กำลังอ่านข้อมูลปี พ.ศ. จาก Statement..."):
                    from main import parse_statement_with_gemini, reconcile_statement
                    data = parse_statement_with_gemini(temp_path)
                    
                    if isinstance(data, list) and len(data) > 0:
                        count = reconcile_statement(data)
                        st.success(f"✅ จับคู่สำเร็จ {count} รายการ (บันทึกเป็นปี พ.ศ.)")
                        st.balloons()
                        time.sleep(2)
                        st.rerun()
                    else:
                        st.error("ไม่พบข้อมูลรายการในไฟล์")
            except Exception as e:
                st.error(f"เกิดข้อผิดพลาด: {e}")
            finally:
                if os.path.exists(temp_path):
                    os.remove(temp_path)
st.divider()

# --- 4. ตารางแสดงผลข้อมูล (Data Table) ---
if os.path.exists(EXCEL_FILE):
    try:
        df = pd.read_excel(EXCEL_FILE, sheet_name="เช็คออก")
        
        # กรองแถวว่าง (อิงจากคอลัมน์ PV เป็นหลัก)
        if 'pv' in df.columns:
            df = df.dropna(subset=['pv'], how='all')

        if not df.empty:
            df = df.iloc[::-1].reset_index(drop=True)
            # ชื่อคอลัมน์ตามไฟล์จริง
            c_pay, c_order, c_acc, c_amt, c_pass, c_status = (
                "วันที่จ่าย\n(chqdat)", "วันที่สั่งจ่าย\n(paydat)", "A/C no\n(account)",
                "จำนวนเงิน\n(amount)", "วันที่เช็คผ่าน\n(pasdat)", "ผ่าน\n(status)"
            )

            # จัดการข้อมูลวันที่และตัวเลข
            if c_amt in df.columns:
                df[c_amt] = pd.to_numeric(df[c_amt], errors='coerce').fillna(0.0)
            if c_status in df.columns:
                df[c_status] = df[c_status].map({True:True, 1:True, "True":True}).fillna(False)
            
            for col in [c_pay, c_order, c_pass]:
                if col in df.columns:
                    df[col] = df[col].apply(format_thai_date)

            # ระบบค้นหา
            search = st.text_input("🔍 ค้นหาในตาราง (PV, ผู้รับเช็ค, รายละเอียด)...")
            display_df = df.copy()
            if search:
                display_df = display_df[display_df.apply(lambda r: r.astype(str).str.contains(search, case=False).any(), axis=1)]

            # แก้ไขข้อมูลผ่าน Data Editor
            edited_df = st.data_editor(
                display_df,
                width="stretch",
                height=500,
                hide_index=True,
                column_config={
                    c_pay: st.column_config.TextColumn("📅 วันที่จ่าย"),
                    c_order: st.column_config.TextColumn("📅 วันที่สั่งจ่าย"),
                    c_acc: st.column_config.TextColumn("💳 บัญชี"),
                    "พง": st.column_config.TextColumn("📝 รายละเอียด"),
                    c_amt: st.column_config.NumberColumn("💰 จำนวนเงิน", format="%.2f"),
                    c_pass: st.column_config.TextColumn("📅 เช็คผ่านเมื่อ"),
                    c_status: st.column_config.CheckboxColumn("ผ่าน ✅"),
                }
            )

            col_btn1, col_btn2 = st.columns(2)
            with col_btn1:
                if st.button("💾 ยืนยันบันทึกการแก้ไข", type="primary", use_container_width=True):
                    update_excel_file(edited_df)
                    st.success("บันทึกข้อมูลเรียบร้อย!")
                    time.sleep(1)
                    st.rerun()
            with col_btn2:
                with open(EXCEL_FILE, "rb") as f:
                    st.download_button("📥 ดาวน์โหลด Excel", f, file_name="finaceac_updated.xlsx", use_container_width=True)
    except Exception as e:
        st.error(f"เกิดข้อผิดพลาด: {e}")




    