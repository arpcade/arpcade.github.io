#!/usr/bin/env python3
"""THE ARTIFACT COPY (a copy of the game as an artifact, so that notes can be pinned on the handheld and on the game itself).
Stages the game as a hosted artifact: the page (index.html without its <!doctype>/<html>/<head>/<body> shell — the host wraps a page in its own)
plus the scripts and the images it loads, at the same relative paths. No service worker (artifacts cannot run one; the page already skips it
when registering fails) and no web manifest. The staged folder is republished after every release, so the artifact always matches
arpcade.github.io and the apps.

  python3 scripts/artifact_stage.py OUT_DIR [--pack FILE]      → OUT_DIR/index.html, OUT_DIR/js/*.js, OUT_DIR/img/…, and OUT_DIR/files.txt (the published paths)
"""
import os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGES = ['img/device.jpg', 'img/stick.png', 'img/dpad.png', 'img/caps.png', 'img/shoulders.png', 'img/logo-mark.svg', 'img/favicon-32.png', 'img/apple-touch-icon.png']

def main(out, pack=None):
    src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    head = src[src.index('<head>') + len('<head>'):src.index('</head>')]
    body = src[src.index('<body>') + len('<body>'):src.rindex('</body>')]
    head = re.sub(r'\s*<link rel="manifest"[^>]*>', '', head)   # no web manifest inside an artifact
    head = re.sub(r'\s*<meta charset="utf-8">', '', head)        # the artifact's own shell sets the charset
    # THE ARTIFACT FRAME (the handheld sat too low on a phone's screen): inside
    # the host the page sits in a frame whose wrapper pads it top and bottom, so a handheld sized to 100svh slid down and off the bottom. On a
    # phone the copy measures the frame's real height (--fh) and sizes the handheld to that, with no wrapper padding. The live game is untouched.
    head += ('\n<style>html:has(body.phone){padding:0 !important}'
             'body.phone{height:var(--fh,100svh) !important;min-height:var(--fh,100svh) !important}'
             'body.phone .dev{--dw:min(100vw,calc((var(--fh,100svh) - 64px) * .7156)) !important;--up:max(0px,calc((var(--fh,100svh) - var(--dw) * 1.3975) / 2)) !important}'
             '@media (orientation:landscape){body.phone .dev{width:calc(var(--fh,100svh) * .86 * .7156) !important;--up:calc(var(--fh,100svh) * .07) !important;margin-top:calc(var(--fh,100svh) * .07) !important}}</style>\n'
             '<script>(function(){var s=function(){document.documentElement.style.setProperty("--fh",window.innerHeight+"px")};s();addEventListener("resize",s);addEventListener("orientationchange",function(){setTimeout(s,250)})})()</script>\n')
    # THE REFRESH BUTTON: an open artifact never moves to a newer version by itself, and
    # the frame may not reload the host's page around it. After every publish the new version's id is written to this artifact's own database
    # (meta/latest); the button reads it and moves the game's frame to that version — and turns orange (NEW VERSION) the moment one is waiting.
    # Needs the db capability on the publish. Artifact only: the website and the apps update themselves.
    body += ('\n<button id="arp-refresh" class="arp-refresh" hidden>CURRENT</button>\n'
             # dead centre, a breath above the handheld's shell:
             # the shell's top edge is 0.9 % down the picture (img/device.jpg), the button's foot 4 px above it.
             # Full screen has no handheld: there it keeps to the corner.
             '<style>.arp-refresh{position:absolute;left:50%;top:calc(.9% - 4px);transform:translate(-50%,-100%);z-index:40;font:700 9px/1 ui-monospace,Menlo,monospace;letter-spacing:.16em;'
             'color:#ff5c22;background:#140600;border:0;border-radius:999px;padding:4px 10px;cursor:pointer;white-space:nowrap}'
             '.arp-refresh:hover{color:#fff}.arp-refresh.new{background:#fff;color:#140600}'
             'body:has(#help:not([hidden])) .arp-refresh{visibility:hidden}body.full .arp-refresh{position:fixed;top:6px;right:8px;left:auto;bottom:auto;transform:none;opacity:.6}body.full.tpads .arp-refresh{top:calc(var(--bh,40px) + 6px);right:auto;bottom:auto;left:calc(var(--safe,0px) + 8px)}</style>\n'
             '<script type="module">(async () => { const btn = document.getElementById("arp-refresh"); if (!btn || !window.claude || !window.claude.use) return; const dev = document.querySelector(".dev"); if (dev) dev.appendChild(btn);'
             # gone while the CONTROLS sheet is open (it would sit over the sheet)
             ' const help = document.getElementById("help"), sync = () => { btn.style.visibility = help && !help.hidden ? "hidden" : "" };'
             ' if (help) { new MutationObserver(sync).observe(help, {attributes: true, attributeFilter: ["hidden"]}); sync() }'
             ' const mine = (location.pathname.match(/\\/_f\\/([^/]+)\\//) || [])[1] || ""; let latest = "";'
             ' const show = () => { const isNew = !!latest && latest !== mine; btn.classList.toggle("new", isNew); btn.textContent = isNew ? "NEW VERSION \u00b7 REFRESH" : "CURRENT"; btn.style.cursor = isNew ? "pointer" : "default" };'   # (it asks for a refresh only when a newer version is waiting; up to date, it just reads CURRENT)
             ' btn.addEventListener("click", e => { btn.blur(); e.preventDefault(); e.stopPropagation(); if (latest && latest !== mine && mine) { btn.textContent = "LOADING"; location.href = location.pathname.replace(/\\/_f\\/[^/]+\\//, "/_f/" + latest + "/") } });'
             ' btn.addEventListener("pointerdown", e => e.stopPropagation()); btn.addEventListener("keydown", e => e.preventDefault());'
             ' let db = null; try { db = await window.claude.use("db") } catch (e) {} if (!db) return; btn.hidden = false;'
             ' db.doc("meta/latest").onSnapshot(s => { const d = s && s.exists ? s.data() : null; latest = (d && d.version) || ""; show() }, () => {});'
             # YOUR RATINGS, KEPT WITH THE ARTIFACT (Build 65: so that the weakest can be trimmed away): every rating given here — ENGINE sounds,
             # FACTORY presets, LAB patches — is written to this artifact's database, to be read back; and on opening, the ones kept
             # there come back to a browser that lacks them (a new phone, cleared storage). The game itself keeps them in the browser as always.
             ' const R = () => window.ARP && window.ARP.ratings ? window.ARP.ratings() : null; let tm = 0, ready = false;'
             ' const push = () => { const r = R(); if (!r || !ready) return; db.doc("ratings/zac").set({sounds: r.sounds, factory: r.factory, tests: r.tests || {}, lab: r.lab, dash74: true, at: new Date().toISOString()}).catch(() => {}) };'
             # (Build 74) dash74: written by a page that has made the dashes of Build 74, so its numbers are all his own (see DASH74 in js/main.js)
             ' addEventListener("arp-rate", () => { clearTimeout(tm); tm = setTimeout(push, 1200) });'
             ' db.doc("ratings/zac").get().then(s => { if (s && s.exists && window.ARP && window.ARP.ratingsMerge) window.ARP.ratingsMerge(s.data()); ready = true }, () => { ready = true });'
             # FACTORY EDITS (Build 66, developer: so that every deal of the randomizer ends up fully dialled in): a FACTORY preset saved over
             # here is written to the artifact's database, to be read back and written into the game; on opening, the newer ones come back to this browser
             ' const FE = () => window.ARP && window.ARP.factoryEdits ? window.ARP.factoryEdits() : null; let feReady = false;'
             ' addEventListener("arp-facsave", () => { const e = FE(); if (e && feReady) db.doc("factory/zac").set({edits: e, at: new Date().toISOString()}).catch(() => {}) });'
             ' db.doc("factory/zac").get().then(s => { if (s && s.exists && window.ARP && window.ARP.factoryEditsMerge) window.ARP.factoryEditsMerge((s.data() || {}).edits); feReady = true }, () => { feReady = true });'
             # TEST EDITS (Build 66, developer): a sound's TEST saved here goes to the artifact's database
             ' const TE = () => window.ARP && window.ARP.testEdits ? window.ARP.testEdits() : null; let teReady = false;'
             ' addEventListener("arp-testsave", () => { const e = TE(); if (e && teReady) db.doc("tests/zac").set({edits: e, at: new Date().toISOString()}).catch(() => {}) });'
             ' db.doc("tests/zac").get().then(s => { if (s && s.exists && window.ARP && window.ARP.testEditsMerge) window.ARP.testEditsMerge((s.data() || {}).edits); teReady = true }, () => { teReady = true }) })()</script>\n')
    # (Build 69) the staged preview is the owner's: his ratings and TEST are on there, and nowhere on the website (set before the game's scripts run)
    body = '<script>window.ARP_OWNER = true;</script>\n' + body
    if pack:
        tag = '<script src="js/main.js"></script>'; assert body.count(tag) == 1; body = body.replace(tag, '<script src="js/pack.js"></script>\n' + tag)
    page = head.strip() + '\n' + body.strip() + '\n'
    assert page.lstrip().startswith('<meta name="viewport"') or '<title>' in page[:8000], 'the title must sit in the first 8 KB'
    # (Build 67 audit) only a folder this script staged before (it holds files.txt, index.html and js/) or an empty one is cleared: a mistyped OUT_DIR must never cost a real folder
    if os.path.isdir(out):
        if os.listdir(out) and not all(os.path.exists(os.path.join(out, n)) for n in ('files.txt', 'index.html', 'js')): sys.exit('not a staging folder (it holds other things), nothing was touched: ' + out)
        shutil.rmtree(out)
    os.makedirs(os.path.join(out, 'js')); os.makedirs(os.path.join(out, 'img'))
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(page)
    files = []
    for f in sorted(os.listdir(os.path.join(ROOT, 'js'))):
        if f.endswith('.js'):
            shutil.copy(os.path.join(ROOT, 'js', f), os.path.join(out, 'js', f)); files.append('js/' + f)
    # (Build 76) --pack FILE: the owner's private pack of saves (a script kept outside this repo) goes in beside the game. Only ever for a preview nobody else can open
    if pack:
        shutil.copy(pack, os.path.join(out, 'js', 'pack.js')); files.append('js/pack.js')
    for f in IMAGES:
        shutil.copy(os.path.join(ROOT, f), os.path.join(out, f)); files.append(f)
    for f in files:   # every file the page asks for must be staged
        assert os.path.exists(os.path.join(out, f)), f
    for ref in re.findall(r'src="(js/[^"]+)"', page) + re.findall(r'(img/[A-Za-z0-9_.-]+)', page):
        assert ref in files or ref == 'img/share.png', 'the page loads ' + ref + ' but it is not staged'
    open(os.path.join(out, 'files.txt'), 'w').write('\n'.join(files) + '\n')
    print('staged', len(files), 'files in', out)

if __name__ == '__main__':
    a = sys.argv[1:]; pk = None
    if '--pack' in a: i = a.index('--pack'); pk = a[i + 1]; del a[i:i + 2]
    main(a[0] if a else os.path.join(ROOT, '.artifact'), pk)
