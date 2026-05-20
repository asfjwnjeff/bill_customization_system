import json
import random
from models import db, Template

random.seed(42)

# ========== Field definitions: Dimension vs Measure ==========
DIMENSION_FIELDS = [
    {"name": "业务参考号", "key": "refNo", "type": "string"},
    {"name": "单据类型", "key": "docType", "type": "string"},
    {"name": "单据编号", "key": "docNo", "type": "string"},
    {"name": "日期", "key": "date", "type": "date"},
    {"name": "客户名称", "key": "customer", "type": "string"},
    {"name": "客户指令号", "key": "custOrderNo", "type": "string"},
    {"name": "总运单号", "key": "mawb", "type": "string"},
    {"name": "分运单号", "key": "hawb", "type": "string"},
    {"name": "报关单号", "key": "cdfNo", "type": "string"},
    {"name": "部门", "key": "dept", "type": "string"},
    {"name": "币制", "key": "currency", "type": "string"},
    {"name": "费用名称", "key": "feeName", "type": "string"},
    {"name": "费用分类", "key": "feeType", "type": "string"},
    {"name": "中文品名", "key": "productName", "type": "string"},
    {"name": "海关编码", "key": "hsCode", "type": "string"},
    {"name": "料号", "key": "partNo", "type": "string"},
    {"name": "证书号", "key": "certNo", "type": "string"},
]

MEASURE_FIELDS = [
    {"name": "含税金额", "key": "amountInTax", "type": "number"},
    {"name": "不含税金额", "key": "amountExTax", "type": "number"},
    {"name": "税率", "key": "taxRate", "type": "number"},
    {"name": "报关单张数", "key": "declQty", "type": "number"},
    {"name": "毛重", "key": "weight", "type": "number"},
    {"name": "净重", "key": "netWeight", "type": "number"},
    {"name": "发票金额", "key": "invoiceAmount", "type": "number"},
    {"name": "关税", "key": "customsDuty", "type": "number"},
    {"name": "增值税", "key": "vat", "type": "number"},
]

ALL_FIELDS = DIMENSION_FIELDS + MEASURE_FIELDS
FIELD_MAP = {f["name"]: f["key"] for f in ALL_FIELDS}
FIELD_TYPE_MAP = {f["name"]: f["type"] for f in ALL_FIELDS}
FIELD_KEY_TO_NAME = {f["key"]: f["name"] for f in ALL_FIELDS}

# ========== Business constants ==========

DOC_TYPES = ["进口报关单", "出口报关单", "进口核注清单", "出口核注清单", "入库订单", "出库订单"]

DOC_FEES = {
    "进口报关单": ["报关费", "报检费", "报关服务费", "单证服务费", "CCC代办服务费", "查验费", "三检费", "代理服务费"],
    "出口报关单": ["报关费", "报检费", "报关服务费", "单证服务费", "CCC代办服务费", "查验费", "三检费", "代理服务费"],
    "进口核注清单": ["核注清单申报费", "预归类服务费", "核注清单操作费"],
    "出口核注清单": ["核注清单申报费", "预归类服务费", "核注清单操作费"],
    "入库订单": ["入库操作费", "提货运输费", "订单执行费", "仓储费", "运输费", "卸货费"],
    "出库订单": ["出库操作费", "提货运输费", "订单执行费", "仓储费", "运输费", "打包费"],
}

FEE_TAX_RATES = {
    "报关费": 0.06, "报检费": 0.06, "报关服务费": 0.06,
    "单证服务费": 0.06, "CCC代办服务费": 0.06,
    "查验费": 0.00, "三检费": 0.00,
    "代理服务费": 0.06,
    "核注清单申报费": 0.06, "预归类服务费": 0.06, "核注清单操作费": 0.06,
    "入库操作费": 0.06, "出库操作费": 0.06,
    "提货运输费": 0.09, "运输费": 0.09,
    "订单执行费": 0.06,
    "仓储费": 0.06,
    "卸货费": 0.06, "打包费": 0.06,
}

DOC_PREFIX = {
    "进口报关单": "ICD", "出口报关单": "ECD",
    "进口核注清单": "IBL", "出口核注清单": "EBL",
    "入库订单": "IBO", "出库订单": "OBO",
}


