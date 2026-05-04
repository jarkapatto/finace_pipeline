import pandas as pd
import json

def excel_to_fortune_json(excel_path):
    # อ่านไฟล์ Excel
    xls = pd.ExcelFile(excel_path)
    fortune_data = []

    for sheet_name in xls.sheet_names:
        df = pd.read_excel(excel_path, sheet_name=sheet_name, header=None)
        celldata = []

        # วนลูปแปลง DataFrame เป็น celldata format
        for r in range(len(df)):
            for c in range(len(df.columns)):
                val = df.iloc[r, c]
                if pd.notna(val):
                    # ถ้าเป็นตัวเลข/ข้อความ ใส่ลงไป
                    celldata.append({
                        "r": r,
                        "c": c,
                        "v": {
                            "v": str(val),
                            "m": str(val)
                        }
                    })

        fortune_data.append({
            "name": sheet_name,
            "color": "",
            "status": 1,
            "order": 0,
            "celldata": celldata,
            "config": {} # พี่สามารถระบุ columnlen/rowlen ตรงนี้ได้ถ้าอยากเป๊ะ
        })

    # เซฟเป็นไฟล์ JSON สำหรับ Backend
    with open("sheets_data.json", "w", encoding="utf-8") as f:
        json.dump(fortune_data, f, ensure_ascii=False, indent=4)
    print("✅ แปลงไฟล์สำเร็จ! นำ sheets_data.json ไปใช้ได้เลย")

# 🚀 รันเลย
excel_to_fortune_json("sheets_project.xlsx")