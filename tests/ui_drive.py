"""Click through the real UI in headless Edge over the DevTools protocol.

Run with the local server up (py -3 -m http.server 5173 in the project folder):
    py -3 tests/ui_drive.py
Screenshots land in tests/shots/.
"""

import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

import websocket

ROOT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(ROOT, "shots")
DOWNLOADS = os.path.join(ROOT, "downloads")
URL = "http://127.0.0.1:5173/"
PORT = 9333
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

results = []


LOG = os.path.join(ROOT, "ui_drive.log")


def log(ok, msg):
    results.append((ok, msg))
    with open(LOG, "a", encoding="utf-8") as fh:
        fh.write(("PASS " if ok else "FAIL ") + msg + "\n")


class Page:
    def __init__(self, ws_url):
        self.ws = websocket.create_connection(ws_url, timeout=30, suppress_origin=True)
        self.n = 0

    def call(self, method, **params):
        self.n += 1
        my = self.n
        self.ws.send(json.dumps({"id": my, "method": method, "params": params}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get("id") == my:
                if "error" in msg:
                    raise RuntimeError(f"{method}: {msg['error']}")
                return msg.get("result", {})

    def js(self, expr):
        res = self.call("Runtime.evaluate", expression=expr, returnByValue=True, awaitPromise=True)
        if res.get("exceptionDetails"):
            raise RuntimeError(f"JS error: {res['exceptionDetails']}")
        return res.get("result", {}).get("value")

    def shot(self, name):
        data = self.call("Page.captureScreenshot", format="png")["data"]
        path = os.path.join(SHOTS, f"{name}.png")
        with open(path, "wb") as fh:
            fh.write(base64.b64decode(data))
        return path


HELPERS = r"""
window.__errors = [];
window.confirm = () => true;
window.alert = (msg) => window.__errors.push('alert: ' + msg);
window.addEventListener('error', (e) => window.__errors.push(e.message));
window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason)));
window.T = {
  el(sel, text) {
    return [...document.querySelectorAll(sel)].find((e) => !text || e.textContent.includes(text)) || null;
  },
  click(sel, text) {
    const e = T.el(sel, text);
    if (!e) throw new Error('missing ' + sel + ' ' + (text || ''));
    if (e.disabled) throw new Error('disabled ' + sel + ' ' + (text || ''));
    e.click();
    return true;
  },
  submit(sel, value, nth = -1) {
    const forms = [...document.querySelectorAll(sel)];
    const f = nth < 0 ? forms[forms.length - 1] : forms[nth];
    if (!f) throw new Error('missing form ' + sel);
    f.querySelector('input').value = value;
    f.requestSubmit();
    return true;
  },
  row(title) {
    const row = [...document.querySelectorAll('.play-minor')].find((li) => (li.querySelector('.grow')?.firstChild?.textContent || '').replace('👹', '').trim() === title);
    if (!row) throw new Error('missing row ' + title);
    return row;
  },
  start() {
    const btn = document.querySelector('[data-act="timer-start"]');
    if (!btn) throw new Error('no study timer button');
    btn.click();
    return true;
  },
  finish(title) {
    const box = T.row(title).querySelector('[data-act="register"]');
    if (!box) throw new Error('no finish checkbox for ' + title + ': ' + T.row(title).textContent.trim());
    if (box.tagName === 'INPUT') {
      box.checked = true;
      box.dispatchEvent(new Event('change', { bubbles: true }));
    } else box.click();
    return true;
  },
  checkin(title) {
    return T.finish(title);
  },
  text(sel) {
    const e = document.querySelector(sel);
    return e ? e.textContent.trim() : '';
  },
  answerExam() {
    const q = T.text('.exam-q');
    const m = q.match(/「(.+?)-/);
    const want = m ? m[1] : '';
    const opt = [...document.querySelectorAll('.exam-option')].find((b) => b.textContent.trim() === want);
    if (!opt) throw new Error('no option for ' + q);
    opt.click();
    T.click('[data-act="commit-answer"]');
    return want;
  },
};
true
"""


def main():
    for folder in (SHOTS, DOWNLOADS):
        shutil.rmtree(folder, ignore_errors=True)
        os.makedirs(folder)
    if os.path.exists(LOG):
        os.remove(LOG)
    profile = tempfile.mkdtemp(prefix="dz-edge-")
    proc = subprocess.Popen(
        [
            EDGE,
            "--headless=new",
            "--disable-gpu",
            f"--remote-debugging-port={PORT}",
            f"--user-data-dir={profile}",
            "--window-size=1280,900",
            "--no-first-run",
            "about:blank",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        for _ in range(50):
            try:
                targets = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json/list"))
                version = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json/version"))
                break
            except OSError:
                time.sleep(0.2)
        page_target = next(t for t in targets if t["type"] == "page")
        browser = Page(version["webSocketDebuggerUrl"])
        browser.call("Browser.setDownloadBehavior", behavior="allow", downloadPath=DOWNLOADS)
        p = Page(page_target["webSocketDebuggerUrl"])
        p.call("Page.enable")
        p.call("Runtime.enable")
        p.call("Emulation.setDeviceMetricsOverride", width=1280, height=900, deviceScaleFactor=1, mobile=False)

        def go():
            p.call("Page.navigate", url=URL + f"?t={time.time()}")
            time.sleep(1.5)
            p.js(HELPERS)

        # --- v1 migration ---
        go()
        v1 = {
            "version": 1,
            "heroName": "璋瑞",
            "targetLoops": 3,
            "xp": 90,
            "subjects": [
                {"id": "s1", "title": "舊存檔科目", "majors": [
                    {"id": "m1", "title": "舊大章", "questions": [], "minors": [
                        {"id": "n1", "title": "舊小章", "details": [{"id": "d1", "text": "舊細項"}]}
                    ]}
                ]}
            ],
            "minorPasses": {"n1": 1},
            "examPasses": {},
            "drafts": {},
            "lastQuote": "",
        }
        p.js(f"localStorage.setItem('dizhengshi-raid-v1', {json.dumps(json.dumps(v1, ensure_ascii=False))}); true")
        go()
        log("舊存檔科目" in p.js("document.body.innerText") and "帶入考科" in p.js("document.body.innerText"),
            "v1 存檔載入後章節還在，並進入帶入考科")
        p.shot("00-v1-migrated")
        p.js("localStorage.clear(); true")

        # --- three-step opening ---
        go()
        log("創立角色" in p.js("document.body.innerText") and "第 1 步" in p.js("document.body.innerText")
            and not p.js("!!T.el('.strategy-pick')"),
            "第一步是創立角色，還沒取名不會進考科")
        p.shot("01-create-hero")
        p.js("""
          (() => {
            const input = document.querySelector('#create-name');
            input.value = '暫名';
            input.form.requestSubmit();
          })()
        """)
        time.sleep(0.3)
        log("帶入考科" in p.js("document.body.innerText") and p.js("!!T.el('.strategy-pick')")
            and "民法" in p.js("document.body.innerText") and "暫名" in p.js("document.body.innerText"),
            "第二步帶入各科，並選擇要看的遍數")
        p.shot("02-subjects")
        p.js("T.click('[data-act=\"choose-strategy\"][data-value=\"3\"]')")
        time.sleep(0.2)
        p.js("T.click('[data-act=\"confirm-subjects\"]')")
        time.sleep(0.3)
        intro = p.js("document.body.innerText")
        log("怎麼討伐" in intro and "看完一個章節就去勾" in intro and "右上角要計時" in intro and "招式、技能、成就" in intro,
            "第三步說明勾選、計時、招式和成就")
        p.shot("03-intro")
        p.js("T.click('[data-act=\"confirm-intro\"]')")
        time.sleep(0.3)
        p.js("T.click('[data-tab=\"settings\"]')")
        time.sleep(0.2)
        p.js("T.click('[data-act=\"delete-hero\"]')")
        time.sleep(0.3)
        log("創立角色" in p.js("document.body.innerText")
            and not p.js("document.body.innerText.includes('暫名')")
            and p.js("document.querySelector('#create-name')?.value") == "",
            "刪除角色後名字和進度清掉，回到創立角色")
        p.js("""
          (() => {
            const input = document.querySelector('#create-name');
            input.value = '璋瑞';
            input.form.requestSubmit();
          })()
        """)
        time.sleep(0.3)
        p.js("T.click('[data-act=\"choose-strategy\"][data-value=\"3\"]')")
        time.sleep(0.2)
        p.js("T.click('[data-act=\"confirm-subjects\"]')")
        time.sleep(0.2)
        p.js("T.click('[data-act=\"confirm-intro\"]')")
        time.sleep(0.3)

        # --- built-in play view ---
        rows = p.js("document.querySelectorAll('.play-minor').length")
        subjects = p.js("document.querySelectorAll('.play-subject').length")
        opened = p.js("document.querySelectorAll('.play-subject[open]').length")
        log(subjects == 6 and rows == 98 and opened == 1, f"一打開就有內建章節：{subjects} 科、{rows} 個章節，第一科展開")
        log(p.js("document.querySelectorAll('.play-minor [data-act=\"register\"]').length") == 98
            and not p.js("document.querySelector('.play-minor [data-act=\"study-start\"]')")
            and p.js("!!document.querySelector('[data-act=\"timer-start\"]')"),
            "每個章節是勾選完成，開始唸書在右上角、跟章節分開")
        log("下一章" in p.js("T.text('.next-card')") and "行為能力" in p.js("T.text('.next-card')"),
            "章節頁最上方提示下一個可以勾的章節")
        p.js("""
          (() => {
            const input = document.querySelector('.chapter-search');
            input.value = '契稅';
            input.dispatchEvent(new Event('input', { bubbles: true }));
          })()
        """)
        time.sleep(0.2)
        log(p.js("document.querySelectorAll('.play-minor').length") == 1
            and "契稅" in p.js("T.text('.play-minor')"),
            "搜尋只留下符合的章節")
        p.js("""
          (() => {
            const input = document.querySelector('.chapter-search');
            input.value = '';
            input.dispatchEvent(new Event('input', { bubbles: true }));
          })()
        """)
        time.sleep(0.2)
        log(p.js("document.querySelectorAll('.play-minor').length") == 98, "清掉搜尋後章節全部回來")
        log(not p.js("!!document.querySelector('.play-major-head')")
            and p.js("document.querySelectorAll('.play-subject[data-subject=\"b:tax\"] .play-minor').length") == 10,
            "科目底下直接列章節（土地稅法 10 章），沒有大章那一層")
        p.shot("02-play-view")
        p.js("T.click('.play-subject:nth-of-type(2) > summary')")
        time.sleep(0.2)
        p.js("T.click('[data-act=\"tab\"][data-tab=\"map\"]')")
        p.js("T.click('[data-act=\"tab\"][data-tab=\"chapters\"]')")
        log(p.js("document.querySelectorAll('.play-subject[open]').length") == 2, "換分頁回來，科目展開狀態還在")

        # --- edit mode: replace the built-ins with a tiny test subject ---
        p.js("T.click('[data-act=\"toggle-edit\"]')")
        time.sleep(0.2)
        log(p.js("!!T.el('form[data-action=\"add-subject\"]')") and not p.js("!!T.el('.play-minor')"), "按「編輯章節」才出現新增、改名、刪除")
        while p.js("!!T.el('[data-act=\"del-subject\"]')"):
            p.js("T.click('[data-act=\"del-subject\"]')")
            time.sleep(0.05)
        p.js("T.submit('form[data-action=\"add-subject\"]', '土地登記實務')")
        log(not p.js("!!T.el('form[data-action=\"add-major\"]')") and p.js("!!T.el('form[data-action=\"add-minor\"]')"),
            "新科目底下直接新增章節，沒有大章那一層")
        for minor in ("甲章", "乙章"):
            p.js(f"T.submit('form[data-action=\"add-minor\"]', '{minor}')")
            for i in range(3):
                p.js(f"T.submit('form[data-action=\"add-detail\"]', '{minor}-重點{i + 1}')")
            if minor == "甲章":
                # 剛新增的章節會展開，魔王開關就在裡面
                p.js("T.click('[data-act=\"toggle-boss\"]')")
        time.sleep(0.2)
        log(p.js("document.querySelectorAll('.minor').length") == 2 and p.js("document.querySelectorAll('.minor.boss-chapter').length") == 1,
            "編輯模式新增 1 科 2 章節，每章 3 個細項，甲章設成魔王章節")
        p.shot("02b-edit-mode")
        p.js("T.click('[data-act=\"toggle-edit\"]')")
        time.sleep(0.2)
        log(p.js("document.querySelectorAll('.play-minor').length") == 2 and "土地登記實務" in p.js("T.text('.play')"),
            "完成編輯後，新章節出現在打卡清單")
        p.js("if (!document.querySelector('.play-subject').open) T.click('.play-subject > summary'); true")
        time.sleep(0.2)
        p.shot("02c-play-custom")

        def checkin(minor_title, shot_prefix=None):
            p.js(f"T.checkin('{minor_title}')")
            if shot_prefix:
                time.sleep(0.9)
                p.shot(f"{shot_prefix}-battle-mid")
                time.sleep(1.6)
                p.shot(f"{shot_prefix}-battle-end")
            else:
                time.sleep(0.3)
            seen = []
            for _ in range(8):
                kind = p.js("(T.el('.battle') && 'battle') || (T.el('.offer') && 'offer') || (T.el('.drop-card') && 'drop') || (T.el('.quote-card') && 'card') || ''")
                if not kind:
                    break
                seen.append(kind)
                if kind == "offer":
                    return seen
                p.js("T.click('[data-act=\"next-overlay\"]')")
                time.sleep(0.2)
            return seen

        # global study timer, then a chapter checkbox that does not stop it
        p.js("T.start()")
        time.sleep(2.3)
        live = p.js("T.text('.now-studying .live-session')")
        log("唸書中" in p.js("T.text('.now-studying')") and live not in ("", "00:00:00"),
            f"按「開始唸書」後頂端計時，不綁章節：{live}")
        log(p.js("!!T.row('乙章').querySelector('[data-act=\"register\"]')"), "計時中，別的章節仍可勾選")
        p.shot("02d-studying")
        p.js("T.click('[data-act=\"timer-pause\"]')")
        time.sleep(0.2)
        paused = p.js("T.text('.now-studying .live-session')")
        time.sleep(1.2)
        log("這段暫停" in p.js("T.text('.now-studying')") and p.js("T.text('.now-studying .live-session')") == paused,
            "按暫停後時間停住")
        p.js("T.click('[data-act=\"timer-resume\"]')")
        time.sleep(0.2)
        p.js("T.finish('甲章')")
        time.sleep(0.35)
        log(p.js("!!T.el('.manga.quick')") and not p.js("!!T.el('.p-cutin')"), "一般打卡播 2 秒精簡版（沒有特寫分格）")
        p.shot("03a-checkin-move")
        time.sleep(0.55)
        toast = p.js("T.text('.exp-toast')")
        log("+150 EXP" in toast and "距離下一個等級還差" in toast, f"登記後頂部金色經驗條：{toast}")
        move = p.js("T.text('.battle-head h2')")
        log("產權過戶雷霆擊" in move, f"登記科目出招：{move}")
        p.shot("03-checkin-battle-mid")
        time.sleep(1.8)
        dmg = p.js("T.text('.dmg')")
        log(dmg.startswith("-"), f"浮出傷害數字 {dmg}")
        p.shot("04-checkin-battle-end")
        p.js("T.click('[data-act=\"next-overlay\"]')")
        time.sleep(0.3)
        card = p.js("T.text('.quote-card .quote')")
        log(bool(card), f"鼓勵卡：{card}")
        p.shot("05-encourage-card")
        while p.js("!!T.el('[data-act=\"next-overlay\"]')"):
            p.js("T.click('[data-act=\"next-overlay\"]')")
            time.sleep(0.2)

        log(p.js("!!T.el('.play-minor .state.wait')") and not p.js("!!T.el('[data-act=\"start-exam\"]')"),
            "甲章打完卡顯示「等小測驗」，乙章還沒打卡前不能考試")
        checkin("乙章")
        log(p.js("!!T.el('[data-act=\"start-exam\"]')"), "這科的章節都打完卡，出現小測驗按鈕")

        # --- exam with crit + forced drop ---
        p.js("T.click('[data-act=\"start-exam\"]')")
        time.sleep(0.3)
        n_questions = p.js("document.querySelectorAll('.exam-dots span').length")
        log(n_questions == 5, f"小測驗題數 {n_questions}")
        p.shot("06-exam")
        for i in range(n_questions):
            if i == n_questions - 1:
                p.js("window.__realRandom = Math.random; Math.random = () => 0.01; true")
            p.js("T.answerExam()")
            time.sleep(0.15)
        p.js("Math.random = window.__realRandom; true")
        time.sleep(0.6)
        log(p.js("!!T.el('.manga.full .p-cutin')") and "產權過戶雷霆擊" in p.js("T.text('.cutin-text h2')"),
            "考過小測驗播完整分格版：先出考生特寫和招式名")
        p.shot("07a-exam-cutin")
        time.sleep(1.8)
        crit = p.js("T.text('.p-boss')")
        log("暴擊" in crit and "×1.5" in crit and p.js("!!T.el('.battle.crit')"), f"5 題全對觸發暴擊：{crit}")
        p.shot("07-exam-crit-mid")
        time.sleep(1.4)
        p.shot("08-exam-crit-end")
        p.js("T.click('[data-act=\"next-overlay\"]')")
        time.sleep(0.3)
        score = p.js("T.text('.score-card')")
        log("100 分" in score and "5 題全對" in score, "成績卡顯示 100 分")
        p.shot("09-score-card")
        p.js("T.click('[data-act=\"next-overlay\"]')")
        time.sleep(0.3)
        drop = p.js("T.text('.drop-card')")
        log("恭喜解鎖稀有頭銜" in drop and "登記入門大師" in drop, "掉落稀有頭銜卡【登記入門大師】")
        p.shot("10-title-drop")
        while p.js("!!T.el('[data-act=\"next-overlay\"]')"):
            p.js("T.click('[data-act=\"next-overlay\"]')")
            time.sleep(0.2)
        log("登記入門大師" in p.js("T.text('.title-chip')"), "頭銜自動裝備到頂部")

        # --- passes 2 and 3 to KO ---
        def exam_pass(correct_all=False):
            p.js("T.click('[data-act=\"start-exam\"]')")
            time.sleep(0.2)
            total = p.js("document.querySelectorAll('.exam-dots span').length")
            for i in range(total):
                if correct_all or i < 3:
                    p.js("T.answerExam()")
                else:
                    p.js("""(() => { const q = T.text('.exam-q'); const want = q.match(/「(.+?)-/)[1];
                      const opt = [...document.querySelectorAll('.exam-option')].find((b) => b.textContent.trim() !== want);
                      opt.click(); T.click('[data-act="commit-answer"]'); return true; })()""")
                time.sleep(0.1)
            time.sleep(0.3)
            while p.js("!!T.el('[data-act=\"next-overlay\"]')"):
                p.js("T.click('[data-act=\"next-overlay\"]')")
                time.sleep(0.2)

        checkin("甲章")
        checkin("乙章")
        hp_mid = p.js("T.text('.arena .hp-row strong')")
        mood_mid = p.js("T.text('.arena .phase')")
        p.shot("11-arena-pass2")
        log(True, f"第 2 遍後魔王 {hp_mid} {mood_mid}")
        exam_pass(False)
        checkin("甲章")
        p.js("T.checkin('乙章')")
        time.sleep(3.0)
        p.shot("12a-ko-dissolve")
        time.sleep(2.2)
        ko = p.js("T.text('.ko-text')")
        log("K.O." in ko, f"最後一次登記擊倒魔王：{ko}")
        hp_after = p.js("T.text('.battle-bar b')")
        log(hp_after.startswith("0 /"), f"擊倒時血量 {hp_after}")
        p.shot("12-ko")
        seen = []
        for _ in range(6):
            if p.js("!!T.el('.offer')"):
                seen.append("offer")
                break
            seen.append(p.js("(T.el('.drop-card') && T.text('.drop-card')) || (T.el('.quote-card') && 'card') || 'battle'"))
            if "階段擊破" in seen[-1]:
                p.shot("13-stage-clear")
            p.js("T.click('[data-act=\"next-overlay\"]')")
            time.sleep(0.25)
        log(any("階段擊破" in s for s in seen) and seen[-1] == "offer", "階段擊破後詢問是否開啟 5 刷隱藏副本")
        p.shot("14-dungeon-offer")
        p.js("T.click('[data-act=\"accept-dungeon\"]')")
        time.sleep(0.4)
        boss = p.js("T.text('.arena .boss-name')")
        gold = p.js("!!document.querySelector('.arena .hp-track.gold')")
        log("極致地政士" in boss and gold, f"接受後魔王變身 {boss}，金色血條")
        while p.js("!!T.el('[data-act=\"next-overlay\"]')"):
            p.js("T.click('[data-act=\"next-overlay\"]')")
            time.sleep(0.2)
        p.shot("15-form2")

        # --- timer + daily report + PNG ---
        clock = p.js("T.text('#focus-clock')")
        log(clock != "00:00:00", f"唸章節的時間累積到今日專注：{clock}")
        p.js("T.click('[data-act=\"end-day\"]')")
        time.sleep(0.4)
        report = p.js("T.text('.report')")
        log("今日戰果結算" in report and "紙本轉換率" in report and p.js("!!T.el('.week-chart')"), "今日戰果結算含紙本轉換率與 7 天圖表")
        p.shot("16-daily-report")
        p.js("T.click('[data-act=\"share-report\"]')")
        png = None
        for _ in range(30):
            files = [f for f in os.listdir(DOWNLOADS) if f.endswith(".png")]
            if files:
                png = os.path.join(DOWNLOADS, files[0])
                break
            time.sleep(0.2)
        log(bool(png) and os.path.getsize(png) > 20000, f"下載今日戰報 PNG：{os.path.basename(png) if png else '沒有檔案'}")
        p.js("T.click('[data-act=\"close-report\"]')")

        for tab, name in (("map", "17-map"), ("achievements", "18-achievements"), ("profile", "19-profile")):
            p.js(f"T.click('[data-act=\"tab\"][data-tab=\"{tab}\"]')")
            time.sleep(0.3)
            p.shot(name)
            if tab == "map":
                log("已征服" in p.js("T.text('.map')") and "小測驗已過" in p.js("T.text('.map')"), "考場地圖上唸過的章節顯示已征服，考過的科目加冕")

        p.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])
        p.js("T.click('[data-act=\"tab\"][data-tab=\"chapters\"]')")
        exam_pass(True)
        p.js("T.checkin('甲章')")
        time.sleep(0.3)
        anim = p.js("getComputedStyle(document.querySelector('.p-boss')).animationName")
        log(anim == "none", f"減少動態模式下動畫關閉（animation-name={anim}）")
        p.shot("20-reduced-motion")

        errors = p.js("window.__errors || []")
        log(not errors, f"頁面沒有 JS 錯誤 {errors}")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
        shutil.rmtree(profile, ignore_errors=True)

    failed = [m for ok, m in results if not ok]
    with open(LOG, "a", encoding="utf-8") as fh:
        fh.write(f"\n{len(results) - len(failed)}/{len(results)} passed\n")
    print(f"{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
