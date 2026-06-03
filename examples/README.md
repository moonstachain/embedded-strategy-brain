# Examples

- `demo-cockpit.html` — 一张**合成示例**战略看板（虚构公司 Aurora Labs，零真实数据），
  jewel-tone 风格，含 `:root` 设计 token、KPI 数字、多 section 标题，用于演示注入效果。
- `demo-cockpit_brain.html` — 上面那张图被注入策略大脑后的产物。浏览器打开 → 点右下
  「唤醒策略大脑」→ ⚙ 填入你自己的 API Key（OpenAI 兼容，默认通义千问）→ 开问。

复现：
```bash
python3 ../scripts/inject_brain.py demo-cockpit.html --out demo-cockpit_brain.html --brand "策略大脑"
```

## 验证记录（N=1 / N=2，私有看板，数据未公开）

skill 已在两张真实的高密度战略看板上验真到 verified-level（浏览器实测，看板含敏感业务数据故不公开）：
- **主题继承** ✓：`getComputedStyle` 嗅出宿主页 accent / bg / txt token，面板自动匹配原图美学。
- **整页自学** ✓：提问时实时抓 live DOM `innerText`（约 9000 字），含原图真实指标。
- **启动问题** ✓：自动复用原页已有静态 FAQ；无 FAQ 时从 h1/h2/h3 派生。
- **流式问答 round-trip** ✓：system prompt 携带本页知识 + Bearer 头 + 默认 qwen-plus + stream。
- **错误优雅降级** ✓：坏 key 返回干净 401 并提示重填。
- **CORS** ✓：通义千问 DashScope compatible-mode 浏览器直连未被拦截。
- **泛化** ✓：另一张无 section id、无静态 FAQ 的图同样注入跑通。
