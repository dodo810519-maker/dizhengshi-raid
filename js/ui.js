import {
  ACHIEVEMENTS,
  BOSS_FORMS,
  PITY_ROLLS,
  TITLES,
  STUDY_TITLES,
  grantStudyTitles,
  totalFocusMs,
  achievementStatus,
  applyCurriculum,
  bossMood,
  buildExam,
  countableMinors,
  currentPhase,
  dailyReport,
  dayKey,
  defaultSave,
  doCheckin,
  doExam,
  examBlock,
  focusMsToday,
  forgetBuiltin,
  groupOf,
  levelInfo,
  levelTitle,
  loadSave,
  locate,
  makeId,
  maxPasses,
  moveItem,
  nextAction,
  pauseTimer,
  phaseState,
  phasesOf,
  progressInfo,
  restoreCurriculum,
  resumeTimer,
  sessionMs,
  setStrategy,
  startStudy,
  stopStudy,
  studyMsOf,
  titleConditions,
  writeSave,
} from "./game.js";
import { BOSS_MOODS, pickCard, pickMove, scoreCard } from "./content.js";
import { ART_FILES, bossArt, bossImage, heroArt, moveImage, preloadArt } from "./art.js";
import { drawReportCanvas, formatDuration, weekChartSvg } from "./report.js";

const app = document.querySelector("#app");
const ui = {
  tab: "chapters",
  editing: false,
  guideOpen: "",
  openSubjects: null,
  openMinorId: "",
  openQuizId: "",
  query: "",
  exam: null,
  queue: [],
  toast: null,
  report: false,
};

let save = loadSave();

