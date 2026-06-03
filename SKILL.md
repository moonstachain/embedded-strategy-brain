---
name: embedded-strategy-brain
description: >-
  把一张「做完的高信息密度 HTML 看板/驾驶舱/战略图」升级成「带活问答 AI 的看板」。
  注入器自动让 AI 自学整页全文为知识库，在页面右侧生成一个主题自动匹配原图美学的智能问答面板，
  用看板作者的口吻回答任意追问。Mode A · BYOK 纯前端：用户自带 API Key，密钥只存浏览器 localStorage，
  绝不写入 HTML，零后端，任何静态托管/本地都能跑；默认接 OpenAI 兼容厂商（通义千问/Moonshot/DeepSeek/自定义）。
  触发词：嵌入式策略大脑、给看板加问答 AI、给 HTML 加智能问答、右侧问答助手、看板自学问答、
  策略大脑注入、embed strategy brain、给 dashboard 加 chatbot、让这张图能对话、唤醒策略大脑。
  常接在 high-info-density-dashboard-designer / hybrid-expert-brain-strategy 产出之后做收尾增强。
  不要用于：从零写看板（那是 dashboard designer）、纯静态 FAQ（本 skill 是活 LLM）、
  需要公开分享给无 key 用户（那需 Mode B 代理，见 references）。
---

# 嵌入式策略大脑 AI · Embedded Strategy Brain

把任意**已完工**的高信息密度 HTML，一键升级成**会对话的看板**：右侧滑出一个智能问答面板，
AI 自学整页全文当知识库，用看板作者的口吻回答读者的任意追问，且视觉自动继承原图的设计 token。

这是高密度看板流水线的**收尾增强层**——把"单向陈列"变成"双向对话"。

## 核心契约（先读）

1. **运行时模型 = Mode A · BYOK 纯前端**（已与用户锁定）
   - 面板首次使用弹窗收**用户自己的 API Key** → 存 `localStorage` → 浏览器直连 LLM。
   - **密钥红线**：API key **绝不**写进 HTML、绝不上传、绝不落盘。注入器从不接收 key。
   - 零后端，任何静态托管或本地 `file://`/`http://` 都能跑。
2. **知识自学在运行时**：widget 在浏览器里读 **live DOM**（`document.body.innerText`，剔除自身），
   每次提问都现取，**零陈旧**——改了看板内容无需重新注入。注入器只做轻量蒸馏（启动问题）。
3. **主题自动继承**：widget 用 `getComputedStyle` 嗅探宿主页 `:root` 的 `--gold/--bg0/--txt/--violet…`
   等常见 token，匹配原图美学；嗅不到则回退珠宝色板。**不破坏**原页面。
4. **非破坏交付**：默认写 sidecar `<name>_brain.html`，不动原文件（`--in-place` 才改写并自动 `.bak`）。
5. **旧静态面板共存**：若原页已有静态"策略大脑"FAQ（如 `.fab`/`#brain`），用 `--hide-legacy "选择器"` 隐藏，避免双面板。
6. **默认厂商**：通义千问（Qwen / DashScope，OpenAI 兼容），面板可切 Moonshot / DeepSeek / 自定义。
   实测 DashScope compatible-mode 浏览器直连**不被 CORS 拦截**。

## 何时用 / 不用

- ✅ 用：用户做完一张高密度 HTML（看板/驾驶舱/战略图/报告），想让它"能被问"。
- ✅ 用：用户说"给这张图加个右侧问答 AI / 让看板能对话 / 唤醒策略大脑"。
- ❌ 不用：从零设计看板 → `high-info-density-dashboard-designer`。
- ❌ 不用：只要一组写死的 FAQ（无活 LLM）→ 直接手写静态 `<aside>`。
- ❌ 不用：要公开分享给**没有 key** 的读者 → 需 Mode B 代理后端，见 `references/runtime-modes.md`。

## 工作流

### 1. 确认输入与意图
拿到目标 HTML 路径。确认：①要不要隐藏原页已有静态面板 ②默认厂商 ③品牌名（默认"策略大脑"）。
若用户没指定，用默认值并在交付时说明。

### 2. 注入
``bash
python3 scripts/inject_brain.py "目标.html" \
  --brand "策略大脑" \
  --provider qwen \
  --hide-legacy ".fab,#brain,#overlay"   # 仅当原页有静态面板时
# 产物：目标_brain.html（sidecar，非破坏）
``
注入器会自动：解析 title、**复用原页已有的静态 Q 作启动问题**（没有则从 h1/h2/h3 派生）、
内联 widget（JS+CSS 自包含）、写 `window.__SBAI__` 配置、插入 `</body>` 前。

常用选项：`--in-place`（改写原文件+备份）、`--starters "Q1||Q2||Q3"`（手动指定启动问题）、
`--max-chars 28000`（喂模型的全文字符上限）、`--out PATH`。

### 3. 验真（必做，到 verified-level）
浏览器打开产物，确认：
- 右下 FAB "唤醒策略大脑" 出现，点击右侧面板滑入，视觉与原图一致；
- 面板顶部显示"已自学《标题》全文"，启动问题 chips 正确；
- 点 ⚙ 填入**测试 key**，问一句 → 流式答出、且答案引用的是**本看板**的内容/数字；
- 控制台无报错；旧静态面板已隐藏（若指定）。
- 优先用浏览器预览 + `preview_eval` 验证请求 payload 的 system prompt 含本页知识、Bearer 头存在。

### 4. 进化
产出 Evolution Note。N≥2 不同结构的看板都跑通后，再考虑把 70% 骨架沉淀进模板。

## 文件结构

- `scripts/inject_brain.py` — 注入器（stdlib + bs4 可选，轻量蒸馏 + 非破坏写出）
- `assets/strategy-brain.js` — 自包含 widget（运行时读 DOM + 主题嗅探 + BYOK + OpenAI 兼容流式聊天）
- `references/runtime-modes.md` — A/B/C 三模式对比 + Mode B 代理部署指引（需公开分享时）
- `references/system-prompt.md` — system prompt 模板与"像作者本人"的调优要点
- `references/knowledge-schema.md` — 知识抽取的边界与可选结构化增强

## Guardrails

- 永远不把 API key 写进 HTML 或任何被注入的文件。
- 默认非破坏（sidecar）；`--in-place` 必须先备份。
- 注入前检查是否已注入过（`window.__SBAI__` 标记），避免重复。
- widget 全部 ID/class 用 `sbai-` 命名空间，避免与宿主页冲突。
- 不替用户填 key、不替用户选厂商之外的对外暴露决策——那些是人类边界。
- 不为"显得智能"而让 widget 在无 key 时静默失败；必须引导填 key 或给出清晰错误。
