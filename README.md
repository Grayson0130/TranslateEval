# TranslateEval — AI Translation Quality Evaluator

基于 MQM 框架的 AI 翻译质量评估系统。前端使用 Next.js 15，后端使用本地 Dify 1.13 Workflow + Ollama（mistral-small3.2）。

---

## 系统架构

```
浏览器 (Next.js 前端)
    │
    │  POST /api/evaluate
    ▼
Next.js API Route (服务端代理)   ← API Key 只存在这里
    │
    │  POST http://192.168.66.25/v1/workflows/run
    ▼
Dify 1.13 Workflow
    │
    │  调用本地模型
    ▼
Ollama (mistral-small3.2)
```

---

## 前置条件

| 依赖 | 版本要求 | 说明 |
|------|---------|------|
| Node.js | ≥ 18.17 | 推荐 20 LTS |
| npm | ≥ 9 | 随 Node.js 附带 |
| Dify | 1.13.0 | 已部署在 192.168.66.25 |
| Ollama | 任意版本 | mistral-small3.2 已拉取 |

---

## 部署步骤

### 第一步：准备 Dify Workflow

1. 登录 Dify（http://192.168.66.25）
2. **Studio → 创建应用 → 导入 DSL**
3. 选择 `translation-evaluator-dify-workflow.yml`（项目根目录附带）
4. 导入后进入工作室，点击右上角**发布**
5. 点击左侧**访问 API**，复制 API Key（`app-xxx...`）

### 第二步：配置环境变量

```bash
# 复制模板
cp .env.local.example .env.local

# 编辑 .env.local，填入你的实际 Key
# DIFY_API_BASE=http://192.168.66.25/v1
# DIFY_API_KEY=app-jJSmckYktMK7bkrTkMFG90qm
```

> ⚠️ `.env.local` 已在 `.gitignore` 中，不会被提交到 Git。

### 第三步：安装依赖

```bash
npm install
```

### 第四步：启动开发服务器

```bash
npm run dev
```

浏览器访问 **http://localhost:3000**

### 第五步（可选）：生产构建

```bash
npm run build
npm run start
```

---

## 项目结构

```
translate-eval/
├── app/
│   ├── api/
│   │   └── evaluate/
│   │       └── route.ts          # 服务端代理，持有 API Key
│   ├── globals.css               # Tailwind + shadcn CSS 变量
│   ├── layout.tsx                # 根布局
│   └── page.tsx                  # 主页面（输入 + 结果）
├── components/
│   ├── ui/                       # shadcn/ui 组件
│   │   ├── badge.tsx
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── label.tsx
│   │   ├── progress.tsx
│   │   ├── select.tsx
│   │   ├── separator.tsx
│   │   ├── skeleton.tsx
│   │   ├── table.tsx
│   │   ├── textarea.tsx
│   │   └── tooltip.tsx
│   └── ResultsTable.tsx          # 评估结果表格 + 汇总面板
├── lib/
│   ├── dify-client.ts            # API 调用 + CSV 解析 + 批量评估引擎
│   ├── evaluation-store.ts       # Zustand 全局状态
│   └── utils.ts                  # cn() 工具函数
├── .env.local                    # 🔒 本地密钥（勿提交）
├── .env.local.example            # 环境变量模板
├── .gitignore
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── translation-evaluator-dify-workflow.yml   # Dify DSL
```

---

## 测试流程

### 1. 冒烟测试（单条）

打开 http://localhost:3000

- Source Language：**Chinese (Simplified)**
- Target Language：**English**
- Source Text：`这是一条测试文本`
- Translation：`This is a text for testing`
- 点击 **Evaluate Translation Quality**

**预期结果：**
- Score: ~95，Verdict: Publish-Ready
- Comments 中有简短评价
- Corrected Text 与原译文相同或略有修改

---

### 2. API Route 直接测试（curl）

```bash
curl -X POST http://localhost:3000/api/evaluate \
  -H "Content-Type: application/json" \
  -d '{
    "source_text": "人工智能正在改变世界。",
    "target_text": "Artificial intelligence is changing the world.",
    "source_lang": "Chinese (Simplified)",
    "target_lang": "English"
  }'
```

**预期响应：**
```json
{
  "ok": true,
  "result": {
    "score": 97,
    "verdict": "Publish-Ready",
    "comments": "...",
    "corrected_text": "...",
    "errors": [],
    "error_count": 0,
    ...
  }
}
```

---

### 3. 批量 CSV 测试

准备 `test.csv`：

```csv
source,target
这是一个好产品,This is a good product
人工智能改变世界,AI change the world
请勿在此吸烟,No smoking allowed in this area
```

在页面上点击**上传 CSV**，选择该文件，点击评估。

**预期：**
- 3 条同时加载，进度条更新
- 第 2 条"AI change the world"应得 Flawed（缺少 is/are）

---

### 4. Guidelines 测试

- Source Language：**English**
- Target Language：**Chinese (Simplified)**
- Source Text：`Click the button`
- Translation：`点击按钮`
- Guidelines：`"button" 必须翻译为"按键"而非"按钮"`
- 评估后应看到 Terminology 类型的 MAJOR 错误

---

## 常见问题

### Q: 启动后页面空白

检查 `app/layout.tsx` 是否存在，`globals.css` 是否导入。

### Q: API 调用返回 500

```bash
# 检查 Dify 是否可达
curl http://192.168.66.25/v1/info

# 检查 .env.local 是否有 Key
cat .env.local
```

### Q: Workflow 运行超时

mistral-small3.2 本地推理约需 15-60 秒。如需加快速度，在 Dify Workflow 编辑器里将模型改为更快的选项，或在 next.config.ts 中调大超时：

```ts
// next.config.ts
export default {
  experimental: {
    serverActions: { bodySizeLimit: '2mb' },
  },
  // API Route 默认超时 30s，如需延长：
  // 在 route.ts 里加 export const maxDuration = 120;
};
```

### Q: CORS 错误

前端调用的是 `/api/evaluate`（同源），不存在跨域。如果看到 CORS 错误，说明前端在直接调用 Dify，检查 `dify-client.ts` 中 fetch 的 URL 是否为 `/api/evaluate`。