function persist() {
  writeSave(save);
}

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function clock(ms) {
  const total = Math.floor(ms / 1000);
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function shownTitle() {
  const level = levelInfo(save.xp).level;
  const rare = [...TITLES, ...STUDY_TITLES].find((title) => title.id === save.equippedTitle && save.titles[title.id]);
  if (rare) return { text: `${rare.icon}【${rare.name}】`, rare: true };
  const base = levelTitle(level);
  return { text: base.max ? `【滿級頭銜】${base.name}` : base.name, rare: false };
}

/* ---------- header ---------- */

function renderHeader() {
  const level = levelInfo(save.xp);
  const title = shownTitle();
  const pct = level.maxed ? 100 : (level.into / level.need) * 100;
  const streak = achievementStatus(save, dayKey()).currentStreak;
  const studyLine = renderStudyTimer();
  return `<header class="topbar">
    <div class="brand">
      <h1>地政士討伐錄</h1>
      <p>唸完紙本書就回來登記，打倒地政士魔王。</p>
    </div>
    <div class="status">
      <div class="level-line"><strong>${esc(save.heroName)} · Lv.${level.level}</strong><span class="title-chip ${title.rare ? "rare" : ""}">${esc(title.text)}</span></div>
      <div class="xp-track"><div class="xp-fill" style="width:${pct}%"></div></div>
      <div class="meta">${level.maxed ? "已滿級 Lv.50" : `EXP ${level.into} / ${level.need}`}${streak ? ` · <span class="flame">🔥</span> 連續 ${streak} 天` : ""}</div>
    </div>
    <div class="timer">
      <div>⏱️ 今日專注 <strong id="focus-clock">${clock(focusMsToday(save))}</strong>
        <button class="btn-gold small" type="button" data-act="end-day">結束今天</button></div>
      ${studyLine}
    </div>
  </header>`;
}

/* ---------- arena ---------- */

function hpBar(state, gold) {
  const pct = state.maxHp ? (state.hp / state.maxHp) * 100 : 0;
  return `<div class="hp-row"><span>生命</span><strong>${state.rows ? `${state.hp.toLocaleString()} / ${state.maxHp.toLocaleString()}` : "尚未結算"}</strong></div>
    <div class="hp-track ${gold ? "gold" : ""}"><div class="hp-fill" style="width:${pct}%"></div></div>`;
}

function renderArena() {
  const phase = currentPhase(save);
  const state = phaseState(save, phase);
  const mood = bossMood(state);
  const info = BOSS_MOODS[mood];
  const phases = phasesOf(save);
  const firstCleared = phaseState(save, phases[0]).cleared;
  const canOffer = save.strategy === 3 && !save.dungeon && firstCleared;
  const progress = progressInfo(save);
  const stageNote =
    phases.length > 1
      ? `<p class="meta">第 1 形態已擊破 · 現在是 5 刷隱藏副本</p>`
      : save.strategy === 5
        ? `<p class="meta">備考策略：刷 5 遍（單一血條）</p>`
        : `<p class="meta">備考策略：刷 3 遍</p>`;
  return `<section class="arena form-${phase.form} mood-${mood}">
    <div class="boss-wrap">
      ${bossArt(mood, phase.form, "arena-boss")}
      <h2 class="boss-name">${esc(BOSS_FORMS[phase.form])}</h2>
      <p class="phase">${esc(info.label)}</p>
      <p class="boss-quote">「${esc(info.line)}」</p>
    </div>
    ${hpBar(state, phase.form === 2)}
    ${stageNote}
    ${save.certificate ? `<p class="cert-line">📜 已解鎖【地政士資格證書（初階）】</p>` : ""}
    ${canOffer ? `<button class="btn-gold wide" type="button" data-act="open-offer">開啟 5 刷隱藏副本</button>` : ""}
    <div class="hero-card">
      ${heroArt(mood === "ko" ? "victory" : "ready", "avatar")}
      <div class="grow">
        <h3>${esc(save.heroName)}</h3>
        <p class="meta">整體進度 ${progress.done} / ${progress.total} 次登記（${progress.pct.toFixed(1)}%）</p>
      </div>
    </div>
    <p class="math">總血量 = 章節數 × 遍數 × 100。第 1 遍每次登記較輕，第 2 遍加重，第 3 遍以後最重；考試通過會預先打掉一部分血，滿分還會暴擊 1.5 倍。算法保證最後一次登記剛好歸零。</p>
  </section>`;
}

/* ---------- chapters ---------- */

function detailEditor(minor) {
  const details = minor.details
    .map(
      (detail) => `<li class="detail note">
        <input data-act="edit-detail" data-id="${esc(detail.id)}" value="${esc(detail.text)}" aria-label="細項內容">
        <button class="icon-btn" type="button" data-act="del-detail" data-id="${esc(detail.id)}">刪除</button>
      </li>`,
    )
    .join("");
  return `<div class="minor-body">
    <form class="row" data-action="rename-minor" data-id="${esc(minor.id)}">
      <input class="grow" name="title" value="${esc(minor.title)}" aria-label="章節名稱" required>
      <button class="btn-ghost" type="submit">改名</button>
    </form>
    <label class="switch"><input type="checkbox" data-act="toggle-boss" data-id="${esc(minor.id)}" ${minor.boss ? "checked" : ""}> 魔王章節（經驗 1.5 倍）</label>
    <p class="hint">細項可以不寫。寫了的話，小測驗會拿來出題。</p>
    <form class="row" data-action="add-detail" data-id="${esc(minor.id)}">
      <input class="grow" name="text" maxlength="80" placeholder="細項，例如自用住宅優惠稅率" required>
      <button class="btn" type="submit">加細項</button>
    </form>
    <ul class="details">${details}</ul>
  </div>`;
}

function passDots(passes) {
  const max = maxPasses(save);
  return Array.from({ length: max }, (_, i) => `<i class="${i < passes ? "on" : ""}"></i>`).join("");
}

function renderStudyTimer() {
  const running = save.timer.running;
  const paused = !running && save.timer.sessionMs > 0;
  if (!running && !paused) {
    return `<button class="btn start-study" type="button" data-act="timer-start">▶ 開始唸書</button>
      <p class="meta">計時只拿稱號，不出招</p>`;
  }
  return `<div class="now-studying ${running ? "" : "paused"}">📖 ${running ? "唸書中" : "這段暫停"} <b class="live-session" data-live="session">${clock(sessionMs(save))}</b></div>
    <div class="actions">
      ${running
        ? `<button class="btn-ghost" type="button" data-act="timer-pause">暫停</button>`
        : `<button class="btn-ghost" type="button" data-act="timer-resume">繼續</button>`}
      <button class="btn-ghost" type="button" data-act="study-cancel">結束這段</button>
    </div>`;
}

function doneCheck(minor, passes) {
  const label = passes ? `第 ${passes + 1} 遍完成` : "完成";
  return `<label class="done-check"><input type="checkbox" data-act="register" data-id="${esc(minor.id)}" aria-label="${esc(minor.title)} ${label}"><span>${label}</span></label>`;
}

function playMinor(major, minor, nextId) {
  const passes = save.minorPasses[minor.id] || 0;
  const exams = save.examPasses[major.id] || 0;
  const total = studyMsOf(save, minor.id);
  const upNext = nextId === minor.id;
  let action;
  if (passes >= maxPasses(save)) action = `<span class="state done">✅ 完成</span>`;
  else if (passes > exams) action = `<span class="state wait">等小測驗</span>`;
  else action = doneCheck(minor, passes);
  return `<li class="play-minor ${upNext ? "up-next" : ""} ${minor.boss ? "boss-chapter" : ""}">
    <span class="pass-dots" aria-label="已唸 ${passes} 遍">${passDots(passes)}</span>
    <span class="grow">${minor.boss ? "👹 " : ""}${esc(minor.title)}${total ? `<small class="study-total">累計 ${formatDuration(total)}</small>` : ""}</span>
    ${action}
  </li>`;
}

function subjectOpen(subject) {
  if (!ui.openSubjects) ui.openSubjects = new Set(save.subjects[0] ? [save.subjects[0].id] : []);
  return ui.openSubjects.has(subject.id);
}

function renderNext() {
  const next = nextAction(save);
  if (next.kind === "study") {
    return `<section class="next-card">
      <p class="eyebrow">下一章 · 第 ${next.pass} 遍</p>
      <h3>${esc(next.minor.title)}</h3>
      <p class="meta">${esc(next.subject.title)} · 看完再勾，不用先按開始</p>
      <button class="btn checkin" type="button" data-act="register" data-id="${esc(next.minor.id)}">☑ 這章唸完了</button>
    </section>`;
  }
  if (next.kind === "exam") {
    return `<section class="next-card exam">
      <p class="eyebrow">接著考 · 第 ${next.pass} 遍</p>
      <h3>${esc(next.subject.title)}</h3>
      <p class="meta">這科的章節都唸完了</p>
      <button class="btn-gold" type="button" data-act="start-exam" data-id="${esc(next.major.id)}">📝 考 5 題小測驗</button>
    </section>`;
  }
  if (next.kind === "dungeon") {
    return `<section class="next-card exam">
      <p class="eyebrow">三刷完成</p>
      <h3>可以開啟 5 刷隱藏副本</h3>
      <button class="btn-gold" type="button" data-act="open-offer">挑戰第二型態魔王</button>
    </section>`;
  }
  if (next.kind === "empty") {
    return `<section class="next-card">
      <p class="eyebrow">還沒有可以唸的章節</p>
      <h3>先新增章節，或到設定補回內建章節</h3>
    </section>`;
  }
  return `<section class="next-card done">
    <p class="eyebrow">全部完成</p>
    <h3>這條備考路線的章節都唸完了</h3>
  </section>`;
}

function renderPlay() {
  const loops = maxPasses(save);
  const q = ui.query.trim().toLowerCase();
  const next = nextAction(save);
  const nextId = next?.kind === "study" ? next.minor.id : "";
  const subjects = save.subjects
    .map((subject) => {
      const group = groupOf(subject);
      const rows = group.minors;
      const done = rows.reduce((sum, minor) => sum + Math.min(loops, save.minorPasses[minor.id] || 0), 0);
      const exams = save.examPasses[group.id] || 0;
      const examReady = rows.length && !examBlock(save, group);
      const minors = rows.filter((minor) => {
        if (!q) return true;
        return [subject.title, minor.title].some((text) => text.toLowerCase().includes(q));
      });
      if (q && !minors.length) return "";
      return `<details class="play-subject" data-subject="${esc(subject.id)}" ${q || subjectOpen(subject) ? "open" : ""}>
        <summary><span class="grow">${esc(subject.title)}</span><span class="meta">小測驗 ${exams}/${loops} · ${done} / ${rows.length * loops} 次打卡</span></summary>
        <div class="play-major flat ${examReady ? "exam-ready" : ""}">
          <ul class="play-minors">${minors.map((minor) => playMinor(group, minor, nextId)).join("") || `<li class="meta">這科還沒有章節。</li>`}</ul>
          ${examReady ? `<button class="btn-gold wide" type="button" data-act="start-exam" data-id="${esc(group.id)}">📝 這科唸完了！考第 ${exams + 1} 遍小測驗（5 題）</button>` : ""}
        </div>
      </details>`;
    })
    .join("");
  const empty = q
    ? `<p class="meta">找不到「${esc(ui.query.trim())}」</p>`
    : `<p class="meta">目前沒有章節。按「編輯章節」新增，或到「設定」補回內建章節。</p>`;
  return `<section class="panel play">
    <div class="play-head">
      <p class="hint grow">看完哪一章再勾「完成」，才會出招，也可能掉稀有稱號。右上角計時只累積念書時間，達標直接給念書稱號，不出招。一科全部勾完，考 5 題小測驗，就能勾下一遍。</p>
      <button class="btn-ghost" type="button" data-act="toggle-edit">✏️ 編輯章節</button>
    </div>
    ${q ? "" : renderNext()}
    <input class="chapter-search" data-act="chapter-search" type="search" placeholder="搜尋章節或科目" value="${esc(ui.query)}" aria-label="搜尋章節">
    ${subjects || empty}
  </section>`;
}

function questionEditor(major) {
  const items = major.questions
    .map(
      (question, index) => `<div class="question">
        <div class="split"><strong>第 ${index + 1} 題</strong><button class="icon-btn dark" type="button" data-act="del-question" data-major="${esc(major.id)}" data-id="${esc(question.id)}">刪除</button></div>
        <p>${esc(question.prompt)}</p>
        <p class="meta">正解：${esc(question.choices[question.answer] || "")}</p>
      </div>`,
    )
    .join("");
  return `<div class="paper">
    <h3>自訂考題</h3>
    <p class="hint">每次考 5 題。先從你寫的題目抽，不夠的話，用細項出「這個重點屬於哪個章節」來補（至少要有兩個章節）。</p>
    ${items}
    <form data-action="add-question" data-id="${esc(major.id)}">
      <div class="field"><span>題目</span><input name="prompt" maxlength="120" required></div>
      <div class="field"><span>選項，至少兩個</span>
        <input name="c0" placeholder="選項 1" required>
        <input name="c1" placeholder="選項 2" required>
        <input name="c2" placeholder="選項 3，可空白">
        <input name="c3" placeholder="選項 4，可空白">
      </div>
      <div class="field"><span>正確選項</span>
        <select name="answer">
          <option value="0">選項 1</option>
          <option value="1">選項 2</option>
          <option value="2">選項 3</option>
          <option value="3">選項 4</option>
        </select>
      </div>
      <button class="btn" type="submit">加入考題</button>
    </form>
  </div>`;
}

function minorRow(minor) {
  const passes = save.minorPasses[minor.id] || 0;
  const open = ui.openMinorId === minor.id;
  return `<div class="minor ${open ? "open" : ""} ${minor.boss ? "boss-chapter" : ""}">
    <div class="minor-head">
      <button class="btn-ghost grow left" type="button" data-act="toggle-minor" data-id="${esc(minor.id)}">${open ? "▾" : "▸"} ${minor.boss ? "👹 " : ""}${esc(minor.title)} <span class="meta">${minor.details.length ? `${minor.details.length} 個細項` : ""}</span></button>
      <span class="tag">${passes}/${maxPasses(save)} 遍</span>
      <button class="mini" type="button" data-act="move-minor" data-id="${esc(minor.id)}" data-dir="-1" aria-label="章節上移">↑</button>
      <button class="mini" type="button" data-act="move-minor" data-id="${esc(minor.id)}" data-dir="1" aria-label="章節下移">↓</button>
      <button class="icon-btn" type="button" data-act="del-minor" data-id="${esc(minor.id)}">刪除</button>
    </div>
    ${open ? detailEditor(minor) : ""}
  </div>`;
}

function renderChapters() {
  return ui.editing ? renderEditor() : renderPlay();
}

function editorHead() {
  return `<section class="panel play-head">
    <p class="hint grow">編輯模式：可以新增、改名、刪除、調整順序。內建章節刪掉後，可以到「設定」補回來。</p>
    <button class="btn" type="button" data-act="toggle-edit">✔ 完成編輯</button>
  </section>`;
}

function renderEditor() {
  if (!save.subjects.length) return `${editorHead()}${addSubjectForm()}`;

  const subjects = save.subjects
    .map((subject) => {
      const group = groupOf(subject);
      const exams = save.examPasses[group.id] || 0;
      const minors = group.minors.map((minor) => minorRow(minor)).join("");
      return `<section class="subject">
        <div class="subject-head">
          <div class="grow">
            <h2>${esc(subject.title)}</h2>
            <div class="meta">${group.minors.length} 個章節 · 小測驗已過 ${exams}/${maxPasses(save)} 遍</div>
          </div>
          <button class="mini" type="button" data-act="move-subject" data-id="${esc(subject.id)}" data-dir="-1" aria-label="科目上移">↑</button>
          <button class="mini" type="button" data-act="move-subject" data-id="${esc(subject.id)}" data-dir="1" aria-label="科目下移">↓</button>
          <button class="btn-danger" type="button" data-act="del-subject" data-id="${esc(subject.id)}">刪除科目</button>
        </div>
        <form class="row" data-action="rename-subject" data-id="${esc(subject.id)}">
          <input class="grow" name="title" value="${esc(subject.title)}" aria-label="科目名稱" required>
          <button class="btn-ghost" type="submit">改名</button>
        </form>
        <form class="row" data-action="add-minor" data-id="${esc(subject.id)}">
          <input class="grow" name="title" maxlength="40" placeholder="章節，例如土地增值稅" required>
          <button class="btn" type="submit">新增章節</button>
        </form>
        ${minors || `<p class="meta">這科還沒有章節。</p>`}
        <div class="actions">
          <button class="btn-ghost" type="button" data-act="toggle-quiz" data-id="${esc(group.id)}">${ui.openQuizId === group.id ? "收合考題" : `編輯考題（${group.questions.length}）`}</button>
        </div>
        ${ui.openQuizId === group.id ? questionEditor(group) : ""}
      </section>`;
    })
    .join("");
  return `${editorHead()}<section class="panel">${subjects}</section>${addSubjectForm()}`;
}

function addSubjectForm() {
  return `<section class="panel">
    <form class="row" data-action="add-subject">
      <input class="grow" name="title" maxlength="40" placeholder="科目，例如土地登記實務" required>
      <button class="btn" type="submit">新增科目</button>
    </form>
  </section>`;
}

/* ---------- map / achievements / profile / settings ---------- */

function renderMap() {
  if (!save.subjects.length) return `<section class="panel"><h2>地政士考場地圖</h2><p class="meta">先新增科目，地圖才會出現王國。</p></section>`;
  const kingdoms = save.subjects
    .map((subject) => {
      const group = groupOf(subject);
      const conquered = (minor) => (save.minorPasses[minor.id] || 0) >= 1;
      const lands = group.minors
        .map((minor) => {
          const won = conquered(minor);
          return `<div class="territory ${won ? "won" : "fog"}">
            <span class="land-icon">${won ? "🚩" : "🌫️"}</span>
            <strong>${esc(minor.title)}</strong>
            <em>${won ? "已征服" : "迷霧中"}</em>
          </div>`;
        })
        .join("");
      const total = group.minors.length;
      const won = group.minors.filter(conquered).length;
      const crowned = (save.examPasses[group.id] || 0) >= 1;
      return `<div class="kingdom">
        <h3>🏰 ${esc(subject.title)} 王國 <span class="meta">${won}/${total} 領地${crowned ? " · 👑 小測驗已過" : ""}</span></h3>
        <div class="territories">${lands || `<p class="meta">還沒有章節。</p>`}</div>
      </div>`;
    })
    .join("");
  return `<section class="panel">
    <h2>地政士考場地圖</h2>
    <p class="hint">每個科目是一個王國，每個章節是一塊領地。章節唸完第 1 遍，迷霧就會散開，插上金旗；整科小測驗通過就加冕。</p>
    <div class="map">${kingdoms}</div>
  </section>`;
}

function renderAchievements() {
  const status = achievementStatus(save, dayKey());
  const cards = ACHIEVEMENTS.map((item) => {
    const got = save.achievements[item.id];
    return `<article class="badge ${got ? "earned" : "locked"}">
      <div class="badge-icon">${got ? item.icon : "🔒"}</div>
      <div>
        <strong>${esc(item.name)}</strong>
        <p class="meta">${esc(item.desc)}</p>
        <p class="meta">${got ? `已於 ${esc(got)} 解鎖` : `目前：${esc(status[item.id].progress)}`}</p>
      </div>
    </article>`;
  }).join("");
  return `<section class="panel">
    <h2>成就勳章</h2>
    <p class="hint">成就勳章達成條件就一定拿到。</p>
    <div class="streak ${status.currentStreak ? "on" : ""}"><span class="flame big">🔥</span> 目前連續唸書 <strong>${status.currentStreak}</strong> 天</div>
    <div class="badge-grid">${cards}</div>
  </section>`;
}

function renderProfile() {
  const level = levelInfo(save.xp);
  const base = levelTitle(level.level);
  const conditions = titleConditions(save);
  const catalog = [...TITLES, ...STUDY_TITLES];
  const owned = catalog.filter((title) => save.titles[title.id]);
  const studied = totalFocusMs(save);
  const studyCards = STUDY_TITLES.map((title) => {
    const got = save.titles[title.id];
    const state = got ? "已獲得" : `目前 ${formatDuration(studied)}`;
    return `<article class="title-card ${got ? "owned" : "locked"}">
      <div class="badge-icon">${got ? title.icon : "🔒"}</div>
      <div><strong>【${esc(title.name)}】</strong><p class="meta">${esc(title.cond)}</p><p class="state">${state}</p></div>
    </article>`;
  }).join("");
  const options = [
    `<label class="choice-row"><input type="radio" name="equip" value="" data-act="equip" ${save.equippedTitle ? "" : "checked"}> 用等級稱號：${esc(base.max ? `【滿級頭銜】${base.name}` : base.name)}</label>`,
    ...owned.map(
      (title) =>
        `<label class="choice-row"><input type="radio" name="equip" value="${esc(title.id)}" data-act="equip" ${save.equippedTitle === title.id ? "checked" : ""}> ${title.icon}【${esc(title.name)}】</label>`,
    ),
  ].join("");
  const cards = TITLES.map((title) => {
    const got = save.titles[title.id];
    const inPool = save.eligible[title.id] || conditions[title.id];
    const state = got ? "已獲得" : inPool ? "條件達成，已進入掉落池" : "尚未達成";
    return `<article class="title-card ${got ? "owned" : inPool ? "pool" : "locked"}">
      <div class="badge-icon">${got ? title.icon : inPool ? "🎁" : "🔒"}</div>
      <div><strong>【${esc(title.name)}】</strong><p class="meta">${esc(title.cond)}</p><p class="state">${state}</p></div>
    </article>`;
  }).join("");
  const left = Math.max(0, PITY_ROLLS - save.dropMisses);
  return `<section class="panel">
    <h2>個人主頁</h2>
    <div class="profile-head">
      ${heroArt("ready", "avatar big")}
      <div>
        <h3>${esc(save.heroName)} · Lv.${level.level}</h3>
        <p class="title-chip ${save.equippedTitle ? "rare" : ""}">${esc(shownTitle().text)}</p>
        <p class="meta">累積 ${Math.floor(save.xp).toLocaleString()} EXP</p>
      </div>
    </div>
    <h3>裝備中的頭銜</h3>
    <div class="equip-list">${options}</div>
  </section>
  <section class="panel">
    <h2>念書稱號</h2>
    <p class="hint">累計唸書時間達標就直接給，不出招。現在累計 ${formatDuration(studied)}。</p>
    <div class="badge-grid">${studyCards}</div>
    <h2>稀有頭銜</h2>
    <p class="hint">看完章節或考完試才會出招，並有機會掉這些稱號。達成條件只代表「進入掉落池」，每次登記或考完有 35% 機會掉一個；連續沒掉 5 次，第 6 次一定掉。現在最多再 ${left} 次必掉。</p>
    <div class="badge-grid">${cards}</div>
  </section>`;
}

function renderSettings() {
  return `<section class="panel">
    <h2>設定</h2>
    <label class="field"><span>角色名稱</span><input id="hero-name" maxlength="12" value="${esc(save.heroName)}"></label>
    <button class="btn" type="button" data-act="apply-name">套用名稱</button>
    <div class="field"><span>備考策略。改策略後魔王血量會重算，已經打掉的血不會退回。</span>
      <div class="actions">
        <button class="${save.strategy === 3 ? "btn" : "btn-ghost"}" type="button" data-act="set-strategy" data-value="3">刷 3 遍</button>
        <button class="${save.strategy === 5 ? "btn" : "btn-ghost"}" type="button" data-act="set-strategy" data-value="5">刷 5 遍</button>
      </div>
    </div>
    <div class="actions">
      <button class="btn-ghost" type="button" data-act="restore-curriculum">補回內建章節</button>
      <button class="btn-danger" type="button" data-act="reset-progress">清除唸書紀錄</button>
      <button class="btn-danger" type="button" data-act="reset-all">全部重來（回到內建章節）</button>
      <button class="btn-danger" type="button" data-act="delete-hero">刪除角色，全部重來</button>
    </div>
  </section>`;
}

/* ---------- exam ---------- */

function renderExam() {
  const exam = ui.exam;
  const found = locate(save, exam.majorId);
  if (!found?.major) {
    ui.exam = null;
    return "";
  }
  const question = exam.questions[exam.index];
  const options = question.choices
    .map(
      (choice, index) =>
        `<button class="exam-option ${exam.picked === index ? "picked" : ""}" type="button" data-act="pick" data-index="${index}">${esc(choice)}</button>`,
    )
    .join("");
  return `<section class="paper exam-paper">
    <p class="meta">${esc(found.subject.title)} · 第 ${(save.examPasses[found.major.id] || 0) + 1} 遍小測驗${question.tag ? ` · ${esc(question.tag)}` : ""}</p>
    <div class="exam-dots">${exam.questions.map((_, i) => `<span class="${i < exam.index ? "done" : i === exam.index ? "now" : ""}"></span>`).join("")}</div>
    <h2>第 ${exam.index + 1} / ${exam.questions.length} 題</h2>
    <p class="exam-q">${esc(question.prompt)}</p>
    ${options}
    <div class="actions" style="margin-top:12px">
      <button class="btn" type="button" data-act="commit-answer" ${exam.picked == null ? "disabled" : ""}>${exam.index + 1 === exam.questions.length ? "交卷" : "下一題"}</button>
      <button class="btn-ghost" type="button" data-act="close-exam">離開考試（不計分）</button>
    </div>
  </section>`;
}

/* ---------- overlays ---------- */

const MOVE_SFX = {
  property: "斬！",
  fire: "轟！！",
  thunder: "霹靂！",
  aurora: "鏘鏘鏘！",
  seal: "咚！",
  stamp: "啪！",
  bond: "叮！",
  fist: "喝啊！",
  chain: "連斬！",
  ultimate: "無雙！",
  generic: "喝啊！",
};

function fx3d(theme) {
  const body = {
    property: `<i class="blade"></i><i class="blade late"></i>`,
    fire: `<i class="fireball"></i><i class="ember"></i><i class="ember late"></i>`,
    thunder: `<i class="bolt"></i><i class="bolt late"></i><i class="bolt far"></i>`,
    aurora: `<i class="ribbon"></i><i class="ribbon late"></i><i class="ribbon far"></i>`,
    seal: `<i class="seal-disc">信</i>`,
    stamp: `<i class="ink-stamp">政</i>`,
    bond: `<i class="ring"></i><i class="ring late"></i>`,
    fist: `<i class="knuckle">拳</i>`,
    chain: `<i class="blade"></i><i class="blade late"></i><i class="blade far"></i>`,
    ultimate: `<i class="nova"></i><i class="blade"></i><i class="ribbon"></i>`,
  };
  return `<div class="stage3d" aria-hidden="true"><div class="cam"><div class="floor3d"></div><div class="fx3d">${body[theme] || body.fist}</div></div></div>`;
}

function confetti() {
  const colors = ["#ffd36a", "#c4452d", "#fff4d2", "#e0c17a", "#ffffff"];
  return Array.from(
    { length: 48 },
    (_, i) =>
      `<span class="confetti" style="--x:${(i * 37) % 100}%;--c:${colors[i % colors.length]};--d:${(i % 12) * 0.07}s;--r:${(i * 53) % 360}deg"></span>`,
  ).join("");
}

function sparks(count) {
  return Array.from(
    { length: count },
    (_, i) => `<i class="spark" style="--a:${(i * 360) / count}deg;--d:${(i % 4) * 0.03}s"></i>`,
  ).join("");
}

function battleOverlay(item) {
  const { result, move } = item;
  const before = result.before;
  const after = result.after;
  const form = result.phase?.form || 1;
  const fromPct = before && before.maxHp ? (before.hp / before.maxHp) * 100 : 0;
  const toPct = after && after.maxHp ? (after.hp / after.maxHp) * 100 : 0;
  const mood = after ? bossMood(after) : "ko";
  const ko = mood === "ko" && Boolean(result.clear);
  const full = ko || result.crit || result.kind === "exam";
  const theme = move.theme.startsWith("generic") ? "generic" : move.theme;
  const label = result.kind === "exam" ? `${move.tier.label}・考試技能` : move.tier.label;
  const hitMood = ko ? (form === 2 ? "full" : "kneel") : mood;
  const dmgText = result.damage > 0 ? `-${result.damage.toLocaleString()}` : "";
  const where = `${result.subject.title}${result.minor ? ` · ${result.minor.title}` : " · 小測驗"} · 第 ${result.pass} 遍`;
  const cutin = full
    ? `<div class="panel p-cutin">
        <img src="${ART_FILES.cutin}" alt="">
        <div class="speedlines"></div>
        <div class="cutin-text">
          <span class="tier-chip ${move.tier.key}">${esc(label)}</span>
          <h2>${esc(move.name)}</h2>
        </div>
      </div>`
    : "";
  const victory = ko
    ? `<div class="panel p-victory">
        <img src="${ART_FILES.victory}" alt="">
        <div class="ko-text"><b>K.O.！</b><span>恭喜通關！準地政士誕生！</span></div>
        ${confetti()}
      </div>`
    : "";
  return `<div class="overlay battle-overlay" data-act="skip-anim">
    <section class="battle manga ${full ? "full" : "quick"} theme-${theme} power-${move.tier.key} form-${form} ${result.crit ? "crit" : ""} ${ko ? "ko" : ""}">
      ${full ? "" : `<header class="battle-head quick-head"><span class="tier-chip ${move.tier.key}">${esc(label)}</span><h2>${esc(move.name)}</h2></header>`}
      <div class="manga-page">
        <div class="world">
        ${fx3d(theme)}
        ${cutin}
        <div class="panel p-move">
          <img src="${moveImage(theme)}" alt="">
          <div class="fx-overlay"></div>
          <div class="sfx sfx-move">${esc(MOVE_SFX[theme])}</div>
        </div>
        <div class="panel p-boss">
          <img class="boss-hit" src="${bossImage(hitMood, form)}" alt="">
          ${ko ? `<img class="boss-fade" src="${ART_FILES.boss.ko}" alt="">` : ""}
          <div class="halftone"></div>
          <div class="impact-flash"></div>
          <div class="burst">${sparks(14)}</div>
          <div class="sfx sfx-hit">${result.crit ? "暴擊！！" : ko ? "轟隆！！" : "砰！"}</div>
          ${dmgText ? `<div class="dmg ${result.crit ? "crit" : ""}">${result.crit ? "<small>×1.5</small>" : ""}${dmgText}<em>HP</em></div>` : `<div class="dmg calm">魔王已倒下，這招當作複習</div>`}
        </div>
        ${victory}
        </div>
      </div>
      <div class="battle-foot">
        <p class="meta where">${esc(where)}</p>
        <div class="battle-bar ${form === 2 ? "gold" : ""} ${result.crit ? "shake" : ""}">
          <span>${esc(BOSS_FORMS[form])}</span>
          <div class="hp-track ${form === 2 ? "gold" : ""}"><div class="hp-fill anim" style="--from:${fromPct}%;--to:${toPct}%;width:${toPct}%"></div></div>
          <b>${after ? `${after.hp.toLocaleString()} / ${after.maxHp.toLocaleString()}` : ""}</b>
        </div>
        <p class="boss-line"><b>${esc(BOSS_MOODS[mood].label)}</b>「${esc(BOSS_MOODS[mood].line)}」</p>
        <button class="btn wide" type="button" data-act="next-overlay">繼續</button>
      </div>
    </section>
  </div>`;
}

function cardOverlay(item) {
  if (item.type === "card") {
    return `<div class="overlay"><section class="quote-card">
      <span class="route-chip">${esc(item.card.route)}</span>
      <p class="quote">${esc(item.card.text)}</p>
      <p class="meta">${esc(item.chapter)} · 第 ${item.pass} 遍 · +${item.exp} EXP</p>
      <button class="btn" type="button" data-act="next-overlay">繼續念書</button>
    </section></div>`;
  }
  if (item.type === "score") {
    const { card, result } = item;
    const wrong = item.wrong
      .map((q) => `<li>${esc(q.prompt)}<br><span class="meta">正解：${esc(q.choices[q.answer])}</span>${q.explain ? `<br><span class="meta">${esc(q.explain)}</span>` : ""}</li>`)
      .join("");
    return `<div class="overlay"><section class="quote-card score-card">
      <div class="score-icon">${card.icon}</div>
      <h2>${esc(card.head)}</h2>
      <div class="score-num">${card.score} 分 <span class="meta">（${result.correct}/${result.total} 題）</span></div>
      <p class="quote small">${esc(card.body)}</p>
      <p class="meta">${result.passed ? (result.damage ? `造成 ${result.damage.toLocaleString()} 點傷害` : "魔王已倒下，沒有額外傷害") : "沒有過 60%，這次不扣魔王血，下一遍的鎖也還沒打開"} · +${result.exp} EXP</p>
      ${wrong ? `<details><summary>看錯的題目</summary><ul class="wrong-list">${wrong}</ul></details>` : ""}
      <button class="btn" type="button" data-act="next-overlay">繼續</button>
    </section></div>`;
  }
  if (item.type === "drop") {
    return `<div class="overlay"><section class="drop-card">
      <div class="drop-shine"></div>
      <p class="drop-head">${item.source === "study" ? "念書時間達成，解鎖稱號！已裝備至個人主頁！" : "看完章節，解鎖稀有頭銜！已裝備至個人主頁！"}</p>
      <div class="drop-icon">${item.title.icon}</div>
      <h2>【${esc(item.title.name)}】</h2>
      <p class="meta">${esc(item.title.cond)}</p>
      <button class="btn-gold" type="button" data-act="next-overlay">收下</button>
    </section></div>`;
  }
  if (item.type === "achievement") {
    return `<div class="overlay"><section class="quote-card">
      <span class="route-chip">成就解鎖</span>
      ${item.items.map((a) => `<p class="quote small">${a.icon} ${esc(a.name)}</p><p class="meta">${esc(a.desc)}</p>`).join("")}
      <button class="btn" type="button" data-act="next-overlay">太好了</button>
    </section></div>`;
  }
  if (item.type === "stage") {
    return `<div class="overlay"><section class="drop-card">
      <p class="drop-head">階段擊破！</p>
      <div class="drop-icon">📜</div>
      <h2>解鎖【地政士資格證書（初階）】！</h2>
      <button class="btn-gold" type="button" data-act="next-overlay">繼續</button>
    </section></div>`;
  }
  if (item.type === "offer") {
    return `<div class="overlay"><section class="quote-card offer">
      <p class="quote">檢測到你實力堅強，是否開啟 5 刷隱藏副本，挑戰【國家榜首·地政士大魔王】？</p>
      <p class="meta">接受後魔王會變身成${esc(BOSS_FORMS[2])}，換上金色血條，血量只算第 4、5 遍。</p>
      <div class="actions">
        <button class="btn-gold" type="button" data-act="accept-dungeon">接受挑戰</button>
        <button class="btn-ghost dark" type="button" data-act="decline-dungeon">先不要</button>
      </div>
    </section></div>`;
  }
  return "";
}

function guideMark(step) {
  return `<p class="guide-step">第 ${step} 步，共 3 步</p>`;
}

function createHeroOverlay() {
  return `<div class="overlay"><section class="quote-card create-hero guide-card">
    ${guideMark(1)}
    <h2>創立角色</h2>
    <p>先為自己取一個名字。下一步會帶入各科和要看的遍數，你可以再調整；最後說明怎麼勾選、計時和出招。</p>
    <form data-action="create-hero">
      <label class="field"><span>角色名稱</span><input id="create-name" name="hero" maxlength="12" required placeholder="例如：璋瑞" autocomplete="nickname" autofocus></label>
      <button class="btn" type="submit">下一步</button>
    </form>
  </section></div>`;
}

function subjectsGuideOverlay() {
  const subjects = save.subjects
    .map((subject) => {
      const group = groupOf(subject);
      const chapters = group.minors
        .map(
          (minor) => `<li class="guide-chapter">
            <form class="row" data-action="rename-minor" data-id="${esc(minor.id)}">
              <input class="grow" name="title" value="${esc(minor.title)}" aria-label="章節名稱" required>
              <button class="btn-ghost" type="submit">改名</button>
            </form>
            <button class="mini" type="button" data-act="move-minor" data-id="${esc(minor.id)}" data-dir="-1" aria-label="章節上移">↑</button>
            <button class="mini" type="button" data-act="move-minor" data-id="${esc(minor.id)}" data-dir="1" aria-label="章節下移">↓</button>
            <button class="btn-danger" type="button" data-act="del-minor" data-id="${esc(minor.id)}">刪除</button>
          </li>`,
        )
        .join("");
      return `<details class="guide-subject" data-subject="${esc(subject.id)}" ${ui.guideOpen === subject.id ? "open" : ""}>
        <summary><strong>${esc(subject.title)}</strong><span>${group.minors.length} 章</span></summary>
        <div class="guide-tools">
          <form class="row" data-action="rename-subject" data-id="${esc(subject.id)}">
            <input class="grow" name="title" value="${esc(subject.title)}" aria-label="科目名稱" required>
            <button class="btn-ghost" type="submit">改科目名</button>
          </form>
          <div class="row">
            <button class="mini" type="button" data-act="move-subject" data-id="${esc(subject.id)}" data-dir="-1" aria-label="科目上移">↑</button>
            <button class="mini" type="button" data-act="move-subject" data-id="${esc(subject.id)}" data-dir="1" aria-label="科目下移">↓</button>
            <button class="btn-danger" type="button" data-act="del-subject" data-id="${esc(subject.id)}">刪除這科</button>
          </div>
          <form class="row" data-action="add-minor" data-id="${esc(subject.id)}">
            <input class="grow" name="title" maxlength="40" placeholder="新增章節" required>
            <button class="btn" type="submit">新增章節</button>
          </form>
          <ul class="guide-chapters">${chapters || `<li class="meta">這科還沒有章節。</li>`}</ul>
        </div>
      </details>`;
    })
    .join("");
  return `<div class="overlay"><section class="quote-card guide-card">
    ${guideMark(2)}
    <h2>帶入考科</h2>
    <p>預設科目和章節已經放好。先決定每科要看幾遍，魔王血量會照遍數算。科目、章節都可以現在改名、增刪、調順序，進遊戲後也能再改。</p>
    <div class="strategy-pick">
      <button class="pick ${save.strategy === 3 ? "picked" : ""}" type="button" data-act="choose-strategy" data-value="3"><strong>刷 3 遍</strong><span>標準路線。打倒後還能挑戰隱藏副本。</span></button>
      <button class="pick ${save.strategy === 5 ? "picked" : ""}" type="button" data-act="choose-strategy" data-value="5"><strong>刷 5 遍</strong><span>一次拉滿，單一長血條。</span></button>
    </div>
    <div class="guide-subjects">${subjects || `<p class="meta">目前沒有科目。請先新增一科。</p>`}</div>
    <form class="row" data-action="add-subject">
      <input class="grow" name="title" maxlength="40" placeholder="新增科目，例如土地登記實務" required>
      <button class="btn" type="submit">新增科目</button>
    </form>
    <button class="btn" type="button" data-act="confirm-subjects" ${save.subjects.length ? "" : "disabled"}>下一步：看怎麼操作</button>
  </section></div>`;
}

function introOverlay() {
  return `<div class="overlay"><section class="quote-card guide-card">
    ${guideMark(3)}
    <h2>怎麼討伐</h2>
    <div class="guide-blocks">
      <article>
        <h3>看完一個章節就去勾</h3>
        <p>紙本看完哪一章，回來勾「完成」。勾下去才會出招、放技能，也可能掉稀有稱號。一科的章節都勾完，考 5 題小測驗，答對 60% 就能勾下一遍。</p>
      </article>
      <article>
        <h3>右上角要計時</h3>
        <p>「開始唸書」只累積念書時間，不綁章節，也不出招。累計 30 分鐘、2 小時、8 小時、24 小時，各給一個念書稱號。</p>
      </article>
      <article>
        <h3>招式、技能、成就</h3>
        <p>第 1 遍是普通攻擊，第 2 遍是技能，第 3 遍以後是大招。章節不同，招式不同：物權章是物權切割斬，登記章是產權過戶雷霆擊，稅法章是房地合一極光破，土地法章是 34 條之 1 烈焰爆破。</p>
        <p>成就記在「成就」頁。稀有頭銜要先達成條件，再從掉落池抽出來，可以裝備在個人主頁。</p>
      </article>
    </div>
    <button class="btn" type="button" data-act="confirm-intro">開始討伐</button>
  </section></div>`;
}

function reportOverlay() {
  const level = levelInfo(save.xp);
  const info = dailyReport(save, new Date());
  const hours = formatDuration(info.focusMs);
  const list = info.conquered.length
    ? info.conquered.map((item) => `<li>${esc(item.title)}（第 ${item.pass} 遍${item.ms ? ` · 唸了 ${formatDuration(item.ms)}` : ""}）</li>`).join("")
    : `<li class="meta">今天還沒有登記章節。</li>`;
  return `<div class="overlay"><section class="report">
    <h2>今日戰果結算</h2>
    <p class="meta">${info.today} · ${esc(save.heroName)} Lv.${level.level}</p>
    <div class="report-grid">
      <div><span>⏱️ 專注時間</span><strong>${hours}</strong></div>
      <div><span>⚔️ 攻下章節</span><strong>${info.conquered.length} 個</strong></div>
      <div><span>🌟 今日經驗</span><strong>${info.exp} EXP</strong></div>
      <div><span>📈 整體進度</span><strong>${info.progress.pct.toFixed(1)}%</strong></div>
    </div>
    <p class="convert">紙本轉換率：今日看書 ${hours} ➔ 成功轉化為 <b>${info.exp} EXP</b> 戰力</p>
    <h3>大腦記憶度 · 最近 7 天考場戰力值</h3>
    ${weekChartSvg(info.week)}
    <details><summary>今天攻下的章節</summary><ul>${list}</ul></details>
    <div class="actions">
      <button class="btn-gold" type="button" data-act="share-report">下載今日戰報圖片</button>
      <button class="btn-ghost" type="button" data-act="close-report">關閉</button>
    </div>
  </section></div>`;
}

function renderOverlay() {
  if (!save.heroNamed) return createHeroOverlay();
  if (!save.subjectsReady) return subjectsGuideOverlay();
  if (!save.introSeen) return introOverlay();
  if (ui.queue.length) {
    const item = ui.queue[0];
    return item.type === "battle" ? battleOverlay(item) : cardOverlay(item);
  }
  if (ui.report) return reportOverlay();
  return "";
}

function renderToast() {
  if (!ui.toast) return "";
  const elapsed = Date.now() - ui.toast.at;
  return `<div class="exp-toast" style="animation-delay:-${elapsed}ms">
    <div class="toast-text">${esc(ui.toast.text)}</div>
    <div class="toast-track"><div class="toast-fill" style="--from:${ui.toast.from}%;--to:${ui.toast.to}%;animation-delay:-${elapsed}ms"></div></div>
  </div>`;
}

/* ---------- render ---------- */

function render() {
  const tab = ui.exam ? "exam" : ui.tab;
  const views = {
    chapters: renderChapters,
    map: renderMap,
    achievements: renderAchievements,
    profile: renderProfile,
    settings: renderSettings,
  };
  const body = ui.exam ? renderExam() : (views[tab] || renderChapters)();
  const tabs = [
    ["chapters", "⚔️ 章節"],
    ["map", "🗺️ 考場地圖"],
    ["achievements", "🏅 成就"],
    ["profile", "👤 個人主頁"],
    ["settings", "⚙️ 設定"],
  ];
  app.innerHTML = `<main class="wrap">
    ${renderHeader()}
    <nav class="tabs">${tabs.map(([id, label]) => `<button class="tab ${tab === id ? "active" : ""}" type="button" data-act="tab" data-tab="${id}">${label}</button>`).join("")}</nav>
    <div class="layout">
      ${renderArena()}
      <div class="workspace">${body}</div>
    </div>
  </main>
  ${renderToast()}
  ${renderOverlay()}`;
  if (ui.focusSearch) {
    const input = document.querySelector(".chapter-search");
    if (input) {
      input.focus();
      const pos = ui.searchCaret ?? input.value.length;
      input.setSelectionRange(pos, pos);
    }
    ui.focusSearch = false;
  }
  if (ui.scrollStudy) {
    document.querySelector(".play-minor.studying")?.scrollIntoView({ block: "center" });
    ui.scrollStudy = false;
  }
}

/* ---------- result handling ---------- */

function showToast(result) {
  const after = levelInfo(save.xp);
  const beforeXp = save.xp - result.exp;
  const before = levelInfo(beforeXp);
  const to = after.maxed ? 100 : (after.into / after.need) * 100;
  const from = after.level > before.level ? 0 : before.maxed ? 100 : (before.into / before.need) * 100;
  const tail = after.maxed ? "已經滿級！" : `距離下一個等級還差 ${after.toNext} EXP`;
  const levelUp = after.level > before.level ? `升級 Lv.${after.level}！` : "";
  ui.toast = { text: `+${result.exp} EXP！${levelUp}${tail}`, from, to, at: Date.now() };
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    ui.toast = null;
    document.querySelector(".exp-toast")?.remove();
  }, 3600);
}

