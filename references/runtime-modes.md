# 三种运行时模式 · A / B / C

本 skill **默认且主力做 Mode A**（已与用户锁定）。B/C 是按需扩展，骨架（抽取器 + 注入器 + 主题继承 + system prompt）完全共用，只换"答案从哪来"那一段。

| 维度 | A · BYOK 纯前端 | B · 代理后端 | C · 离线预生成 |
|---|---|---|---|
| 密钥位置 | 用户浏览器 localStorage | 服务端（Worker/serverless） | 无 key |
| 后端 | 无 | 一个轻代理 | 无 |
| 可公开分享 | 需对方各自填 key | ✅ 任何人直接用 | ✅ 完全可分享 |
| 答新问题 | ✅ 活 LLM | ✅ 活 LLM | ❌ 仅预设范围 |
| 网络 | 浏览器直连厂商 | 浏览器→代理→厂商 | 无需联网 |
| 主要风险 | key 暴露给该浏览器使用者 / CORS | 代理被滥用（需限流/鉴权） | 答不了预设外的问题 |
| 适用 | 自用 / 发给信任的人各自填 key | 对外公开看板 | 纯离线、强分享、零成本 |

## Mode A（当前实现）

`assets/strategy-brain.js` 即是。面板 ⚙ 收 key 存 localStorage，`fetch` 直连 OpenAI 兼容
`/chat/completions`，流式渲染。CORS 实测：通义千问 DashScope compatible-mode 浏览器直连**未被拦截**
（坏 key 返回干净 401 而非 CORS error）。Moonshot / DeepSeek 若遇 CORS，面板会给出"换厂商 / 用本地服务器打开 / 切代理"的提示。

## Mode B（需公开分享时的扩展）

把 widget 的 `activeProvider().url` 改成你的代理地址，代理持 key 转发。最小代理（Cloudflare Worker）骨架：

```js
export default {
  async fetch(req, env) {
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const body = await req.text();
    const r = await fetch("https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + env.LLM_KEY },
      body
    });
    return new Response(r.body, { status: r.status, headers: { ...cors, "Content-Type": "text/event-stream" } });
  }
};
```
代理务必加：来源域名白名单、速率限制、（可选）一次性 token，否则会被白嫖。
widget 端把 `S.apiKey` 留空或换成代理签发的临时 token，`baseURL` 指向 Worker。

## Mode C（纯离线扩展）

注入前用一次 LLM 把整页扩成 ~20-40 条 Q&A 库写进 `window.__SBAI__.faq`，widget 端关闭 `fetch`，
改成浏览器内关键词/轻量向量检索匹配最近 Q。代价：答不了预设外问题（即 V4 现状的强化版）。
仅在"强分享 + 零 key + 零成本"硬约束下采用。
