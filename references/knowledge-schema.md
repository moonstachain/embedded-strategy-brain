# 知识抽取的边界与可选结构化增强

## 默认：运行时读 live DOM（零陈旧）

widget 的 `pageKnowledge()` 在**每次提问时**克隆 `document.body`，剔除 `#sbai-root / script / style /
noscript / svg`，取 `innerText`，去重压缩，截到 `maxChars`（默认 28000 字符）。

为什么不在注入时把文本写死进 HTML：
- **零陈旧**：改了看板内容（哪怕手改一个数字），无需重新注入，问答自动跟随。
- **单一真相源**：页面本身就是知识库，不存在"抽取副本 vs 原文"漂移（参见 schema drift 教训）。
- **动画数值已就绪**：count-up 类动画在用户开问时早已跑完，innerText 取到的是最终真值。

代价：纯文本丢失了部分结构语义（哪个数字属于哪个 section）。实测对高密度看板影响很小，
因为 innerText 保留阅读顺序 + 标题层级，模型能自行重建结构。

## 注入时的轻量蒸馏（仅做启动问题）

`inject_brain.py` 只做：
1. 取 `<title>`；
2. **复用原页已有静态 Q**（`.q / .qa .q / [data-q]`）作启动问题——这是最高质量的种子；
3. 没有静态 Q 时，从 `h1/h2/h3` 派生 `讲讲「…」`（长度 4–28 字过滤）。

不做深度结构抽取，因为知识在运行时已由 DOM 提供。

## 可选结构化增强（按需，未默认开启）

若某类看板需要更强的"结构化问答"（例如"列出所有 5/5 评分的战役"），可在注入时额外抽一份
紧凑结构对象塞进 `window.__SBAI__.kb`，并在 system prompt 里附上：

```json
{
  "metrics": [{"label": "头部客户集中度", "value": "38%", "section": "风险"}],
  "sections": [{"id": "battles", "title": "三大战役", "summary": "…"}]
}
```

这是 30% specialization 的落点，不进 70% 骨架。`data-target` 数值可由抽取器读出补进 `metrics`。
仅当默认纯文本问答在某领域明显不够时再加，避免过度工程。