function queueAfter(result) {
  if (result.achievements.length) ui.queue.push({ type: "achievement", items: result.achievements });
  if (result.drop) ui.queue.push({ type: "drop", title: result.drop });
  if (result.clear === "stage") {
    ui.queue.push({ type: "stage" });
    if (!save.dungeon) ui.queue.push({ type: "offer" });
  }
}

function showStudyTitles(titles) {
  if (!titles?.length) return;
  for (const title of titles) ui.queue.push({ type: "drop", title, source: "study" });
}

function handleCheckin(minorId) {
  const result = doCheckin(save, minorId, new Date());
  if (result.error) {
    window.alert(result.error);
    return false;
  }
  const card = pickCard({ title: result.minor.title, majorTitle: result.subject.title, pass: result.pass }, save.lastCard);
  save.lastCard = card.text;
  persist();
  ui.queue.push({ type: "battle", result, move: pickMove(result.subject, result.minor, result.pass) });
  ui.queue.push({ type: "card", card, chapter: result.minor.title, pass: result.pass, exp: result.exp });
  queueAfter(result);
  showToast(result);
  render();
}

function finishExam() {
  const exam = ui.exam;
  const result = doExam(save, exam.majorId, exam.correct, exam.questions.length, new Date());
  ui.exam = null;
  if (result.error) {
    window.alert(result.error);
    render();
    return;
  }
  persist();
  if (result.passed) ui.queue.push({ type: "battle", result, move: pickMove(result.subject, result.major, result.pass) });
  ui.queue.push({ type: "score", result, card: scoreCard(result.correct, result.total), wrong: exam.wrong });
  queueAfter(result);
  showToast(result);
  render();
}

