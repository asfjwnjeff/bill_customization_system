# 账单主体开放接口文档

**Base URL:** `http://43.240.126.20:51377/prod-api`

---

## 1. 查询已配置的自定义字段

查询账单主体扩展字段的配置列表，COS 系统可依据此列表了解需要推送哪些自定义字段。

### 基本信息

| 项目 | 内容 |
|------|------|
| **接口路径** | `/openApi/billingEntity/extFields` |
| **请求方式** | `GET` |
| **Content-Type** | `application/json` |

### 请求参数

无

### 请求示例

```bash
curl -X GET "http://43.240.126.20:51377/prod-api/openApi/billingEntity/extFields"
```

### 响应参数

返回 `List<BillingEntityExtField>`，每个元素字段如下：

| 字段名 | 类型 | 说明 |
|--------|------|------|
| `id` | Long | 扩展字段ID |
| `cosTableName` | String | COS 来源表名 |
| `cosTableField` | String | COS 来源表字段名 |
| `chineseName` | String | 字段中文名称 |
| `createTime` | String | 创建时间 |
| `updateTime` | String | 更新时间 |

### 响应示例

```json
{
  "code": 200,
  "msg": "操作成功",
  "data": [
    {
      "id": 1,
      "cosTableName": "cos_order",
      "cosTableField": "department",
      "chineseName": "部门",
      "createTime": "2026-05-18 10:00:00",
      "updateTime": "2026-05-18 10:00:00"
    },
    {
      "id": 2,
      "cosTableName": "cos_order",
      "cosTableField": "plant",
      "chineseName": "工厂",
      "createTime": "2026-05-18 10:00:00",
      "updateTime": "2026-05-18 10:00:00"
    }
  ]
}
```

### 业务说明

- COS 系统调用此接口获取已配置的扩展字段列表
- 根据返回的 `cosTableField` 和 `chineseName`，COS 知道需要以什么键名推送哪些字段值
- 扩展字段由管理端配置，COLE 不需要感知具体是哪些字段

---

## 2. COS 推送订单数据

COS 系统推送订单的自定义字段数据。

### 基本信息

| 项目 | 内容 |
|------|------|
| **接口路径** | `/openApi/billingEntity/pushOrder` |
| **请求方式** | `POST` |
| **Content-Type** | `application/json` |

### 请求参数

| 字段名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| `businessReferenceNumber` | String | **是** | 业务参考编号 |
| `customerName` | String | **是** | 客户名称 |
| `customerCode` | String | **是** | 客户代码 |
| `fieldValues` | Map\<String, String\> | 否 | 自定义字段键值对，key 对应扩展字段的 `cosTableField`，**每个 value 支持逗号分隔的多值** |

### 请求示例

```bash
curl -X POST "http://43.240.126.20:51377/prod-api/openApi/billingEntity/pushOrder" \
  -H "Content-Type: application/json" \
  -d '{
    "businessReferenceNumber": "BRN20260518001",
    "customerName": "某科技有限公司",
    "customerCode": "CUST001",
    "fieldValues": {
      "department": "D1,D2",
      "plant": "P1,P2,P3",
      "warehouse": "WH001"
    }
  }'
```

#### fieldValues 多值说明

- 每个字段值支持**逗号分隔的多值格式**，如 `"D1,D2"`