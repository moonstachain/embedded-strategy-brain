/* ============================================================================
 * 嵌入式策略大脑 AI · Embedded Strategy Brain  (Mode A · BYOK pure-frontend)
 * ----------------------------------------------------------------------------
 * Self-contained, dependency-free chat widget injected into any finished
 * high-info-density HTML dashboard. It "self-learns" the page by reading the
 * live DOM at question time (zero-staleness), inherits the host page's design
 * tokens so it matches the dashboard's aesthetic, and talks to any
 * OpenAI-compatible chat endpoint with a user-supplied key (never hardcoded).
 *
 * Config is provided by the injector via window.__SBAI__ (optional).
 * Everything degrades to sensible defaults if config is absent.
 * ==========================================================================*/
(function () {
  "use strict";
  if (window.__SBAI_MOUNTED__) return;
  window.__SBAI_MOUNTED__ = true;

  var CFG = window.__SBAI__ || {};
  var TITLE = CFG.title || document.title || "本看板";
  var BRAND = CFG.brand || "策略大脑";
  var STARTERS = CFG.starters || [];
  var LS_KEY = "sbai_settings_v1";

  // OpenAI-compatible providers. Default = 通义千问 (Qwen / DashScope).
  var PROVIDERS = {
    qwen: { label: "通义千问 Qwen", url: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", model: "qwen-plus" },
    moonshot: { label: "Moonshot Kimi", url: "https://api.moonshot.cn/v1/chat/completions", model: "moonshot-v1-8k" },
    deepseek: { label: "DeepSeek", url: "https://api.deepseek.com/v1/chat/completions", model: "deepseek-chat" },
    custom: { label: "自定义 (OpenAI 兼容)", url: "", model: "" }
  };

  /* ---- settings (localStorage; key NEVER baked into HTML) ---------------- */
  function loadCfg() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveCfg(c) { try { localStorage.setItem(LS_KEY, JSON.stringify(c)); } catch (e) {} }
  var S = loadCfg();
  if (!S.provider) S.provider = CFG.defaultProvider || "qwen";

  /* ---- theme inheritance: sniff host page CSS vars, fall back to jewel --- */
  function cssVar(names, fb) {
    var cs = getComputedStyle(document.documentElement);
    for (var i = 0; i < names.length; i++) {
      var v = cs.getPropertyValue(names[i]).trim();
      if (v) return v;
    }
    return fb;
  }
  var T = {
    bg0:   cssVar(["--bg0", "--bg", "--background"], "#0c0a14"),
    bg1:   cssVar(["--bg1", "--bg2", "--card"], "#161029"),
    txt:   cssVar(["--txt", "--text", "--fg"], "#f2ecf9"),
    muted: cssVar(["--muted", "--dim", "--text-2"], "#aba1c4"),
    accent:cssVar(["--gold", "--accent", "--primary", "--brand"], "#e7c97c"),
    acc2:  cssVar(["--violet", "--accent-2", "--secondary"], "#b98bf2"),
    line:  cssVar(["--line", "--border"], "rgba(255,255,255,.10)"),
    serif: cssVar(["--serif", "--font-serif"], '"Noto Serif SC",serif'),
    sans:  cssVar(["--sans", "--ui", "--font"], '"Noto Sans SC",system-ui,sans-serif')
  };

  /* ---- knowledge capture: read LIVE DOM (always in sync with the page) --- */
  function pageKnowledge() {
    var clone = document.body.cloneNode(true);
    var junk = clone.querySelectorAll("#sbai-root,script,style,noscript,svg");
    junk.forEach(function (n) { n.remove(); });
    var txt = (clone.innerText || clone.textContent || "")
      .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    var MAX = CFG.maxChars || 28000;          // budget guard for the prompt
    var truncated = txt.length > MAX;
    if (truncated) txt = txt.slice(0, MAX);
    return { text: txt, truncated: truncated };
  }

  function systemPrompt() {
    var kb = pageKnowledge();
    var tmpl = CFG.systemPrompt ||
      "你是战略看板《{title}》内嵌的「策略大脑」。规则：\n" +
      "1. 只依据下面【看板全文】回答，用看板作者的口吻——锐利、结构化、敢下判断、说中文。\n" +
      "2. 引用数字必须与看板原值一致，不得编造。看板没覆盖的就明说「这张看板未覆盖」，可给出基于常识的有限提示并标注。\n" +
      "3. 回答简洁有锋，先给判断再给依据；适合用短段落或要点。\n" +
      (kb.truncated ? "4. 注意：看板内容较长，下文可能被截断，回答时可说明。\n" : "");
    return tmpl.replace("{title}", TITLE) + "\n\n【看板全文】\n" + kb.text;
  }

  /* ---- tiny safe markdown (escape first, then minimal formatting) -------- */
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function md(s) {
    s = esc(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    s = s.replace(/^\s*[-*]\s+(.*)$/gm, "<li>$1</li>");
    s = s.replace(/(<li>[\s\S]*?<\/li>)/g, "<ul>$1</ul>");
    s = s.replace(/\n/g, "<br>");
    return s;
  }

  /* ---- styles ------------------------------------------------------------ */
  var css = "" +
"#sbai-root{--a:" + T.accent + ";--a2:" + T.acc2 + ";--bg0:" + T.bg0 + ";--bg1:" + T.bg1 + ";--txt:" + T.txt + ";--mu:" + T.muted + ";--ln:" + T.line + ";--sf:" + T.serif + ";--ss:" + T.sans + ";}" +
"#sbai-root,#sbai-root *{box-sizing:border-box}" +
"#sbai-fab{position:fixed;right:24px;bottom:24px;z-index:2147483600;display:flex;align-items:center;gap:10px;cursor:pointer;font-family:var(--ss);font-weight:700;font-size:14px;color:var(--bg0);padding:12px 18px;border-radius:40px;border:1px solid rgba(255,255,255,.25);background:linear-gradient(120deg,var(--a),var(--a2));box-shadow:0 14px 40px rgba(0,0,0,.5);transition:transform .2s ease}" +
"#sbai-fab:hover{transform:translateY(-3px) scale(1.03)}" +
"#sbai-fab .orb{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,var(--a2));box-shadow:0 0 12px 2px rgba(255,255,255,.6);animation:sbai-pulse 2.4s ease-in-out infinite}" +
"@keyframes sbai-pulse{0%,100%{opacity:.6;transform:scale(.85)}50%{opacity:1;transform:scale(1.15)}}" +
"#sbai-ov{position:fixed;inset:0;z-index:2147483640;background:rgba(4,3,10,.5);backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .3s}" +
"#sbai-ov.on{opacity:1;pointer-events:auto}" +
"#sbai-panel{position:fixed;top:0;right:0;height:100%;width:min(440px,94vw);z-index:2147483641;display:flex;flex-direction:column;font-family:var(--ss);color:var(--txt);background:linear-gradient(180deg,var(--bg1),var(--bg0));border-left:1px solid var(--ln);box-shadow:-30px 0 80px rgba(0,0,0,.6);transform:translateX(102%);transition:transform .38s cubic-bezier(.4,0,.2,1)}" +
"#sbai-panel.on{transform:translateX(0)}" +
"#sbai-hd{display:flex;align-items:center;gap:12px;padding:18px 18px 14px;border-bottom:1px solid var(--ln)}" +
"#sbai-hd .orb{width:30px;height:30px;border-radius:50%;flex:0 0 auto;background:radial-gradient(circle at 35% 30%,#fff,var(--a2));box-shadow:0 0 16px 3px var(--a)}" +
"#sbai-hd h3{font-family:var(--sf);font-weight:900;font-size:17px;margin:0;color:var(--txt)}" +
"#sbai-hd p{margin:2px 0 0;font-size:11.5px;color:var(--mu)}" +
"#sbai-hd .sp{flex:1}" +
"#sbai-hd button{background:transparent;border:1px solid var(--ln);color:var(--mu);width:32px;height:32px;border-radius:9px;cursor:pointer;font-size:16px;line-height:1;transition:.2s}" +
"#sbai-hd button:hover{color:var(--txt);border-color:var(--a)}" +
"#sbai-msgs{flex:1;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:14px;scrollbar-width:thin}" +
"#sbai-msgs::-webkit-scrollbar{width:7px}#sbai-msgs::-webkit-scrollbar-thumb{background:var(--ln);border-radius:4px}" +
".sbai-m{max-width:92%;padding:11px 14px;border-radius:14px;font-size:13.5px;line-height:1.62;word-break:break-word}" +
".sbai-m b{color:var(--a)}.sbai-m code{font-family:ui-monospace,monospace;background:rgba(255,255,255,.08);padding:1px 5px;border-radius:5px;font-size:12px}" +
".sbai-m ul{margin:6px 0;padding-left:18px}.sbai-m li{margin:3px 0}" +
".sbai-u{align-self:flex-end;background:linear-gradient(120deg,var(--a),var(--a2));color:var(--bg0);font-weight:600;border-bottom-right-radius:4px}" +
".sbai-a{align-self:flex-start;background:rgba(255,255,255,.05);border:1px solid var(--ln);border-bottom-left-radius:4px}" +
".sbai-sys{align-self:center;font-size:11.5px;color:var(--mu);text-align:center;max-width:100%}" +
".sbai-err{align-self:center;font-size:12px;color:#f0708f;background:rgba(240,112,143,.08);border:1px solid rgba(240,112,143,.3);padding:9px 12px;border-radius:10px;max-width:100%}" +
"#sbai-chips{display:flex;flex-wrap:wrap;gap:8px;padding:0 18px 4px}" +
".sbai-chip{font-size:12px;color:var(--txt);background:rgba(255,255,255,.05);border:1px solid var(--ln);padding:7px 12px;border-radius:30px;cursor:pointer;transition:.2s}" +
".sbai-chip:hover{border-color:var(--a);color:var(--a)}" +
"#sbai-comp{padding:12px 14px 16px;border-top:1px solid var(--ln);display:flex;gap:9px;align-items:flex-end}" +
"#sbai-in{flex:1;resize:none;max-height:120px;min-height:44px;background:rgba(255,255,255,.05);border:1px solid var(--ln);border-radius:12px;color:var(--txt);font-family:var(--ss);font-size:13.5px;padding:11px 13px;line-height:1.5;outline:none}" +
"#sbai-in:focus{border-color:var(--a)}" +
"#sbai-send{flex:0 0 auto;width:44px;height:44px;border-radius:12px;border:none;cursor:pointer;background:linear-gradient(120deg,var(--a),var(--a2));color:var(--bg0);font-size:18px;font-weight:800}" +
"#sbai-send:disabled{opacity:.4;cursor:not-allowed}" +
"#sbai-set{position:absolute;inset:0;z-index:5;background:linear-gradient(180deg,var(--bg1),var(--bg0));padding:20px;display:none;flex-direction:column;gap:13px;overflow-y:auto}" +
"#sbai-set.on{display:flex}" +
"#sbai-set h4{font-family:var(--sf);margin:0 0 4px;font-size:16px}" +
"#sbai-set label{font-size:12px;color:var(--mu);display:block;margin-bottom:5px}" +
"#sbai-set input,#sbai-set select{width:100%;background:rgba(255,255,255,.05);border:1px solid var(--ln);border-radius:9px;color:var(--txt);font-size:13px;padding:9px 11px;font-family:var(--ss);outline:none}" +
"#sbai-set input:focus,#sbai-set select:focus{border-color:var(--a)}" +
"#sbai-set .hint{font-size:11px;color:var(--mu);line-height:1.5}" +
"#sbai-set .row button{padding:10px 16px;border-radius:10px;border:none;cursor:pointer;font-weight:700;font-size:13px}" +
"#sbai-set .save{background:linear-gradient(120deg,var(--a),var(--a2));color:var(--bg0)}" +
"#sbai-set .cancel{background:transparent;border:1px solid var(--ln);color:var(--mu)}" +
".sbai-dots{display:inline-block}.sbai-dots span{animation:sbai-bl 1.2s infinite}.sbai-dots span:nth-child(2){animation-delay:.2s}.sbai-dots span:nth-child(3){animation-delay:.4s}" +
"@keyframes sbai-bl{0%,80%,100%{opacity:.25}40%{opacity:1}}";

  /* ---- build DOM --------------------------------------------------------- */
  var root = document.createElement("div");
  root.id = "sbai-root";
  var style = document.createElement("style"); style.textContent = css; root.appendChild(style);

  var fab = document.createElement("div");
  fab.id = "sbai-fab";
  fab.innerHTML = '<span class="orb"></span>唤醒' + BRAND;
  root.appendChild(fab);

  var ov = document.createElement("div"); ov.id = "sbai-ov"; root.appendChild(ov);

  var panel = document.createElement("div");
  panel.id = "sbai-panel";
  panel.innerHTML =
    '<div id="sbai-hd"><span class="orb"></span><div><h3>' + BRAND + '</h3>' +
      '<p>已自学《' + esc(TITLE) + '》全文 · 随便问</p></div><div class="sp"></div>' +
      '<button id="sbai-gear" title="设置">⚙</button><button id="sbai-x" title="关闭">×</button></div>' +
    '<div id="sbai-msgs"></div>' +
    '<div id="sbai-chips"></div>' +
    '<div id="sbai-comp"><textarea id="sbai-in" rows="1" placeholder="问这张看板任何问题…"></textarea>' +
      '<button id="sbai-send" title="发送">↑</button></div>' +
    '<div id="sbai-set"></div>';
  root.appendChild(panel);
  document.body.appendChild(root);

  var elOv = root.querySelector("#sbai-ov"),
      elMsgs = root.querySelector("#sbai-msgs"),
      elChips = root.querySelector("#sbai-chips"),
      elIn = root.querySelector("#sbai-in"),
      elSend = root.querySelector("#sbai-send"),
      elSet = root.querySelector("#sbai-set");

  /* ---- if host page has a prior static brain/fab, hide it (opt-in) ------- */
  if (CFG.hideLegacy) {
    var legacy = document.querySelectorAll(CFG.hideLegacy);
    legacy.forEach(function (n) { if (!root.contains(n)) n.style.display = "none"; });
  }

  /* ---- open / close ------------------------------------------------------ */
  function open() { panel.classList.add("on"); elOv.classList.add("on"); setTimeout(function(){elIn.focus();}, 300); }
  function close() { panel.classList.remove("on"); elOv.classList.remove("on"); }
  fab.addEventListener("click", open);
  elOv.addEventListener("click", close);
  root.querySelector("#sbai-x").addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

  /* ---- messages ---------------------------------------------------------- */
  var history = [];   // {role, content}
  function addMsg(role, html, cls) {
    var d = document.createElement("div");
    d.className = "sbai-m " + (cls || (role === "user" ? "sbai-u" : "sbai-a"));
    d.innerHTML = html;
    elMsgs.appendChild(d);
    elMsgs.scrollTop = elMsgs.scrollHeight;
    return d;
  }
  function note(text, cls) {
    var d = document.createElement("div");
    d.className = cls || "sbai-sys";
    d.innerHTML = text;
    elMsgs.appendChild(d); elMsgs.scrollTop = elMsgs.scrollHeight;
    return d;
  }

  function renderChips() {
    elChips.innerHTML = "";
    if (history.length > 0) return;           // hide once chatting starts
    STARTERS.slice(0, 6).forEach(function (q) {
      var c = document.createElement("div");
      c.className = "sbai-chip"; c.textContent = q;
      c.addEventListener("click", function () { elIn.value = q; send(); });
      elChips.appendChild(c);
    });
  }

  /* ---- LLM call (OpenAI-compatible, streaming) --------------------------- */
  function activeProvider() {
    var p = PROVIDERS[S.provider] || PROVIDERS.qwen;
    return {
      url: S.baseURL || p.url,
      model: S.model || p.model,
      key: S.apiKey || ""
    };
  }

  var busy = false;
  function send() {
    var q = elIn.value.trim();
    if (!q || busy) return;
    var ap = activeProvider();
    if (!ap.key || !ap.url) { openSettings(true); return; }

    addMsg("user", esc(q).replace(/\n/g, "<br>"));
    history.push({ role: "user", content: q });
    elIn.value = ""; elIn.style.height = "auto"; renderChips();

    busy = true; elSend.disabled = true;
    var bubble = addMsg("assistant", '<span class="sbai-dots"><span>●</span><span>●</span><span>●</span></span>');
    var acc = "";

    var msgs = [{ role: "system", content: systemPrompt() }].concat(history.slice(-8));

    fetch(ap.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + ap.key },
      body: JSON.stringify({ model: ap.model, messages: msgs, stream: true, temperature: 0.4 })
    }).then(function (res) {
      if (!res.ok) { return res.text().then(function (t) { throw new Error("HTTP " + res.status + " · " + t.slice(0, 200)); }); }
      var reader = res.body.getReader(), dec = new TextDecoder(), buf = "";
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) { finish(); return; }
          buf += dec.decode(r.value, { stream: true });
          var lines = buf.split("\n"); buf = lines.pop();
          lines.forEach(function (ln) {
            ln = ln.trim();
            if (!ln || ln.indexOf("data:") !== 0) return;
            var data = ln.slice(5).trim();
            if (data === "[DONE]") return;
            try {
              var j = JSON.parse(data);
              var delta = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
              if (delta) { acc += delta; bubble.innerHTML = md(acc); elMsgs.scrollTop = elMsgs.scrollHeight; }
            } catch (e) {}
          });
          return pump();
        });
      }
      return pump();
    }).catch(function (err) {
      bubble.remove();
      var msg = String(err.message || err);
      var hint = "";
      if (/Failed to fetch|NetworkError|CORS/i.test(msg))
        hint = "<br><br>多半是 <b>CORS / 网络</b> 拦截：部分厂商不允许浏览器直连。可换支持跨域的厂商，或用本地静态服务器打开本页(而非 file://)，或切到代理模式(Mode B)。";
      else if (/401|403|invalid api key|认证/i.test(msg))
        hint = "<br><br>看起来是 <b>Key 无效</b>，点 ⚙ 重填。";
      note("⚠ 调用失败：" + esc(msg) + hint, "sbai-err");
      finish();
    });

    function finish() {
      if (acc) { history.push({ role: "assistant", content: acc }); }
      busy = false; elSend.disabled = false; elIn.focus();
    }
  }

  elSend.addEventListener("click", send);
  elIn.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  });
  elIn.addEventListener("input", function () {
    elIn.style.height = "auto"; elIn.style.height = Math.min(elIn.scrollHeight, 120) + "px";
  });

  /* ---- settings drawer --------------------------------------------------- */
  function renderSettings() {
    var opts = Object.keys(PROVIDERS).map(function (k) {
      return '<option value="' + k + '"' + (S.provider === k ? " selected" : "") + '>' + PROVIDERS[k].label + '</option>';
    }).join("");
    var p = PROVIDERS[S.provider] || PROVIDERS.qwen;
    elSet.innerHTML =
      '<h4>策略大脑 · 设置</h4>' +
      '<div class="hint">密钥只存在你本机浏览器(localStorage)，<b>绝不写入 HTML、绝不上传</b>。BYOK 模式：用你自己的 API Key。</div>' +
      '<div><label>厂商 (OpenAI 兼容)</label><select id="sbai-prov">' + opts + '</select></div>' +
      '<div><label>API Key</label><input id="sbai-key" type="password" value="' + (S.apiKey || "") + '" placeholder="sk-..."></div>' +
      '<div><label>模型 model</label><input id="sbai-model" value="' + (S.model || p.model) + '" placeholder="' + p.model + '"></div>' +
      '<div><label>Endpoint URL</label><input id="sbai-url" value="' + (S.baseURL || p.url) + '" placeholder="' + p.url + '"></div>' +
      '<div class="row" style="display:flex;gap:10px;margin-top:6px"><button class="save" id="sbai-save">保存</button><button class="cancel" id="sbai-cancel">取消</button></div>';
    var sel = elSet.querySelector("#sbai-prov");
    sel.addEventListener("change", function () {
      var np = PROVIDERS[sel.value];
      elSet.querySelector("#sbai-model").value = np.model;
      elSet.querySelector("#sbai-url").value = np.url;
    });
    elSet.querySelector("#sbai-save").addEventListener("click", function () {
      S.provider = sel.value;
      S.apiKey = elSet.querySelector("#sbai-key").value.trim();
      S.model = elSet.querySelector("#sbai-model").value.trim();
      S.baseURL = elSet.querySelector("#sbai-url").value.trim();
      saveCfg(S); elSet.classList.remove("on");
      note("✓ 设置已保存。现在问我关于《" + esc(TITLE) + "》的任何问题。");
    });
    elSet.querySelector("#sbai-cancel").addEventListener("click", function () { elSet.classList.remove("on"); });
  }
  function openSettings(force) {
    renderSettings(); elSet.classList.add("on");
    if (force) note("先填一下你的 API Key（点右上 ⚙ 也能改）。", "sbai-sys");
  }
  root.querySelector("#sbai-gear").addEventListener("click", function () { openSettings(false); });

  /* ---- first run --------------------------------------------------------- */
  note("我已自学《" + esc(TITLE) + "》全文。" + (activeProvider().key ? "随便问。" : "首次使用请点 ⚙ 填入你的 API Key。"));
  renderChips();
  if (!activeProvider().key) openSettings(false);
})();