/* ---------- events ---------- */

function onSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const action = form.dataset.action;
  const data = new FormData(form);
  const title = String(data.get("title") || "").trim();
  const id = form.dataset.id;
  if (action === "add-subject" && title) {
    const subject = { id: makeId(), title, majors: [] };
    groupOf(subject);
    save.subjects.push(subject);
    ui.guideOpen = subject.id;
  } else if (action === "add-minor" && title) {
    const found = locate(save, id);
    if (!found?.subject) return;
    const minor = { id: makeId(), title, boss: false, details: [] };
    groupOf(found.subject).minors.push(minor);
    ui.openMinorId = minor.id;
    ui.guideOpen = id;
  } else if (action === "add-detail") {
    const text = String(data.get("text") || "").trim();
    const found = locate(save, id);
    if (text && found?.minor) found.minor.details.push({ id: makeId(), text });
  } else if (action === "rename-subject" && title) {
    const found = locate(save, id);
    if (found?.subject && !found.major) {
      found.subject.title = title;
      groupOf(found.subject).title = title;
      ui.guideOpen = id;
    }
  } else if (action === "rename-minor" && title) {
    const found = locate(save, id);
    if (found?.minor && !found.detail) {
      found.minor.title = title;
      ui.guideOpen = found.subject.id;
    }
  } else if (action === "create-hero") {
    const hero = String(data.get("hero") || "").trim().slice(0, 12);
    if (!hero) return;
    save.heroName = hero;
    save.heroNamed = true;
  } else if (action === "add-question") {
    const choices = [0, 1, 2, 3].map((index) => String(data.get(`c${index}`) || "").trim()).filter(Boolean);
    const answer = Number(data.get("answer"));
    const prompt = String(data.get("prompt") || "").trim();
    const found = locate(save, id);
    if (!prompt || choices.length < 2 || !found?.major) return;
    if (answer >= choices.length) {
      window.alert("正確選項超出你填的選項數。");
      return;
    }
    found.major.questions.push({ id: makeId(), prompt, choices, answer });
  } else {
    return;
  }
  persist();
  render();
  if (action === "add-detail") document.querySelector(`form[data-action="add-detail"][data-id="${CSS.escape(id)}"] input`)?.focus();
}

