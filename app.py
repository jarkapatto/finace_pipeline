import streamlit as st
import os
import pandas as pd
from datetime import datetime
from main import EXCEL_FILE, get_text_from_any_pdf, parse_data_with_groq, append_to_bank_account 

# ฟังก์ชันเพิ่มเติมสำหรับบันทึกสถานะ Checkbox (ควรมีอยู่ใน main.py หรือนิยามไว้ที่นี่)
def update_excel_file(df):
    df.to_excel(EXCEL_FILE, index=False)

# --- 1. ตั้งค่าหน้าเว็บแบบ Wide ---
st.set_page_config(page_title="AI Accounting Scan", page_icon="📄", layout="wide")

# --- 2. ส่วนหัวโปรแกรม ---
st.title("📄 ระบบจัดการข้อมูลบัญชี (AI Scan)")
st.info("อัปโหลดไฟล์ PDF เพื่อให้ AI ช่วยสกัดข้อมูล และจัดการสถานะเช็คผ่านตาราง")

# --- 3. ส่วนการอัปโหลดและสแกน ---
col_up1, col_up2 = st.columns([2, 1])

with col_up1:
    uploaded_file = st.file_uploader("เลือกไฟล์ PDF", type="pdf", label_visibility="collapsed")

with col_up2:
    if uploaded_file:
        if st.button("🔍 เริ่มสกัดข้อมูลด้วย AI", width="stretch"):
            with st.spinner("AI กำลังวิเคราะห์..."):
                temp_path = f"temp_{uploaded_file.name}"
                with open(temp_path, "wb") as f:
                    f.write(uploaded_file.getbuffer())
                
                try:
                    raw_text = get_text_from_any_pdf(temp_path)
                    extracted_data = parse_data_with_groq(raw_text)
                    
                    if "error" not in extracted_data:
                        st.session_state['extracted_data'] = extracted_data
                        st.toast("วิเคราะห์สำเร็จ!", icon='✅')
                    else:
                        st.error(f"AI Error: {extracted_data['error']}")
                finally:
                    if os.path.exists(temp_path):
                        os.remove(temp_path)

st.divider()