def _generate_mock_data():
    customers = [
        "应用材料(中国)有限公司",
        "中微半导体设备(上海)股份有限公司",
        "盛红半导体(深圳)有限公司",
        "EBARA Corporation",
        "长江存储科技有限责任公司",
    ]
    products = [
        ("晶圆传输模组", "84864000"), ("真空机械手", "84864000"),
        ("刻蚀机配件", "84869000"), ("密封圈套件", "84869000"),
        ("离子注入源", "84862000"), ("晶圆载具", "84862000"),
        ("真空泵维修件", "84141000"), ("干泵组件", "84141000"),
        ("气体分配盘", "84864000"), ("反应腔体", "84869000"),
        ("射频电源", "84864000"), ("分子泵", "84141000"),
        ("控制器主板", "84864000"), ("静电卡盘", "84869000"),
        ("质量流量计", "84862000"), ("罗茨泵", "84141000"),
        ("气动阀组", "84864000"), ("陶瓷环", "84869000"),
        ("压力传感器", "84862000"), ("过滤器", "84213990"),
    ]
    departments = ["设备部", "工程师部", "CMP部", "COMP部", "物流部"]
    currencies = ["CNY", "JPY", "USD"]

    rows = []

    # Generate ~25 business references, each with multiple documents and fee lines
    for i in range(25):
        ref_no = f"REF202604{i+1:04d}"
        customer = customers[i % 5]
        dept = departments[i % 5]
        currency = currencies[i % 3]
        product_name, hs_code = products[i % 20]
        part_no = f"PN-{random.randint(10000, 99999):05d}"
        cert_no = f"CERT-{random.randint(20200001, 20209999)}"

        # Each ref has 1-4 documents
        num_docs = random.randint(1, 4)
        # Avoid duplicate doc types within same ref
        available_types = list(DOC_TYPES)
        random.shuffle(available_types)
        ref_doc_types = available_types[:num_docs]

        for dt in ref_doc_types:
            doc_no = f"{DOC_PREFIX[dt]}-{random.randint(202400001, 202499999)}"
            day = random.randint(1, 28)
            date = f"2026-04-{day:02d}"
            mawb_num = random.randint(21, 99)
            mawb = f"MAWB-{mawb_num:02d}"
            hawb_num = 1100 + random.randint(0, 500)
            hawb = f"HAWB-{hawb_num}"
            cdf_no = f"CDF24{10001 + random.randint(0, 9999):05d}"
            cust_po = f"PO-{24015 + i * 7 + random.randint(0, 6):05d}"
            fee_type = "有偿" if random.randint(1, 10) > 2 else "无偿"

            # Document-level aggregate fields
            decl_qty = random.randint(1, 5)
            weight = round(random.uniform(150, 2500), 1)
            net_weight = round(weight * random.uniform(0.85, 0.98), 1)

            # Pick 2-5 fee items for this document
            available_fees = DOC_FEES[dt]
            num_fees = random.randint(2, min(5, len(available_fees)))
            doc_fee_names = random.sample(available_fees, num_fees)

            doc_total_in_tax = 0.0
            doc_total_ex_tax = 0.0

            for fn in doc_fee_names:
                tax_rate = FEE_TAX_RATES.get(fn, 0.06)
                amount_in_tax = round(random.uniform(100, 3000), 2)
                amount_ex_tax = round(amount_in_tax / (1 + tax_rate), 2)

                doc_total_in_tax += amount_in_tax
                doc_total_ex_tax += amount_ex_tax

                row = {
                    "refNo": ref_no,
                    "docType": dt,
                    "docNo": doc_no,
                    "date": date,
                    "customer": customer,
                    "custOrderNo": cust_po,
                    "mawb": mawb,
                    "hawb": hawb,
                    "cdfNo": cdf_no,
                    "dept": dept,
                    "currency": currency,
                    "feeName": fn,
                    "feeType": fee_type,
                    "productName": product_name,
                    "hsCode": hs_code,
                    "partNo": part_no,
                    "certNo": cert_no,
                    "amountInTax": amount_in_tax,
                    "amountExTax": amount_ex_tax,
                    "taxRate": tax_rate,
                    "declQty": decl_qty,
                    "weight": weight,
                    "netWeight": net_weight,
                    "invoiceAmount": round(doc_total_in_tax, 2),
                    "customsDuty": round(doc_total_in_tax * random.uniform(0, 0.12), 2),
                    "vat": round(doc_total_ex_tax * tax_rate, 2),
                }
                rows.append(row)

    return rows


MOCK_BILL_DATA = _generate_mock_data()


def _example_templates():
    return [
        {
            "name": "费用明细清单",
            "report_type": "list",
            "is_example": True,
            "row_fields": json.dumps([
                "业务参考号", "单据类型", "单据编号", "日期", "客户名称",
                "费用名称", "费用分类", "币制",
                "含税金额", "不含税金额", "税率",
            ]),
            "col_fields": "[]",
            "value_fields": "[]",
            "filter_tree": None,
            "sort_configs": "[]",
            "style_config": "{}",
        },
        {
            "name": "按费用名称汇总",
            "report_type": "group",
            "is_example": True,
            "row_fields": json.dumps([
                "费用名称",
                "客户名称",
            ]),
            "col_fields": "[]",
            "value_fields": json.dumps([
                {"field": "含税金额", "agg": "SUM"},
                {"field": "不含税金额", "agg": "SUM"},
            ]),
            "filter_tree": None,
            "sort_configs": "[]",
            "style_config": "{}",
        },
        {
            "name": "客户费用交叉分析",
            "report_type": "cross",
            "is_example": True,
            "row_fields": json.dumps(["费用名称"]),
            "col_fields": json.dumps(["客户名称"]),
            "value_fields": json.dumps([{"field": "含税金额", "agg": "SUM"}]),
            "filter_tree": None,
            "sort_configs": "[]",
            "style_config": "{}",
        },
        {
            "name": "综合账单包",
            "report_type": "multi",
            "is_example": True,
            "row_fields": json.dumps(["费用名称"]),
            "col_fields": "[]",
            "value_fields": json.dumps([{"field": "含税金额", "agg": "SUM"}]),
            "filter_tree": None,
            "sort_configs": "[]",
            "style_config": "{}",
        },
    ]


def init_seed_data():
    if Template.query.filter_by(is_example=True).count() > 0:
        return
    for tmpl in _example_templates():
        db.session.add(Template(**tmpl))
    db.session.commit()
