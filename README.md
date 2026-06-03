# embedded-strategy-brain

> 把一张**做完的高信息密度 HTML 看板**一键升级成「带活问答 AI 的看板」。
> A Claude Code / Claude Agent **Skill** that turns any finished high-information-density
> HTML dashboard into one with a live, self-learning Q&A AI in a right-side panel.

注入一个**智能问答面板**：AI 自学整页全文当知识库，用看板作者的口吻回答读者的任意追问，
视觉自动继承原图的设计 token。这是高密度看板流水线的**收尾增强层**——把"单向陈列"变成"双向对话"。

![flow](https://img.shields.io/badge/mode-BYOK%20pure%20frontend-E7C97C) ![license](https://img.shields.io/badge/license-MIT-blue)

## 它做什么

```bash
python3 scripts/inject_brain.py 你的看板.html --hide-legacy ".fab,#brain,#overlay"
# → 产出 你的看板_brain.html（非破坏 sidecar）
```

打开产物 → 右下「唤醒策略大脑」→ ⚙ 填入你自己的 API Key → 开问。

## 三个设计支柱

1. **运行时读 live DOM 自学全文** — 每次提问现抓 `document.body.innerText`，**零陈旧、单一真相源**；
   改了看板内容无需重新注入。
2. **主题自动继承** — `getComputedStyle` 嗅探宿主页 `:root`（`--gold/--bg0/--txt/--violet…`），
   面板自动匹配原图美学，嗅不到回退珠宝色板。
3. **Mode A · BYOK 纯前端** — 用户自带 API Key，只存浏览器 `localStorage`，**绝不写入 HTML、绝不上传**；
   零后端，任何静态托管或本地都能跑。默认接 OpenAI 兼容厂商（通义千问 / Moonshot / DeepSeek / 自定义）。

## 结构

| 路径 | 作用 |
|---|---|
| `SKILL.md` | Skill 定义（frontmatter + 工作流 + guardrails） |
| `scripts/inject_brain.py` | 非破坏注入器：轻量蒸馏启动问题 + 内联 widget |
| `assets/strategy-brain.js` | 自包含 widget：读 DOM + 主题嗅探 + BYOK + OpenAI 兼容流式聊天 |
| `references/runtime-modes.md` | A/B/C 三模式对比 + Mode B 代理（需公开分享时） |
| `references/system-prompt.md` | system prompt 模板与"像作者本人"调优 |
| `references/knowledge-schema.md` | 知识抽取边界与可选结构化增强 |
| `examples/` | 合成示例看板 + 注入产物 |

## 安装为 Skill

clone 后软链到你的 skills 目录：
```bash
git clone https://github.com/<org>/embedded-strategy-brain.git
ln -s "$PWD/embedded-strategy-brain" ~/.claude/skills/embedded-strategy-brain
```

## 安全

- API key 永不写入任何被注入的文件，永不上传，只存使用者浏览器 localStorage。
- 默认非破坏（sidecar）；`--in-place` 会先备份 `.bak`。
- 需要**公开分享给无 key 读者**时，用 Mode B 代理后端（见 `references/runtime-modes.md`），不要把 key 放进前端。

## License

MIT