const handlers = {
  tab(node) {
    ui.tab = node.dataset.tab;
    ui.exam = null;
  },
  "toggle-minor"(node, id) {
    ui.openMinorId = ui.openMinorId === id ? "" : id;
  },
  "toggle-quiz"(node, id) {
    ui.openQuizId = ui.openQuizId === id ? "" : id;
  },
  "toggle-edit"() {
    ui.editing = !ui.editing;
    ui.openMinorId = "";
    ui.openQuizId = "";
  },
  register(node, id) {
    handleCheckin(id);
    return true;
  },
  "start-exam"(node, id) {
    const found = locate(save, id);
    if (!found?.major || examBlock(save, found.major)) return;
    const questions = buildExam(found.major, Math.random, save);
    if (!questions.length) {
      window.alert("這科湊不出題目。請自訂考題，或多加幾個章節、細項。");
      return;
    }
    ui.exam = { majorId: id, questions, index: 0, picked: null, correct: 0, wrong: [] };
  },
  pick(node) {
    if (ui.exam) ui.exam.picked = Number(node.dataset.index);
  },
  "commit-answer"() {
    const exam = ui.exam;
    if (!exam || exam.picked == null) return;
    const question = exam.questions[exam.index];
    if (exam.picked === question.answer) exam.correct += 1;
    else exam.wrong.push(question);
    exam.picked = null;
    exam.index += 1;
    if (exam.index >= exam.questions.length) {
      finishExam();
      return true;
    }
  },
  "close-exam"() {
    ui.exam = null;
  },
  "next-overlay"() {
    ui.queue.shift();
  },
  "skip-anim"(node) {
    node.querySelector(".battle")?.classList.add("skip");
    return true;
  },
  "open-offer"() {
    ui.queue.push({ type: "offer" });
  },
  "accept-dungeon"() {
    save.dungeon = true;
    save.dungeonDeclined = false;
    ui.queue.shift();
    persist();
  },
  "decline-dungeon"() {
    save.dungeonDeclined = true;
    ui.queue.shift();
    persist();
  },
  "choose-strategy"(node) {
    setStrategy(save, Number(node.dataset.value));
    persist();
  },
  "confirm-subjects"() {
    if (!save.subjects.length) return;
    setStrategy(save, save.strategy === 5 ? 5 : 3);
    save.subjectsReady = true;
    persist();
  },
  "confirm-intro"() {
    save.introSeen = true;
    persist();
  },
  "set-strategy"(node) {
    const value = Number(node.dataset.value);
    if (value === save.strategy) return;
    if (!window.confirm(`改成刷 ${value} 遍？魔王血量會重算，已打掉的血不退回。`)) return;
    setStrategy(save, value);
    persist();
  },
  "toggle-boss"(node, id) {
    const found = locate(save, id);
    if (found?.minor) found.minor.boss = node.checked;
    persist();
  },
  "del-question"(node, id) {
    const found = locate(save, node.dataset.major);
    if (!found?.major) return;
    found.major.questions = found.major.questions.filter((question) => question.id !== id);
    persist();
  },
  equip(node) {
    save.equippedTitle = node.value && save.titles[node.value] ? node.value : "";
    persist();
  },
  "timer-start"() {
    startStudy(save);
    persist();
  },
  "timer-resume"() {
    resumeTimer(save);
    persist();
  },
  "timer-pause"() {
    showStudyTitles(pauseTimer(save));
    persist();
  },
  "study-cancel"() {
    showStudyTitles(stopStudy(save).titles);
    persist();
  },
  "end-day"() {
    showStudyTitles(pauseTimer(save));
    persist();
    ui.report = true;
  },
  "close-report"() {
    ui.report = false;
  },
  "share-report"() {
    const level = levelInfo(save.xp).level;
    const canvas = drawReportCanvas({ ...dailyReport(save, new Date()), heroName: save.heroName, level, title: shownTitle().text });
    const link = document.createElement("a");
    link.download = `地政士今日戰報-${dayKey()}.png`;
    link.href = canvas.toDataURL("image/png");
    document.body.append(link);
    link.click();
    link.remove();
    return true;
  },
  "apply-name"() {
    save.heroName = document.querySelector("#hero-name").value.trim().slice(0, 12) || "考生";
    save.heroNamed = true;
    persist();
  },
  "delete-hero"() {
    if (!window.confirm("刪除這個角色？名字、念書時間、章節進度和稱號都會清掉，回到創立角色。此動作無法復原。")) return;
    save = applyCurriculum(defaultSave());
    ui.openSubjects = null;
    ui.exam = null;
    ui.queue = [];
    ui.report = false;
    ui.toast = null;
    ui.tab = "chapters";
    ui.query = "";
    persist();
  },
  "restore-curriculum"() {
    if (!window.confirm("把內建章節裡你沒有的部分補回來？你自己加的章節和進度都會留著。")) return;
    restoreCurriculum(save);
    persist();
    ui.tab = "chapters";
  },
  "reset-progress"() {
    if (!window.confirm("清除各章遍數、魔王血量、經驗、成就和頭銜？章節目錄會留下。")) return;
    clearProgress(true);
  },
  "reset-all"() {
    if (!window.confirm("清空全部紀錄，章節回到內建版本？你自己加的章節也會拿掉。")) return;
    const keepName = save.heroName;
    const named = save.heroNamed;
    const subjectsReady = save.subjectsReady;
    const introSeen = save.introSeen;
    const strategy = save.strategy;
    const strategyChosen = save.strategyChosen;
    save = applyCurriculum(defaultSave());
    save.heroName = keepName;
    save.heroNamed = named;
    save.subjectsReady = subjectsReady;
    save.introSeen = introSeen;
    save.strategy = strategy;
    save.strategyChosen = strategyChosen;
    ui.openSubjects = null;
    persist();
  },
};