# --- 4. ส่วนแก้ไขข้อมูลและบันทึก (เพิ่ม Dropdown A/C No) ---
if 'extracted_data' in st.session_state:
    d = st.session_state['extracted_data']
    
    # รายการตัวเลือก 11 ตัวเลือกสำหรับ A/C no
    ac_options = [
        "เลือกบัญชี...",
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

    with st.expander("📝 ตรวจสอบและกรอกข้อมูลเพิ่มเติม", expanded=True):
        c1, c2 = st.columns(2)
        
        with c1:
            pay_date = st.text_input("📅 1. วันที่จ่าย (A)", value="", placeholder="เช่น 02/04/2026")
            date = st.text_input("📅 2. วันที่สั่งจ่าย (B)", value=d.get('date', ''))
            ac_no = st.selectbox("💳 3. A/C no (C)", options=ac_options)
            inv_no = st.text_input("📄 4. เลขที่พิมพ์ (D)", value=d.get('invoice_no', ''))

        with c2:
            pv_val = st.text_input("🔢 5. pv (E)", value="")
            company = st.text_area("👤 6. รายละเอียด (F)", value=d.get('company_name', ''))
            receiver = st.text_input("🏢 7. ผู้รับเช็ค (G)", value="")
            amount = st.number_input("💰 8. จำนวนเงิน (H)", value=float(d.get('total_amount', 0) or 0))

        if st.button("💾 ยืนยันบันทึกลง Excel", width="stretch"):
            if ac_no == "เลือกบัญชี...":
                st.error("กรุณาเลือก A/C no ก่อนบันทึก")
            else:
                final_data = {
                    'pay_date': pay_date, 'date': date, 'ac_no': ac_no, 
                    'invoice_no': inv_no, 'pv': pv_val, 'company_name': company, 
                    'receiver': receiver, 'total_amount': amount
                }
                try:
                    append_to_bank_account(final_data)
                    st.balloons()
                    del st.session_state['extracted_data']
                    st.rerun() 
                except Exception as e:
                    st.error(f"บันทึกไม่ได้: {e}")

# --- 5. ส่วนแสดงข้อมูลตารางแบบเต็มจอ (พร้อม Checkbox & Filter) ---
st.markdown("---")
st.subheader("📊 รายการข้อมูลในระบบ")

if os.path.exists(EXCEL_FILE):
    try:
        df = pd.read_excel(EXCEL_FILE)
        
        if not df.empty:
            # --- เคลียร์ Data Type เพื่อป้องกัน Error ---
            if 'จำนวนเงิน' in df.columns:
                df['จำนวนเงิน'] = pd.to_numeric(df['จำนวนเงิน'], errors='coerce')
            
            if 'ผ่าน' not in df.columns:
                df['ผ่าน'] = False
            else:
                df['ผ่าน'] = df['ผ่าน'].apply(lambda x: True if x is True or x == 1 or str(x).lower() == 'true' else False)
            
            if 'วันที่เช็คผ่าน' not in df.columns:
                df['วันที่เช็คผ่าน'] = "-"

            # แปลงวันที่จ่ายเพื่อใช้กรอง (ระบุ Format ลด Warning)
            df['date_for_filter'] = pd.to_datetime(df['วันที่จ่าย'], format='%d/%m/%Y', errors='coerce')

            # --- ส่วนการกรอง (Filter UI) ---
            col_f1, col_f2 = st.columns([2, 2])
            with col_f1:
                search_query = st.text_input("🔍 ค้นหาในตาราง...", placeholder="พิมพ์ชื่อบริษัท/เลขที่พิมพ์")
            with col_f2:
                min_date = df['date_for_filter'].min()
                max_date = df['date_for_filter'].max()
                date_range = st.date_input("📅 กรองตามช่วงวันที่จ่าย", value=(min_date, max_date)) if pd.notnull(min_date) else None

            # --- ประมวลผลการกรอง ---
            filtered_df = df.copy()
            if search_query:
                filtered_df = filtered_df[filtered_df.apply(lambda row: row.astype(str).str.contains(search_query, case=False).any(), axis=1)]
            if date_range and len(date_range) == 2:
                filtered_df = filtered_df[(filtered_df['date_for_filter'].dt.date >= date_range[0]) & (filtered_df['date_for_filter'].dt.date <= date_range[1])]

            # เตรียม Data สำหรับ Editor
            display_df = filtered_df.drop(columns=['date_for_filter']).fillna("-")

            # --- แสดงผลตาราง Checkbox ---
            st.info("💡 ติ๊กช่อง 'ผ่าน' และกดปุ่มบันทึกด้านล่างเพื่อลงวันที่อัตโนมัติ")
            edited_data = st.data_editor(
                display_df,
                width="stretch",
                hide_index=True,
                column_config={
                    "ผ่าน": st.column_config.CheckboxColumn("ผ่าน ✅"),
                    "วันที่เช็คผ่าน": st.column_config.TextColumn("วันที่เช็คผ่าน", disabled=True),
                    "รายละเอียด": st.column_config.TextColumn("รายละเอียด", width="large"),
                    "จำนวนเงิน": st.column_config.NumberColumn("จำนวนเงิน", format="%.2f")
                },
                disabled=[col for col in display_df.columns if col != "ผ่าน"]
            )

            # --- ปุ่มบันทึกสถานะ Checkbox ---
            col_save, col_dl = st.columns([1, 1])
            with col_save:
                if st.button("✅ ยืนยันบันทึกสถานะการเช็คผ่าน", width="stretch"):
                    for idx in edited_data.index:
                        original_idx = filtered_df.index[idx]
                        if edited_data.loc[idx, "ผ่าน"] and (df.loc[original_idx, "วันที่เช็คผ่าน"] == "-" or pd.isna(df.loc[original_idx, "วันที่เช็คผ่าน"])):
                            df.loc[original_idx, "ผ่าน"] = True
                            df.loc[original_idx, "วันที่เช็คผ่าน"] = datetime.now().strftime("%d/%m/%Y")
                        elif not edited_data.loc[idx, "ผ่าน"]:
                            df.loc[original_idx, "ผ่าน"] = False
                            df.loc[original_idx, "วันที่เช็คผ่าน"] = "-"
                    update_excel_file(df)
                    st.toast("อัปเดตสถานะสำเร็จ!")
                    st.rerun()

            with col_dl:
                with open(EXCEL_FILE, "rb") as file:
                    st.download_button("📥 ดาวน์โหลด Excel", file, file_name="finaceac.xlsx", width="stretch")
        else:
            st.info("ยังไม่มีข้อมูลในระบบ")
    except Exception as e:
        st.error(f"โหลดข้อมูลไม่ได้: {e}")
else:
    st.warning("ไม่พบไฟล์ finaceac.xlsx")