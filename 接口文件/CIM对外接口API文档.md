# CIM 对外接口 API 文档

## 概述

- **Base URL**: `http://43.240.126.20:51466/prod-api`
- **认证方式**: JWT Token（Bearer Token）
- **Content-Type**: `application/json`

---

## 鉴权说明

三个接口均为**开放接口**，无需携带 Token 即可直接调用。

---

## 接口列表

### 1. 查询客户字段信息

获取指定客户关联的全部字段配置，包含字段基础属性及可选枚举值。

**GET** `/v1/fields/{customerCode}`

#### 路径参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| customerCode | String | 是 | 客户编码，如 `C20240001` |

#### 响应示例

```json
{
    "code": 200,
    "msg": "操作成功",
    "data": [
        {
            "id": 10,
            "fieldId": 5,
            "customerId": 1,
            "fieldCode": "industry_role",
            "fieldName": "产业链角色",
            "fieldType": "string",
            "controlType": "select_single",
            "required": 1,
            "sort": 1,
            "options": [
                { "label": "晶圆代工厂", "value": "晶圆代工厂" },
                { "label": "封装测试厂", "value": "封装测试厂" },
                { "label": "IDM", "value": "IDM" }
            ],
            "optionsSource": "customer"
        },
        {
            "id": 11,
            "fieldId": 8,
            "customerId": 1,
            "fieldCode": "billing_entity",
            "fieldName": "计费主体",
            "fieldType": "string",
            "controlType": "select_single",
            "required": 0,
            "sort": 2,
            "options": [],
            "optionsSource": "none"
        }
    ]
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| id | Long | 客户字段配置ID |
| fieldId | Long | 字段ID |
| customerId | Long | 客户ID |
| fieldCode | String | 字段编码（唯一标识） |
| fieldName | String | 字段名称（中文显示） |
| fieldType | String | 数据类型：`string` / `number` / `date` / `boolean` |
| controlType | String | 控件类型：`input` / `textarea` / `select_single` / `select_multi` / `date_picker` / `number_input` |
| required | Integer | 是否必填：`0`-否，`1`-是 |
| sort | Integer | 排序序号 |
| options | Array | 可选枚举值列表，每项含 `label`（显示文本）和 `value`（实际值） |
| optionsSource | String | 选项来源：`customer`-客户级覆盖，`default`-字段默认值，`none`-无选项 |

#### 错误码

| HTTP状态码 | code | 说明 |
|------------|------|------|
| 404 | 404 | 客户不存在 |
| 401 | — | 未认证或Token失效 |

---

### 2. 规则匹配

根据分类编码和业务字段进行规则匹配，返回匹配后的输出字段。

**POST** `/v1/{categoryCode}/match`

#### 路径参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| categoryCode | String | 是 | 分类编码，如 `billing_distinction` |

#### 请求体

```json
{
    "customerCode": "C20240001",
    "customerName": "XX半导体有限公司",
    "fieldValues": {
        "industryLevel": "midstream",
        "industryRole": "晶圆代工厂"
    }
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| customerCode | String | 否* | 客户代码，优先使用 |
| customerName | String | 否* | 客户名称，customerCode为空时使用 |
| fieldValues | Map | 是 | 待验证的业务字段，key为字段编码，value为字段值 |

> **\*注意**：`customerCode` 和 `customerName` 至少填写一个，两者均为空时接口返回错误。

#### 查询优先级

1. 若 `customerCode` 非空 → 使用 **分类编码 + 客户编码** 查询匹配规则
2. 若 `customerCode` 为空 → 使用 **分类编码 + 客户名称** 查询客户后匹配规则

#### 响应示例（匹配成功）

```json
{
    "code": 200,
    "msg": "操作成功",
    "data": {
        "matched": true,
        "outputs": {
            "billing_entity": "泓明贸易（上海）有限公司",
            "settlement_entity": "泓明（上海）有限公司"
        },
        "ruleId": 1,
        "ruleName": "半导体-晶圆代工-计费区分规则"
    }
}
```

#### 响应示例（未匹配）

```json
{
    "code": 200,
    "msg": "操作成功",
    "data": {
        "matched": false
    }
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| matched | Boolean | 是否匹配成功 |
| outputs | Map | 匹配成功时返回，输出字段映射（key为字段编码，value为输出值） |
| ruleId | Long | 匹配成功时返回，命中的规则ID |
| ruleName | String | 匹配成功时返回，命中的规则名称 |

#### 错误码

| HTTP状态码 | code | 说明 |
|------------|------|------|
| 400 | 500 | 分类编码为空 / 待验证业务字段为空 / 客户代码与客户名称同时为空 |
| 404 | 404 | 分类编码不存在 / 客户不存在 |

---

### 3. 查询客户规则信息

获取指定客户关联的全部规则配置，包含条件树和输出配置。

**GET** `/v1/rules/{customerCode}`

#### 路径参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| customerCode | String | 是 | 客户编码，如 `C20240001` |

#### 响应示例

```json
{
    "code": 200,
    "msg": "操作成功",
    "data": [
        {
            "id": 1,
            "ruleName": "半导体-晶圆代工-计费区分规则",
            "categoryId": 1,
            "categoryName": "计费区分",
            "customerId": 1,
            "customerCode": "C20240001",
            "customerName": "XX半导体有限公司",
            "status": 1,
            "priority": 10,
            "conditions": {
                "items": [
                    {
                        "type": "condition",
                        "logicalOperator": null,
                        "sort": 1,
                        "fieldId": 12,
                        "fieldCode": "industryLevel",
                        "fieldName": "产业链层级",
                        "operator": "equals",
                        "fieldValue": "midstream"
                    },
                    {
                        "type": "condition",
                        "logicalOperator": "AND",
                        "sort": 2,
                        "fieldId": 5,
                        "fieldCode": "industryRole",
                        "fieldName": "产业链角色",
                        "operator": "in",
                        "fieldValue": "[\"晶圆代工厂\",\"IDM\"]"
                    },
                    {
                        "type": "group",
                        "logicalOperator": "OR",
                        "sort": 3,
                        "items": [
                            {
                                "type": "condition",
                                "logicalOperator": null,
                                "sort": 1,
                                "fieldId": 15,
                                "fieldCode": "enterpriseScale",
                                "fieldName": "企业规模",
                                "operator": "equals",
                                "fieldValue": "大型"
                            }
                        ]
                    }
                ]
            },
            "outputs": [
                {
                    "id": 5,
                    "fieldId": 8,
                    "fieldCode": "billing_entity",
                    "fieldName": "计费主体",
                    "outputValue": "泓明贸易（上海）有限公司",
                    "sort": 1
                },
                {
                    "id": 6,
                    "fieldId": 9,
                    "fieldCode": "settlement_entity",
                    "fieldName": "结算主体",
                    "outputValue": "泓明（上海）有限公司",
                    "sort": 2
                }
            ]
        }
    ]
}
```

#### 响应字段说明

**规则基本信息**

| 字段 | 类型 | 说明 |
|------|------|------|
| id | Long | 规则ID |
| ruleName | String | 规则名称 |
| categoryId | Long | 分类ID |
| categoryName | String | 分类名称 |
| customerId | Long | 客户ID |
| customerCode | String | 客户编码 |
| customerName | String | 客户名称 |
| status | Integer | 状态：`0`-停用，`1`-启用 |
| priority | Integer | 优先级（数字越小越优先匹配） |
| conditions | Object | 规则条件树 |
| outputs | Array | 规则输出列表 |

**条件树结构**

`conditions.items` 为顶层条件列表，每项类型为 `condition` 或 `group`：

| 字段 | 类型 | 条件类型 | 说明 |
|------|------|----------|------|
| type | String | 通用 | `condition`-条件，`group`-条件组 |
| logicalOperator | String | 通用 | 与前一条件的逻辑关系：`AND` / `OR`（首项为null） |
| sort | Integer | 通用 | 排序 |
| fieldId | Long | condition | 匹配的字段ID |
| fieldCode | String | condition | 字段编码 |
| fieldName | String | condition | 字段名称 |
| operator | String | condition | 操作符：`equals` / `not_equals` / `contains` / `not_contains` / `in` / `not_in` / `greater_than` / `less_than` / `greater_equals` / `less_equals` / `starts_with` / `ends_with` / `is_empty` / `is_not_empty` / `between` |
| fieldValue | String | condition | 条件值（多值时JSON数组格式，如 `["A","B"]`） |
| items | Array | group | 子条件列表（嵌套递归结构） |

**输出列表**

| 字段 | 类型 | 说明 |
|------|------|------|
| id | Long | 输出配置ID |
| fieldId | Long | 输出目标字段ID |
| fieldCode | String | 字段编码 |
| fieldName | String | 字段名称 |
| outputValue | String | 输出值（多值时JSON数组格式） |
| sort | Integer | 排序 |

#### 无规则时的响应

```json
{
    "code": 200,
    "msg": "该客户暂无关联规则",
    "data": []
}
```

#### 错误码

| HTTP状态码 | code | 说明 |
|------------|------|------|
| 404 | 404 | 客户不存在 |

---

### 4. 查询字段规则输出值

查询指定字段在所有规则输出中的全部不同值，返回去重后的字符串数组。

**GET** `/v1/{fieldCode}/values`

#### 路径参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| fieldCode | String | 是 | 字段编码，如 `billingDimension` |

#### 响应示例

```json
{
    "code": 200,
    "msg": "操作成功",
    "data": ["billto", "shipto", "payer"]
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| data | Array\<String\> | 该字段在规则输出中的所有不同值（去重） |

#### 空结果时的响应

```json
{
    "code": 200,
    "msg": "操作成功",
    "data": []
}
```

#### 错误码

| HTTP状态码 | code | 说明 |
|------------|------|------|
| 400 | 500 | 字段编码为空 |
| 404 | 404 | 字段不存在 |

---

## 公共错误码

| HTTP状态码 | code | 说明 |
|------------|------|------|
| 200 | 200 | 操作成功 |
| 400 | 500 | 参数校验失败 |
| 404 | 404 | 资源不存在 |
| 500 | 500 | 服务器内部异常 |