function clearProgress(everything) {
  save.minorPasses = {};
  save.examPasses = {};
  save.drafts = {};
  save.dealtByPass = {};
  save.certificate = false;
  save.dungeon = false;
  save.dungeonDeclined = false;
  if (everything) {
    save.xp = 0;
    save.days = {};
    save.achievements = {};
    save.eligible = {};
    save.titles = {};
    save.equippedTitle = "";
    save.dropMisses = 0;
    save.counters = { perfectProperty: 0, landLawPerfectStreak: 0 };
    save.lateNight = { key: "", checkin: false, exam: false };
  }
  persist();
}

function onClick(event) {
  const node = event.target.closest("[data-act]");
  if (!node || node.tagName === "INPUT") return;
  const act = node.dataset.act;
  const id = node.dataset.id;
  if (act.startsWith("del-") && act !== "del-question") {
    const found = locate(save, id);
    if (!found) return;
    const label = found.detail?.text || found.minor?.title || found.subject.title;
    if (!window.confirm(`刪除「${label}」？已記錄的遍數會一起拿掉。已經打掉的魔王血不會退回。`)) return;
    const guide = node.closest(".guide-subject");
    if (act !== "del-subject" && guide) ui.guideOpen = guide.dataset.subject;
    forgetBuiltin(save, id);
    if (act === "del-subject") save.subjects.splice(found.si, 1);
    else if (act === "del-minor") found.major.minors.splice(found.mi, 1);
    else found.minor.details.splice(found.di, 1);
    persist();
    render();
    return;
  }
  if (act.startsWith("move-")) {
    const found = locate(save, id);
    const dir = Number(node.dataset.dir);
    if (!found) return;
    const guide = node.closest(".guide-subject");
    if (guide) ui.guideOpen = guide.dataset.subject;
    if (act === "move-subject") moveItem(save.subjects, found.si, dir);
    else if (found.minor) moveItem(found.major.minors, found.mi, dir);
    persist();
    render();
    return;
  }
  const handler = handlers[act];
  if (!handler) return;
  const handled = handler(node, id, event);
  if (handled !== true) render();
}

