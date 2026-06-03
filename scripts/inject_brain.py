#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
inject_brain.py — 把「嵌入式策略大脑 AI」注入任意完工的高信息密度 HTML。

设计原则
  - 非破坏：默认写 sidecar `<name>_brain.html`，不动原文件（除非 --in-place）。
  - 单文件自包含：widget(JS+CSS) 内联进 </body> 前，产物仍是单个 HTML。
  - 零密钥落盘：注入器从不写入任何 API key（Mode A · BYOK，密钥只在用户浏览器 localStorage）。
  - 知识自学在运行时：widget 在浏览器里读 live DOM，故注入器无需深度解析，只做轻量蒸馏（启动问题）。
  - 旧静态面板共存：检测到既有 .fab / #brain 等可用 --hide-legacy "选择器" 隐藏，避免双面板。

用法
  python3 inject_brain.py INPUT.html [选项]
    --out PATH            指定输出文件（默认 <name>_brain.html）
    --in-place           直接改写原文件（先备份为 .bak）
    --brand "策略大脑"    FAB / 面板标题品牌名
    --provider qwen       默认厂商 qwen|moonshot|deepseek|custom
    --hide-legacy ".fab,#brain,#overlay"   隐藏原页面已有的静态面板
    --starters "Q1||Q2||Q3"   手动指定启动问题（|| 分隔），不指定则自动蒸馏
    --max-chars 28000     喂给模型的看板全文字符上限
    --assets DIR          widget 资源目录（默认脚本同级 ../assets）
"""
import argparse, json, os, re, sys, html

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_ASSETS = os.path.normpath(os.path.join(HERE, "..", "assets"))


def read(p):
    with open(p, "r", encoding="utf-8") as f:
        return f.read()


def distill_starters(soup_text_pairs, existing_qs, max_n=6):
    """优先复用页面已有静态 Q；不足则用主要标题派生启动问题。"""
    starters = []
    for q in existing_qs:
        q = q.strip()
        if q and q not in starters:
            starters.append(q)
    for h in soup_text_pairs:
        if len(starters) >= max_n:
            break
        h = re.sub(r"\s+", " ", h).strip()
        if 4 <= len(h) <= 28 and h not in [s for s in starters]:
            starters.append("讲讲「%s」" % h)
    return starters[:max_n]


def extract(html_text):
    """轻量结构抽取：title / 既有静态Q / 主要标题。优先 bs4，回退正则。"""
    title, headings, existing_qs = "", [], []
    try:
        from bs4 import BeautifulSoup
        soup = BeautifulSoup(html_text, "lxml")
        if soup.title and soup.title.string:
            title = soup.title.string.strip()
        for tag in soup.select("h1,h2,h3"):
            t = tag.get_text(" ", strip=True)
            if t:
                headings.append(t)
        # 既有静态问答（多种常见结构）
        for q in soup.select(".q, .qa .q, [data-q]"):
            t = q.get_text(" ", strip=True)
            t = re.sub(r"^Q[\s:：.]*", "", t)
            if t:
                existing_qs.append(t)
    except Exception:
        m = re.search(r"<title[^>]*>(.*?)</title>", html_text, re.S | re.I)
        if m:
            title = re.sub(r"\s+", " ", m.group(1)).strip()
        headings = [re.sub(r"<[^>]+>", "", h).strip()
                    for h in re.findall(r"<h[123][^>]*>(.*?)</h[123]>", html_text, re.S | re.I)]
        for q in re.findall(r'class="q"[^>]*>(.*?)</div>', html_text, re.S | re.I):
            t = re.sub(r"<[^>]+>", "", q)
            t = re.sub(r"^Q[\s:：.]*", "", t).strip()
            if t:
                existing_qs.append(t)
    return title, headings, existing_qs


def build_bundle(widget_js, cfg):
    cfg_json = json.dumps(cfg, ensure_ascii=False)
    return (
        "\n<!-- ===== 嵌入式策略大脑 AI · embedded-strategy-brain (BYOK) ===== -->\n"
        "<script>window.__SBAI__ = %s;</script>\n"
        "<script>\n%s\n</script>\n"
        "<!-- ===== /embedded-strategy-brain ===== -->\n"
    ) % (cfg_json, widget_js)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("--out")
    ap.add_argument("--in-place", action="store_true")
    ap.add_argument("--brand", default="策略大脑")
    ap.add_argument("--provider", default="qwen")
    ap.add_argument("--hide-legacy", default="")
    ap.add_argument("--starters", default="")
    ap.add_argument("--max-chars", type=int, default=28000)
    ap.add_argument("--assets", default=DEFAULT_ASSETS)
    a = ap.parse_args()

    if not os.path.isfile(a.input):
        sys.exit("✗ 找不到输入文件: " + a.input)
    widget_path = os.path.join(a.assets, "strategy-brain.js")
    if not os.path.isfile(widget_path):
        sys.exit("✗ 找不到 widget: " + widget_path)

    src = read(a.input)
    widget_js = read(widget_path)

    if "__SBAI_MOUNTED__" in src or "window.__SBAI__" in src:
        sys.exit("✗ 该 HTML 似乎已注入过策略大脑，跳过（避免重复）。")

    title, headings, existing_qs = extract(src)
    if a.starters.strip():
        starters = [s.strip() for s in a.starters.split("||") if s.strip()]
    else:
        starters = distill_starters(headings, existing_qs)

    cfg = {
        "title": title,
        "brand": a.brand,
        "defaultProvider": a.provider,
        "starters": starters,
        "maxChars": a.max_chars,
    }
    if a.hide_legacy.strip():
        cfg["hideLegacy"] = a.hide_legacy.strip()

    bundle = build_bundle(widget_js, cfg)

    # 注入点：</body> 前；无 </body> 则追加末尾
    # 用函数替换，避免 widget JS 中的 \s \d 等被 re 当成替换转义解析
    m = re.search(r"</body>", src, re.I)
    if m:
        out_html = src[:m.start()] + bundle + src[m.start():]
    else:
        out_html = src + bundle

    # 决定输出
    if a.in_place:
        bak = a.input + ".bak"
        if not os.path.exists(bak):
            with open(bak, "w", encoding="utf-8") as f:
                f.write(src)
        out_path = a.input
    else:
        out_path = a.out or (os.path.splitext(a.input)[0] + "_brain.html")

    with open(out_path, "w", encoding="utf-8") as f:
        f.write(out_html)

    print("✓ 策略大脑已注入")
    print("  原文件 :", a.input)
    print("  产物   :", out_path)
    print("  标题   :", title or "(无)")
    print("  启动问题:", " / ".join(starters) if starters else "(无，将只显示输入框)")
    print("  默认厂商:", a.provider, "(BYOK · 密钥只在浏览器 localStorage，未写入 HTML)")
    if cfg.get("hideLegacy"):
        print("  隐藏旧面板:", cfg["hideLegacy"])
    print("\n下一步：浏览器打开产物 → 点右下「唤醒%s」→ ⚙ 填入你的 API Key → 开问。" % a.brand)


if __name__ == "__main__":
    main()
