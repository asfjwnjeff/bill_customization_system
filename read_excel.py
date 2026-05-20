import pandas as pd
import sys
import io

# 读取Excel文件
xl = pd.ExcelFile('审批规则整理.xlsx')
print('工作表列表:', xl.sheet_names)
print('='*80)

for sheet_name in xl.sheet_names:
    df = pd.read_excel('审批规则整理.xlsx', sheet_name=sheet_name)
    print(f'\n【工作表: {sheet_name}】')
    print('列名:', list(df.columns))
    print('\n数据行数:', len(df))
    print('\n完整数据:')

    # 打印每一行
    for idx, row in df.iterrows():
        print(f'\n--- 行 {idx} ---')
        for col in df.columns:
            val = row[col]
            if pd.notna(val) and str(val).strip() != '':
                print(f'{col}: {val}')
