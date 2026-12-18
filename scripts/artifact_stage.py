#!/usr/bin/env python3
"""THE ARTIFACT COPY (Zac 12-17: "Should this game be an artifact too? So I can click on the gameboy and add notes on the game itself?" — "Go").
Stages the game as a claude.ai artifact: the page (index.html without its <!doctype>/<html>/<head>/<body> shell — claude.ai wraps a page in its own)
plus the scripts and the images it loads, at the same relative paths. No service worker (artifacts cannot run one; the page already skips it
when registering fails) and no web manifest. Stella republishes the staged folder after every LOCK IN ARP, so the artifact always matches
arpcade.github.io, the Nova and the iPhone.

  python3 scripts/artifact_stage.py OUT_DIR      → OUT_DIR/index.html, OUT_DIR/js/*.js, OUT_DIR/img/…, and OUT_DIR/files.txt (the published paths)
"""
import os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGES = ['img/device.jpg', 'img/logo-mark.svg', 'img/favicon-32.png', 'img/apple-touch-icon.png']

def main(out):
    src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    head = src[src.index('<head>') + len('<head>'):src.index('</head>')]
    body = src[src.index('<body>') + len('<body>'):src.rindex('</body>')]
    head = re.sub(r'\s*<link rel="manifest"[^>]*>', '', head)   # no web manifest inside an artifact
    head = re.sub(r'\s*<meta charset="utf-8">', '', head)        # the artifact's own shell sets the charset
    # THE ARTIFACT FRAME (Zac 12-17, a note pinned on the shoulder: "Gameboy is too low on the screen - make it fit my phone please"): inside
    # claude.ai the page sits in a frame whose wrapper pads it top and bottom, so a handheld sized to 100svh slid down and off the bottom. On a
    # phone the copy measures the frame's real height (--fh) and sizes the handheld to that, with no wrapper padding. The live game is untouched.
    head += ('\n<style>html:has(body.phone){padding:0 !important}'
             'body.phone{height:var(--fh,100svh) !important;min-height:var(--fh,100svh) !important}'
             'body.phone .dev{--dw:min(100vw,calc((var(--fh,100svh) - 64px) * .7156)) !important;--up:max(0px,calc((var(--fh,100svh) - var(--dw) * 1.3975) / 2)) !important}'
             '@media (orientation:landscape){body.phone .dev{width:calc(var(--fh,100svh) * .86 * .7156) !important;--up:calc(var(--fh,100svh) * .07) !important;margin-top:calc(var(--fh,100svh) * .07) !important}}</style>\n'
             '<script>(function(){var s=function(){document.documentElement.style.setProperty("--fh",window.innerHeight+"px")};s();addEventListener("resize",s);addEventListener("orientationchange",function(){setTimeout(s,250)})})()</script>\n')
    # THE REFRESH BUTTON (Zac 12-17: "can you build a refresh button instead?"): an open artifact never moves to a newer version by itself, and
    # the frame may not reload claude.ai around it. After every publish Stella writes the new version's id to this artifact's own database
    # (meta/latest); the button reads it and moves the game's frame to that version — and turns orange (NEW VERSION) the moment one is waiting.
    # Needs the db capability on the publish. Artifact only: the website and the apps update themselves.
    body += ('\n<button id="arp-refresh" class="arp-refresh" hidden>CURRENT</button>\n'
             # in the orange strip, at its right end (Zac 12-17: "put that refresh button higher right in the orange strip"); with no strip
             # (full screen, a phone) it keeps to a corner
             '<style>.arp-refresh{position:absolute;top:5px;right:12px;z-index:60;font:700 10px/1 ui-monospace,Menlo,monospace;letter-spacing:.16em;'
             'color:#ff5c22;background:#140600;border:0;border-radius:999px;padding:5px 11px;cursor:pointer}'
             '.arp-refresh:hover{color:#fff}.arp-refresh.new{background:#fff;color:#140600}'
             'body.full .arp-refresh{position:fixed;top:6px;right:8px;opacity:.6}body.phone .arp-refresh{position:fixed;top:auto;bottom:8px;right:8px}</style>\n'
             '<script type="module">(async () => { const btn = document.getElementById("arp-refresh"); if (!btn || !window.claude || !window.claude.use) return;'
             ' const mine = (location.pathname.match(/\\/_f\\/([^/]+)\\//) || [])[1] || ""; let latest = "";'
             ' const show = () => { const isNew = !!latest && latest !== mine; btn.classList.toggle("new", isNew); btn.textContent = isNew ? "NEW VERSION \u00b7 REFRESH" : "CURRENT"; btn.style.cursor = isNew ? "pointer" : "default" };'   # (Zac 12-17: "just tells me to refresh when there is a new version. if im up to date, just say CURRENT")
             ' btn.addEventListener("click", e => { btn.blur(); e.preventDefault(); e.stopPropagation(); if (latest && latest !== mine && mine) { btn.textContent = "LOADING"; location.href = location.pathname.replace(/\\/_f\\/[^/]+\\//, "/_f/" + latest + "/") } });'
             ' btn.addEventListener("pointerdown", e => e.stopPropagation()); btn.addEventListener("keydown", e => e.preventDefault());'
             ' let db = null; try { db = await window.claude.use("db") } catch (e) {} if (!db) return; btn.hidden = false;'
             ' db.doc("meta/latest").onSnapshot(s => { const d = s && s.exists ? s.data() : null; latest = (d && d.version) || ""; show() }, () => {}) })()</script>\n')
    page = head.strip() + '\n' + body.strip() + '\n'
    assert page.lstrip().startswith('<meta name="viewport"') or '<title>' in page[:8000], 'the title must sit in the first 8 KB'
    if os.path.isdir(out): shutil.rmtree(out)
    os.makedirs(os.path.join(out, 'js')); os.makedirs(os.path.join(out, 'img'))
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(page)
    files = []
    for f in sorted(os.listdir(os.path.join(ROOT, 'js'))):
        if f.endswith('.js'):
            shutil.copy(os.path.join(ROOT, 'js', f), os.path.join(out, 'js', f)); files.append('js/' + f)
    for f in IMAGES:
        shutil.copy(os.path.join(ROOT, f), os.path.join(out, f)); files.append(f)
    for f in files:   # every file the page asks for must be staged
        assert os.path.exists(os.path.join(out, f)), f
    for ref in re.findall(r'src="(js/[^"]+)"', page) + re.findall(r'(img/[A-Za-z0-9_.-]+)', page):
        assert ref in files or ref == 'img/share.png', 'the page loads ' + ref + ' but it is not staged'
    open(os.path.join(out, 'files.txt'), 'w').write('\n'.join(files) + '\n')
    print('staged', len(files), 'files in', out)

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.artifact'))