function onChange(event) {
  const node = event.target;
  const act = node.dataset.act;
  if (act === "edit-detail") {
    const found = locate(save, node.dataset.id);
    const text = node.value.trim();
    if (found?.detail && text) found.detail.text = text;
    persist();
    render();
  } else if (act === "register") {
    if (!node.checked) return;
    if (handleCheckin(node.dataset.id) === false) node.checked = false;
  } else if (act === "toggle-boss" || act === "equip") {
    handlers[act](node, node.dataset.id);
    render();
  }
}

app.addEventListener(
  "toggle",
  (event) => {
    const node = event.target;
    if (!node.classList?.contains("play-subject") && !node.classList?.contains("guide-subject")) return;
    if (node.classList.contains("guide-subject")) {
      ui.guideOpen = node.open ? node.dataset.subject : "";
      return;
    }
    // 搜尋時每一科都強制展開，那不算使用者的選擇，不要記下來
    if (ui.query.trim()) return;
    if (!ui.openSubjects) ui.openSubjects = new Set();
    if (node.open) ui.openSubjects.add(node.dataset.subject);
    else ui.openSubjects.delete(node.dataset.subject);
  },
  true,
);
app.addEventListener("submit", onSubmit);
app.addEventListener("click", onClick);
app.addEventListener("change", onChange);
app.addEventListener("compositionstart", (event) => {
  if (event.target.dataset?.act === "chapter-search") ui.composing = true;
});
app.addEventListener("compositionend", (event) => {
  if (event.target.dataset?.act !== "chapter-search") return;
  ui.composing = false;
  ui.query = event.target.value;
  ui.focusSearch = true;
  ui.searchCaret = event.target.selectionStart;
  render();
});
app.addEventListener("input", (event) => {
  if (ui.composing || event.target.dataset?.act !== "chapter-search") return;
  ui.query = event.target.value;
  ui.focusSearch = true;
  ui.searchCaret = event.target.selectionStart;
  render();
});

setInterval(() => {
  const node = document.querySelector("#focus-clock");
  if (node) node.textContent = clock(focusMsToday(save));
  if (save.timer.running && !document.querySelector(".overlay")) {
    const fresh = grantStudyTitles(save);
    if (fresh.length) {
      showStudyTitles(fresh);
      persist();
      render();
      return;
    }
  }
  if (!save.timer.running) return;
  const session = clock(sessionMs(save));
  for (const live of document.querySelectorAll('[data-live="session"]')) live.textContent = session;
}, 1000);

preloadArt();

window.addEventListener("storage", () => {
  save = loadSave();
  render();
});

render();
