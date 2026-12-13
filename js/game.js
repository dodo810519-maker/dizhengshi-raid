import { questionsFor } from "./bank.js";
import { CURRICULUM, RETIRED_BUILTINS } from "./curriculum.js";

export const STORAGE_KEY = "dizhengshi-raid-v1";
export const HP_PER_MINOR_PASS = 100;
export const LEVEL_CAP = 50;
export const DROP_RATE = 0.35;
export const PITY_ROLLS = 6;
export const CRIT_MULTIPLIER = 1.5;
const MAX_TIMER_STRETCH_MS = 12 * 60 * 60 * 1000;

export const BOSS_FORMS = {
  1: "【地政士考核官】",
  2: "【極致地政士·滿血復甦】",
};

export const ACHIEVEMENTS = [
  { id: "property", icon: "📜", name: "物權守護者", desc: "名稱含「物權」的章節都至少唸完 1 遍" },
  { id: "landlaw", icon: "⚖️", name: "法規拆解大師", desc: "名稱含「土地法」的科目，累積登記 50 次" },
  { id: "tax", icon: "💰", name: "節稅神算子", desc: "名稱含「稅」的科目，每個章節都唸到第 2 遍" },
  { id: "grandslam", icon: "🔥", name: "三刷大滿貫", desc: "任一科目的全部章節，唸完你選的遍數" },
  { id: "streak7", icon: "⚡", name: "連續奮戰 7 天", desc: "連續 7 天都有登記唸書" },
  { id: "streak30", icon: "⚡", name: "連續奮戰 30 天", desc: "連續 30 天都有登記唸書" },
];

export const TITLES = [
  { id: "propertyGod", icon: "📜", name: "物權守護神", cond: "民法科目的小測驗拿滿分 3 次" },
  { id: "ripper", icon: "⚖️", name: "條文撕裂者", cond: "名稱含「土地法」的科目，連續 3 次考試都滿分" },
  { id: "abacus", icon: "🧮", name: "房地稅算盤", cond: "稅法科目的小測驗拿滿分" },
  { id: "registrar", icon: "🛡️", name: "登記入門大師", cond: "名稱含「登記」的科目考試拿滿分" },
  { id: "caffeine", icon: "☕", name: "深夜咖啡因大師", cond: "同一晚 22:00 以後，登記唸書也完成考試" },
  { id: "sharpshooter", icon: "🔥", name: "連續七天百發百中", cond: "連續 7 天，每天考試至少答對 1 題" },
  { id: "secondPass", icon: "🔄", name: "二刷見山不是山", cond: "所有章節都唸到第 2 遍" },
  { id: "national", icon: "👑", name: "準國家地政士", cond: "所有章節都唸完 3 遍" },
];

export const STUDY_TITLES = [
  { id: "read30", icon: "📖", name: "晨讀謄本生", cond: "累計唸書 30 分鐘", ms: 30 * 60 * 1000 },
  { id: "read2h", icon: "🕯️", name: "燈下條文客", cond: "累計唸書 2 小時", ms: 2 * 60 * 60 * 1000 },
  { id: "read8h", icon: "📚", name: "書堆值日生", cond: "累計唸書 8 小時", ms: 8 * 60 * 60 * 1000 },
  { id: "read24h", icon: "🌙", name: "日夜地政士", cond: "累計唸書 24 小時", ms: 24 * 60 * 60 * 1000 },
];

export function makeId() {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

export function passWeight(pass) {
  if (pass <= 1) return 100;
  if (pass === 2) return 150;
  return 200;
}

export function tierOf(pass) {
  if (pass <= 1) return { key: "t1", label: "普通攻擊" };
  if (pass === 2) return { key: "t2", label: "技能攻擊" };
  return { key: "t3", label: "終極大招" };
}

/* ---------- dates ---------- */

export function dayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function shiftDay(key, delta) {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + delta));
}

export function longestRun(keys) {
  const set = new Set(keys);
  let best = 0;
  for (const key of set) {
    if (set.has(shiftDay(key, -1))) continue;
    let length = 1;
    let cursor = key;
    while (set.has(shiftDay(cursor, 1))) {
      length += 1;
      cursor = shiftDay(cursor, 1);
    }
    best = Math.max(best, length);
  }
  return best;
}

export function currentRun(keys, today) {
  const set = new Set(keys);
  let cursor = set.has(today) ? today : set.has(shiftDay(today, -1)) ? shiftDay(today, -1) : "";
  let length = 0;
  while (cursor && set.has(cursor)) {
    length += 1;
    cursor = shiftDay(cursor, -1);
  }
  return length;
}

function nightKey(date) {
  const hour = date.getHours();
  if (hour >= 22) return dayKey(date);
  if (hour < 5) return shiftDay(dayKey(date), -1);
  return "";
}

/* ---------- save ---------- */

export function defaultSave() {
  return {
    version: 2,
    heroName: "考生",
    heroNamed: false,
    subjectsReady: false,
    introSeen: false,
    strategy: 3,
    strategyChosen: false,
    dungeon: false,
    dungeonDeclined: false,
    certificate: false,
    xp: 0,
    subjects: [],
    curriculumSeeded: false,
    removedBuiltins: [],
    minorPasses: {},
    examPasses: {},
    drafts: {},
    dealtByPass: {},
    days: {},
    achievements: {},
    eligible: {},
    titles: {},
    equippedTitle: "",
    dropMisses: 0,
    counters: { perfectProperty: 0, landLawPerfectStreak: 0 },
    lateNight: { key: "", checkin: false, exam: false },
    timer: { running: false, startedAt: 0, sessionMs: 0, minorId: "" },
    studyMs: {},
    lastCard: "",
  };
}

function cleanQuestions(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((q) => q && q.id && q.prompt && Array.isArray(q.choices) && q.choices.length >= 2)
    .map((q) => {
      const choices = q.choices.map((choice) => String(choice)).slice(0, 4);
      return {
        id: String(q.id),
        prompt: String(q.prompt),
        choices,
        answer: Math.min(Math.max(0, Number(q.answer) || 0), choices.length - 1),
      };
    });
}

function cleanSubjects(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((subject) => subject && subject.id && subject.title)
    .map((subject) => ({
      id: String(subject.id),
      title: String(subject.title),
      majors: (Array.isArray(subject.majors) ? subject.majors : [])
        .filter((major) => major && major.id && major.title)
        .map((major) => ({
          id: String(major.id),
          title: String(major.title),
          boss: Boolean(major.boss),
          questions: cleanQuestions(major.questions),
          minors: (Array.isArray(major.minors) ? major.minors : [])
            .filter((minor) => minor && minor.id && minor.title)
            .map((minor) => ({
              id: String(minor.id),
              title: String(minor.title),
              boss: Boolean(minor.boss),
              details: (Array.isArray(minor.details) ? minor.details : [])
                .filter((detail) => detail && detail.id && detail.text)
                .map((detail) => ({ id: String(detail.id), text: String(detail.text) })),
            })),
        })),
    }));
}

function applyGuideFlags(save, raw) {
  const alreadyPlaying = save.heroNamed && save.strategyChosen;
  if (raw.subjectsReady === true) save.subjectsReady = true;
  else if (raw.subjectsReady === false) save.subjectsReady = false;
  else save.subjectsReady = alreadyPlaying;
  if (raw.introSeen === true) save.introSeen = true;
  else if (raw.introSeen === false) save.introSeen = false;
  else save.introSeen = alreadyPlaying;
}

function plainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
}

function numberMap(value, cap) {
  const out = {};
  for (const [key, raw] of Object.entries(plainObject(value))) {
    const n = Math.max(0, Math.floor(Number(raw) || 0));
    out[key] = cap ? Math.min(cap, n) : n;
  }
  return out;
}

function migrateV1(raw, save) {
  const loops = Number(raw.targetLoops) || 3;
  save.strategy = loops > 3 ? 5 : 3;
  save.strategyChosen = false;
  save.dungeon = save.strategy === 3 && Object.values(save.minorPasses).some((n) => n > 3);
  save.xp = 0;
  for (const subject of save.subjects) {
    for (const major of subject.majors) {
      for (const minor of major.minors) {
        for (let pass = 1; pass <= (save.minorPasses[minor.id] || 0); pass += 1) save.xp += checkinExp(pass, false);
      }
      save.xp += (save.examPasses[major.id] || 0) * 100;
    }
  }
  for (const phase of phasesOf(save)) {
    const rows = countableRows(save);
    const base = rows.length * (phase.end - phase.start + 1) * HP_PER_MINOR_PASS;
    let totalWeight = 0;
    for (let pass = phase.start; pass <= phase.end; pass += 1) totalWeight += rows.length * passWeight(pass);
    if (!totalWeight) continue;
    for (let pass = phase.start; pass <= phase.end; pass += 1) {
      const done = rows.filter((row) => (save.minorPasses[row.minor.id] || 0) >= pass).length;
      save.dealtByPass[pass] = Math.floor((base * done * passWeight(pass)) / totalWeight);
    }
  }
}

export function normalizeSave(raw) {
  const save = defaultSave();
  if (!raw || typeof raw !== "object") return applyCurriculum(save);
  save.heroName = String(raw.heroName || "").trim().slice(0, 12) || "考生";
  if (raw.heroNamed === true) save.heroNamed = true;
  else if (raw.heroNamed === false) save.heroNamed = false;
  else save.heroNamed = save.heroName !== "考生";
  save.subjects = cleanSubjects(raw.subjects);
  save.curriculumSeeded = Boolean(raw.curriculumSeeded);
  save.removedBuiltins = Array.isArray(raw.removedBuiltins) ? raw.removedBuiltins.map(String) : [];
  save.minorPasses = numberMap(raw.minorPasses, 5);
  save.examPasses = numberMap(raw.examPasses, 5);
  save.drafts = plainObject(raw.drafts);
  dropRetired(save);
  flattenSubjects(save);

  if (Number(raw.version) !== 2) {
    migrateV1(raw, save);
    applyGuideFlags(save, raw);
    return applyCurriculum(pruneSave(save));
  }

  save.strategy = Number(raw.strategy) === 5 ? 5 : 3;
  save.strategyChosen = Boolean(raw.strategyChosen);
  applyGuideFlags(save, raw);
  save.dungeon = save.strategy === 3 && Boolean(raw.dungeon);
  save.dungeonDeclined = Boolean(raw.dungeonDeclined);
  save.certificate = Boolean(raw.certificate);
  save.xp = Math.max(0, Number(raw.xp) || 0);
  save.dealtByPass = numberMap(raw.dealtByPass);
  save.days = {};
  for (const [key, day] of Object.entries(plainObject(raw.days))) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !day || typeof day !== "object") continue;
    save.days[key] = {
      checkins: Math.max(0, Number(day.checkins) || 0),
      exams: Math.max(0, Number(day.exams) || 0),
      examCorrect: Math.max(0, Number(day.examCorrect) || 0),
      exp: Math.max(0, Number(day.exp) || 0),
      focusMs: Math.max(0, Number(day.focusMs) || 0),
      conquered: Array.isArray(day.conquered)
        ? day.conquered
            .filter((item) => item && item.title)
            .map((item) => ({ title: String(item.title), pass: Number(item.pass) || 1, ms: Math.max(0, Number(item.ms) || 0) }))
        : [],
    };
  }
  save.achievements = plainObject(raw.achievements);
  save.eligible = plainObject(raw.eligible);
  save.titles = plainObject(raw.titles);
  save.equippedTitle = save.titles[raw.equippedTitle] ? String(raw.equippedTitle) : "";
  save.dropMisses = Math.max(0, Math.floor(Number(raw.dropMisses) || 0));
  const counters = plainObject(raw.counters);
  save.counters = {
    perfectProperty: Math.max(0, Number(counters.perfectProperty) || 0),
    landLawPerfectStreak: Math.max(0, Number(counters.landLawPerfectStreak) || 0),
  };
  const late = plainObject(raw.lateNight);
  save.lateNight = { key: String(late.key || ""), checkin: Boolean(late.checkin), exam: Boolean(late.exam) };
  const timer = plainObject(raw.timer);
  save.timer = {
    running: Boolean(timer.running) && Number(timer.startedAt) > 0,
    startedAt: Number(timer.startedAt) || 0,
    sessionMs: Math.max(0, Number(timer.sessionMs) || 0),
    minorId: "",
  };
  save.studyMs = numberMap(raw.studyMs);
  save.lastCard = String(raw.lastCard || "");
  return applyCurriculum(pruneSave(save));
}

/* ---------- built-in curriculum ---------- */

function cloneBuiltin(node, level) {
  if (level === "subject") return { id: node.id, title: node.title, majors: node.majors.map((major) => cloneBuiltin(major, "major")) };
  if (level === "major") {
    return {
      id: node.id,
      title: node.title,
      boss: Boolean(node.boss),
      questions: (node.questions || []).map((q) => ({ ...q, choices: [...q.choices] })),
      minors: node.minors.map((minor) => cloneBuiltin(minor, "minor")),
    };
  }
  return {
    id: node.id,
    title: node.title,
    boss: Boolean(node.boss),
    details: (node.details || []).map((detail, i) => (typeof detail === "string" ? { id: `${node.id}-d${i + 1}`, text: detail } : { ...detail })),
  };
}

export function isBuiltin(id) {
  return String(id).startsWith("b:");
}

/** 科目底下那個看不見的群組：章節、小測驗、自訂考題都掛在這裡。沒有就建一個。 */
export function groupOf(subject) {
  if (!subject.majors.length) {
    subject.majors.push({ id: makeId(), title: subject.title, boss: false, questions: [], minors: [] });
  }
  return subject.majors[0];
}

/** 把舊的「科目 → 大章 → 小章」壓成「科目 → 章節」：所有小章併進第一個群組，大章的魔王旗幟落到它的小章上。 */
function flattenSubjects(save) {
  for (const subject of save.subjects) {
    if (subject.majors.length <= 1) {
      if (subject.majors[0]?.boss) {
        for (const minor of subject.majors[0].minors) minor.boss = true;
        subject.majors[0].boss = false;
      }
      continue;
    }
    const [first, ...rest] = subject.majors;
    let exams = save.examPasses[first.id] || 0;
    for (const major of [first, ...rest]) {
      if (major.boss) for (const minor of major.minors) minor.boss = true;
      major.boss = false;
    }
    for (const major of rest) {
      first.minors.push(...major.minors);
      first.questions.push(...major.questions);
      if (major.minors.length) exams = Math.min(exams, save.examPasses[major.id] || 0);
      delete save.examPasses[major.id];
    }
    if (exams) save.examPasses[first.id] = exams;
    else delete save.examPasses[first.id];
    subject.majors = [first];
  }
  // 群組只是內部容器，名稱跟著科目走
  for (const subject of save.subjects) if (subject.majors[0]) subject.majors[0].title = subject.title;
}

// 只在名稱還是舊的預設時才改名。使用者自己改過的名稱留著。
const PREVIOUS_SUBJECT_TITLES = {
  "b:tax": ["土地稅法規"],
};

function syncBuiltinTitle(subject, spec) {
  const previous = PREVIOUS_SUBJECT_TITLES[spec.id] || [];
  if (subject.title === spec.title || previous.includes(subject.title)) subject.title = spec.title;
}

function placeSubject(save, subject) {
  const rank = new Map(CURRICULUM.map((item, index) => [item.id, index]));
  const mine = rank.get(subject.id) ?? 1000;
  const index = save.subjects.findIndex((item) => rank.has(item.id) && rank.get(item.id) > mine);
  if (index < 0) save.subjects.push(subject);
  else save.subjects.splice(index, 0, subject);
}

function mergeCurriculum(save) {
  const removed = new Set(save.removedBuiltins);
  for (const subjectSpec of CURRICULUM) {
    if (removed.has(subjectSpec.id)) continue;
    let subject = save.subjects.find((item) => item.id === subjectSpec.id);
    if (!subject) {
      subject = cloneBuiltin(subjectSpec, "subject");
      for (const major of subject.majors) major.minors = major.minors.filter((minor) => !removed.has(minor.id));
      placeSubject(save, subject);
      continue;
    }
    syncBuiltinTitle(subject, subjectSpec);
    const group = groupOf(subject);
    group.title = subject.title;
    for (const majorSpec of subjectSpec.majors) {
      for (const minorSpec of majorSpec.minors) {
        if (removed.has(minorSpec.id) || group.minors.some((item) => item.id === minorSpec.id)) continue;
        group.minors.push(cloneBuiltin(minorSpec, "minor"));
      }
    }
  }
}

function dropRetired(save) {
  const retired = new Set(RETIRED_BUILTINS);
  save.subjects = save.subjects.filter((subject) => !retired.has(subject.id));
  for (const subject of save.subjects) {
    subject.majors = subject.majors.filter((major) => !retired.has(major.id));
    for (const major of subject.majors) major.minors = major.minors.filter((minor) => !retired.has(minor.id));
  }
}

export function applyCurriculum(save) {
  if (!save.curriculumSeeded) {
    if (save.subjects.length) return save;
    save.curriculumSeeded = true;
  }
  dropRetired(save);
  mergeCurriculum(save);
  return pruneSave(save);
}

export function restoreCurriculum(save) {
  save.removedBuiltins = [];
  save.curriculumSeeded = true;
  dropRetired(save);
  mergeCurriculum(save);
  pruneSave(save);
}

export function forgetBuiltin(save, id) {
  if (isBuiltin(id) && !save.removedBuiltins.includes(id)) save.removedBuiltins.push(id);
}

export function pruneSave(save) {
  const minorIds = new Set();
  const majorIds = new Set();
  const detailIds = new Map();
  for (const subject of save.subjects) {
    for (const major of subject.majors) {
      majorIds.add(major.id);
      for (const minor of major.minors) {
        minorIds.add(minor.id);
        detailIds.set(minor.id, new Set(minor.details.map((detail) => detail.id)));
      }
    }
  }
  for (const id of Object.keys(save.minorPasses)) if (!minorIds.has(id)) delete save.minorPasses[id];
  for (const id of Object.keys(save.examPasses)) if (!majorIds.has(id)) delete save.examPasses[id];
  save.timer.minorId = "";
  for (const id of Object.keys(save.studyMs)) if (!minorIds.has(id)) delete save.studyMs[id];
  for (const id of Object.keys(save.drafts)) {
    const allowed = detailIds.get(id);
    if (!allowed) {
      delete save.drafts[id];
      continue;
    }
    const list = Array.isArray(save.drafts[id]) ? save.drafts[id] : [];
    save.drafts[id] = list.map(String).filter((detailId) => allowed.has(detailId));
  }
  return save;
}

export function loadSave() {
  try {
    return normalizeSave(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
  } catch {
    return defaultSave();
  }
}

export function writeSave(save) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pruneSave(save)));
}

/* ---------- structure ---------- */

export function countableMinors(major) {
  return major.minors;
}

export function countableRows(save) {
  const rows = [];
  for (const subject of save.subjects) {
    for (const major of subject.majors) {
      for (const minor of countableMinors(major)) rows.push({ subject, major, minor });
    }
  }
  return rows;
}

export function locate(save, id) {
  for (let si = 0; si < save.subjects.length; si += 1) {
    const subject = save.subjects[si];
    if (subject.id === id) return { subject, si };
    for (let mj = 0; mj < subject.majors.length; mj += 1) {
      const major = subject.majors[mj];
      if (major.id === id) return { subject, si, major, mj };
      for (let mi = 0; mi < major.minors.length; mi += 1) {
        const minor = major.minors[mi];
        if (minor.id === id) return { subject, si, major, mj, minor, mi };
        for (let di = 0; di < minor.details.length; di += 1) {
          const detail = minor.details[di];
          if (detail.id === id) return { subject, si, major, mj, minor, mi, detail, di };
        }
      }
    }
  }
  return null;
}

export function moveItem(list, index, dir) {
  const next = index + dir;
  if (next < 0 || next >= list.length) return;
  const [item] = list.splice(index, 1);
  list.splice(next, 0, item);
}

/* ---------- phases & HP ---------- */

export function maxPasses(save) {
  return save.strategy === 5 || save.dungeon ? 5 : 3;
}

export function phasesOf(save) {
  if (save.strategy === 5) return [{ id: 1, start: 1, end: 5, form: 1 }];
  const list = [{ id: 1, start: 1, end: 3, form: 1 }];
  if (save.dungeon) list.push({ id: 2, start: 4, end: 5, form: 2 });
  return list;
}

export function phaseOfPass(save, pass) {
  return phasesOf(save).find((phase) => pass >= phase.start && pass <= phase.end) || null;
}

export function phaseState(save, phase) {
  const rows = countableRows(save);
  const base = rows.length * (phase.end - phase.start + 1) * HP_PER_MINOR_PASS;
  let remCount = 0;
  let remWeight = 0;
  for (const row of rows) {
    const passes = save.minorPasses[row.minor.id] || 0;
    for (let pass = Math.max(passes + 1, phase.start); pass <= phase.end; pass += 1) {
      remCount += 1;
      remWeight += passWeight(pass);
    }
  }
  let dealt = 0;
  for (let pass = phase.start; pass <= phase.end; pass += 1) dealt += save.dealtByPass[pass] || 0;
  const maxHp = Math.max(base, dealt + remCount);
  const hp = remCount === 0 ? 0 : maxHp - dealt;
  return {
    phase,
    rows: rows.length,
    base,
    dealt,
    maxHp: remCount === 0 ? Math.max(base, dealt) : maxHp,
    hp,
    remCount,
    remWeight,
    cleared: rows.length > 0 && remCount === 0,
  };
}

export function currentPhase(save) {
  const phases = phasesOf(save);
  if (phases.length > 1 && phaseState(save, phases[0]).cleared) return phases[1];
  return phases[0];
}

export function bossMood(state) {
  if (!state.rows) return "empty";
  if (state.hp <= 0) return "ko";
  const pct = Math.ceil((state.hp / state.maxHp) * 100);
  if (pct >= 75) return "full";
  if (pct >= 40) return "tired";
  return "kneel";
}

export function previewDamage(save, pass, kind, crit = false) {
  const phase = phaseOfPass(save, pass);
  if (!phase) return 0;
  const state = phaseState(save, phase);
  if (kind === "checkin") {
    if (state.remCount <= 1) return state.hp;
    const raw = Math.round((state.hp * passWeight(pass)) / state.remWeight);
    return Math.min(Math.max(raw, 1), state.hp - (state.remCount - 1));
  }
  if (state.remCount === 0) return 0;
  let raw = Math.round((state.hp * passWeight(pass)) / state.remWeight);
  if (crit) raw = Math.round(raw * CRIT_MULTIPLIER);
  return Math.min(Math.max(raw, 0), state.hp - state.remCount);
}

export function progressInfo(save) {
  const rows = countableRows(save);
  const loops = maxPasses(save);
  const total = rows.length * loops;
  let done = 0;
  for (const row of rows) done += Math.min(loops, save.minorPasses[row.minor.id] || 0);
  return { done, total, pct: total ? Math.round((done / total) * 1000) / 10 : 0 };
}

export function setStrategy(save, strategy) {
  save.strategy = strategy === 5 ? 5 : 3;
  save.strategyChosen = true;
  if (save.strategy === 5) {
    save.dungeon = false;
  } else {
    const beyond =
      Object.values(save.minorPasses).some((n) => n > 3) || Object.values(save.examPasses).some((n) => n > 3);
    if (beyond) save.dungeon = true;
  }
}

/* ---------- EXP ---------- */

export function checkinExp(pass, boss) {
  return Math.round(passWeight(pass) * (boss ? 1.5 : 1));
}

export function examExp(correct, total, boss) {
  const perfect = total > 0 && correct === total;
  return Math.round((40 + correct * 20 + (perfect ? 40 : 0)) * (boss ? 1.5 : 1));
}

export function levelNeed(level) {
  return 200 + 45 * (level - 1);
}

export function levelInfo(xp) {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (level < LEVEL_CAP && rest >= levelNeed(level)) {
    rest -= levelNeed(level);
    level += 1;
  }
  const maxed = level >= LEVEL_CAP;
  return {
    level,
    into: maxed ? 0 : rest,
    need: maxed ? 0 : levelNeed(level),
    toNext: maxed ? 0 : levelNeed(level) - rest,
    maxed,
  };
}

export function levelTitle(level) {
  if (level <= 2) return { name: "地政菜鳥", max: false };
  if (level <= 5) return { name: "謄本閱讀新手", max: false };
  if (level <= 10) return { name: "土地法規研習者", max: false };
  if (level <= 15) return { name: "稅務試算達人", max: false };
  if (level <= 23) return { name: "申論題解題大師", max: false };
  if (level <= 30) return { name: "產權過戶高手", max: false };
  return { name: "國家榜首地政士", max: true };
}

/* ---------- gating ---------- */

export function checkinBlock(save, major, minor) {
  const passes = save.minorPasses[minor.id] || 0;
  const exams = save.examPasses[major.id] || 0;
  if (passes >= maxPasses(save)) {
    return save.strategy === 3 && !save.dungeon ? "三刷完成！打倒魔王後可以開啟 5 刷隱藏副本" : "已達目標遍數";
  }
  if (passes > exams) return `先通過這科第 ${passes} 遍的小測驗，才能唸下一遍`;
  return "";
}

/** 下一個該做的動作。先把每一遍唸完、考完，再進下一遍；同一遍裡照章節順序。 */
export function nextAction(save) {
  if (!countableRows(save).length) return { kind: "empty" };
  let best = null;
  let order = 0;
  const seenExam = new Set();
  const consider = (action) => {
    const mine = order;
    order += 1;
    if (!best || action.round < best.round || (action.round === best.round && mine < best.order)) {
      best = { ...action, order: mine };
    }
  };
  for (const row of countableRows(save)) {
    const passes = save.minorPasses[row.minor.id] || 0;
    if (!checkinBlock(save, row.major, row.minor)) {
      consider({ kind: "study", ...row, pass: passes + 1, round: passes });
    }
    if (!seenExam.has(row.major.id)) {
      seenExam.add(row.major.id);
      const exams = save.examPasses[row.major.id] || 0;
      if (!examBlock(save, row.major)) {
        consider({ kind: "exam", subject: row.subject, major: row.major, pass: exams + 1, round: exams });
      }
    }
  }
  if (best) {
    delete best.round;
    delete best.order;
    return best;
  }
  const phases = phasesOf(save);
  if (save.strategy === 3 && !save.dungeon && phases.length && phaseState(save, phases[0]).cleared) {
    return { kind: "dungeon" };
  }
  return { kind: "done" };
}

function otherMinorTitles(save, major) {
  const own = new Set(major.minors.map((minor) => minor.title));
  const titles = new Set();
  for (const subject of save.subjects) {
    for (const item of subject.majors) {
      if (item === major) continue;
      for (const minor of item.minors) if (!own.has(minor.title)) titles.add(minor.title);
    }
  }
  return [...titles];
}

export function examBlock(save, major) {
  const minors = countableMinors(major);
  if (!minors.length) return "這科還沒有章節";
  const exams = save.examPasses[major.id] || 0;
  if (exams >= maxPasses(save)) return "這科的小測驗已全部完成";
  const pending = minors.filter((minor) => (save.minorPasses[minor.id] || 0) <= exams);
  if (pending.length) return `第 ${exams + 1} 遍還沒唸完：${pending.map((minor) => minor.title).join("、")}`;
  if (!buildExam(major, Math.random, save).length) return "湊不出題目：請自訂考題，或在別的科目也加上章節";
  return "";
}

/* ---------- exam ---------- */

function shuffle(list, rng = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function presentQuestion(question, rng) {
  const tagged = question.choices.map((choice, index) => ({ choice, correct: index === Number(question.answer) }));
  const order = shuffle(tagged, rng);
  const answer = order.findIndex((entry) => entry.correct);
  return {
    prompt: question.prompt,
    choices: order.map((entry) => entry.choice),
    answer: answer < 0 ? 0 : answer,
    explain: question.explain || "",
    tag: question.tag || "",
  };
}

export function buildExam(major, rng = Math.random, save = null) {
  const minors = countableMinors(major);
  const titlesById = new Map(minors.map((minor) => [minor.id, minor.title]));
  const custom = (major.questions || []).map((question) => ({
    prompt: question.prompt,
    choices: [...question.choices],
    answer: question.answer,
    explain: "",
    tag: "自訂考題",
  }));
  const bank = questionsFor(titlesById.keys()).map((question) => ({
    ...question,
    tag: titlesById.get(question.chapterId) || "",
  }));
  const picked = [];
  const used = new Set();
  const take = (list) => {
    for (const question of shuffle(list, rng)) {
      if (picked.length >= 5 || used.has(question.prompt)) continue;
      used.add(question.prompt);
      picked.push(question);
    }
  };
  take(custom);
  take(bank);
  const questions = picked.map((question) => presentQuestion(question, rng));
  if (questions.length >= 5) return questions;
  const titles = [...new Set(minors.map((minor) => minor.title))];
  if (titles.length >= 2) {
    const pool = shuffle(
      minors.flatMap((minor) => minor.details.map((detail) => ({ text: detail.text, minor }))),
      rng,
    );
    for (const entry of pool) {
      if (questions.length >= 5) break;
      const others = titles.filter((title) => title !== entry.minor.title);
      const choices = shuffle([entry.minor.title, ...shuffle(others, rng).slice(0, 3)], rng);
      questions.push({
        prompt: `「${entry.text}」是哪個章節的重點？`,
        choices,
        answer: choices.indexOf(entry.minor.title),
        explain: "",
        tag: "",
      });
    }
  }
  const outside = save ? otherMinorTitles(save, major) : [];
  if (questions.length < 5 && outside.length >= 1) {
    for (const title of shuffle(titles, rng)) {
      if (questions.length >= 5) break;
      const choices = shuffle([title, ...shuffle(outside, rng).slice(0, 3)], rng);
      questions.push({
        prompt: `下列哪一個是「${major.title}」的章節？`,
        choices,
        answer: choices.indexOf(title),
        explain: "",
        tag: "",
      });
    }
  }
  return questions;
}

export function examPassed(correct, total) {
  return total > 0 && correct * 5 >= total * 3;
}

/* ---------- records ---------- */

function touchDay(save, key) {
  if (!save.days[key]) {
    save.days[key] = { checkins: 0, exams: 0, examCorrect: 0, exp: 0, focusMs: 0, conquered: [] };
  }
  return save.days[key];
}

function markLateNight(save, now, kind) {
  const key = nightKey(now);
  if (!key) return;
  if (save.lateNight.key !== key) save.lateNight = { key, checkin: false, exam: false };
  save.lateNight[kind] = true;
}

function hasWord(row, word) {
  return row.subject.title.includes(word) || row.major.title.includes(word) || Boolean(row.minor?.title.includes(word));
}

export function achievementStatus(save, today = dayKey()) {
  const rows = countableRows(save);
  const passesOf = (row) => save.minorPasses[row.minor.id] || 0;
  const property = rows.filter((row) => hasWord(row, "物權"));
  const land = rows.filter((row) => row.subject.title.includes("土地法"));
  const tax = rows.filter((row) => row.subject.title.includes("稅"));
  const landCheckins = land.reduce((sum, row) => sum + passesOf(row), 0);
  const studyDays = Object.keys(save.days).filter((key) => save.days[key].checkins > 0);
  const run = longestRun(studyDays);
  const slam = save.subjects.some((subject) => {
    const own = rows.filter((row) => row.subject === subject);
    return own.length > 0 && own.every((row) => passesOf(row) >= save.strategy);
  });
  return {
    property: { met: property.length > 0 && property.every((row) => passesOf(row) >= 1), progress: `${property.filter((row) => passesOf(row) >= 1).length}/${property.length}` },
    landlaw: { met: landCheckins >= 50, progress: `${Math.min(50, landCheckins)}/50` },
    tax: { met: tax.length > 0 && tax.every((row) => passesOf(row) >= 2), progress: `${tax.filter((row) => passesOf(row) >= 2).length}/${tax.length}` },
    grandslam: { met: slam, progress: slam ? "已完成" : "尚未完成" },
    streak7: { met: run >= 7, progress: `最長 ${run} 天` },
    streak30: { met: run >= 30, progress: `最長 ${run} 天` },
    currentStreak: currentRun(studyDays, today),
  };
}

function updateAchievements(save, today) {
  const status = achievementStatus(save, today);
  const fresh = [];
  for (const item of ACHIEVEMENTS) {
    if (status[item.id].met && !save.achievements[item.id]) {
      save.achievements[item.id] = today;
      fresh.push(item);
    }
  }
  return fresh;
}

export function titleConditions(save) {
  const rows = countableRows(save);
  const examDays = Object.keys(save.days).filter((key) => save.days[key].examCorrect > 0);
  return {
    propertyGod: save.counters.perfectProperty >= 3,
    ripper: save.counters.landLawPerfectStreak >= 3,
    caffeine: save.lateNight.checkin && save.lateNight.exam,
    sharpshooter: longestRun(examDays) >= 7,
    secondPass: rows.length > 0 && rows.every((row) => (save.minorPasses[row.minor.id] || 0) >= 2),
    national: rows.length > 0 && rows.every((row) => (save.minorPasses[row.minor.id] || 0) >= 3),
  };
}

function updateEligible(save) {
  for (const [id, met] of Object.entries(titleConditions(save))) if (met) save.eligible[id] = true;
}

export function rollDrop(save, rng = Math.random, today = dayKey()) {
  const pool = TITLES.filter((title) => save.eligible[title.id] && !save.titles[title.id]);
  if (!pool.length) return null;
  const guaranteed = save.dropMisses >= PITY_ROLLS - 1;
  if (guaranteed || rng() < DROP_RATE) {
    const pick = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
    save.titles[pick.id] = today;
    save.equippedTitle = pick.id;
    save.dropMisses = 0;
    return pick;
  }
  save.dropMisses += 1;
  return null;
}

/* ---------- actions ---------- */

function strike(save, pass, kind, crit) {
  const phase = phaseOfPass(save, pass);
  const before = phase ? phaseState(save, phase) : null;
  const damage = previewDamage(save, pass, kind, crit);
  return { phase, before, damage };
}

function settle(save, phase, wasCleared) {
  if (!phase) return { after: null, clear: "" };
  const after = phaseState(save, phase);
  let clear = "";
  if (after.cleared && !wasCleared) {
    const last = phasesOf(save).at(-1).id === phase.id && (save.strategy === 5 || save.dungeon);
    clear = last ? "final" : "stage";
    if (clear === "stage" && !save.certificate) save.certificate = true;
    else if (clear === "stage") clear = "stage-again";
  }
  return { after, clear };
}

export function doCheckin(save, minorId, now = new Date(), rng = Math.random) {
  const found = locate(save, minorId);
  if (!found?.minor) return { error: "找不到這個章節" };
  const block = checkinBlock(save, found.major, found.minor);
  if (block) return { error: block };
  const today = dayKey(now);
  const studied = 0;
  const pass = (save.minorPasses[minorId] || 0) + 1;
  const { phase, before, damage } = strike(save, pass, "checkin", false);

  save.minorPasses[minorId] = pass;
  save.dealtByPass[pass] = (save.dealtByPass[pass] || 0) + damage;
  save.drafts[minorId] = [];

  const exp = checkinExp(pass, found.minor.boss || found.major.boss);
  const levelBefore = levelInfo(save.xp).level;
  save.xp += exp;
  const day = touchDay(save, today);
  day.checkins += 1;
  day.exp += exp;
  day.conquered.push({ title: found.minor.title, pass, ms: studied });
  markLateNight(save, now, "checkin");

  const { after, clear } = settle(save, phase, before?.cleared);
  const achievements = updateAchievements(save, today);
  updateEligible(save);
  const drop = rollDrop(save, rng, today);
  return {
    kind: "checkin",
    subject: found.subject,
    major: found.major,
    minor: found.minor,
    pass,
    studied,
    damage,
    crit: false,
    exp,
    levelBefore,
    levelAfter: levelInfo(save.xp).level,
    phase,
    before,
    after,
    clear,
    achievements,
    drop,
  };
}

export function doExam(save, majorId, correct, total, now = new Date(), rng = Math.random) {
  const found = locate(save, majorId);
  if (!found?.major) return { error: "找不到這個科目" };
  const block = examBlock(save, found.major);
  if (block) return { error: block };
  const today = dayKey(now);
  const pass = (save.examPasses[majorId] || 0) + 1;
  const passed = examPassed(correct, total);
  const perfect = total > 0 && correct === total;
  let phase = null;
  let before = null;
  let damage = 0;
  if (passed) {
    ({ phase, before, damage } = strike(save, pass, "exam", perfect));
    save.examPasses[majorId] = pass;
    save.dealtByPass[pass] = (save.dealtByPass[pass] || 0) + damage;
  }

  const exp = examExp(correct, total, found.major.boss);
  const levelBefore = levelInfo(save.xp).level;
  save.xp += exp;
  const day = touchDay(save, today);
  day.exams += 1;
  day.examCorrect += correct;
  day.exp += exp;
  markLateNight(save, now, "exam");

  if (perfect && found.subject.title.includes("民法")) save.counters.perfectProperty += 1;
  if (found.subject.title.includes("土地法")) {
    save.counters.landLawPerfectStreak = perfect ? save.counters.landLawPerfectStreak + 1 : 0;
  }
  if (perfect && found.subject.title.includes("稅")) save.eligible.abacus = true;
  if (perfect && found.subject.title.includes("登記")) save.eligible.registrar = true;

  const { after } = settle(save, phase, before?.cleared);
  const achievements = updateAchievements(save, today);
  updateEligible(save);
  const drop = rollDrop(save, rng, today);
  return {
    kind: "exam",
    subject: found.subject,
    major: found.major,
    pass,
    correct,
    total,
    passed,
    perfect,
    damage,
    crit: passed && perfect && damage > 0,
    exp,
    levelBefore,
    levelAfter: levelInfo(save.xp).level,
    phase,
    before,
    after,
    clear: "",
    achievements,
    drop,
  };
}

/* ---------- study timer ---------- */

export function focusMsToday(save, now = Date.now()) {
  const today = dayKey(new Date(now));
  let ms = save.days[today]?.focusMs || 0;
  if (save.timer.running) ms += Math.min(MAX_TIMER_STRETCH_MS, Math.max(0, now - save.timer.startedAt));
  return ms;
}

export function totalFocusMs(save, now = Date.now()) {
  let ms = 0;
  for (const day of Object.values(save.days)) ms += day.focusMs || 0;
  if (save.timer.running) ms += Math.min(MAX_TIMER_STRETCH_MS, Math.max(0, now - save.timer.startedAt));
  return ms;
}

export function grantStudyTitles(save, now = Date.now()) {
  const total = totalFocusMs(save, now);
  const today = dayKey(new Date(now));
  const fresh = [];
  for (const title of STUDY_TITLES) {
    if (total < title.ms || save.titles[title.id]) continue;
    save.titles[title.id] = today;
    save.equippedTitle = title.id;
    fresh.push(title);
  }
  return fresh;
}

export function sessionMs(save, now = Date.now()) {
  let ms = save.timer.sessionMs;
  if (save.timer.running) ms += Math.min(MAX_TIMER_STRETCH_MS, Math.max(0, now - save.timer.startedAt));
  return ms;
}

export function studyMsOf(save, minorId) {
  return save.studyMs[minorId] || 0;
}

export function startStudy(save, now = Date.now()) {
  resumeTimer(save, now);
  return {};
}

export function resumeTimer(save, now = Date.now()) {
  if (save.timer.running) return;
  save.timer.running = true;
  save.timer.startedAt = now;
}

export function pauseTimer(save, now = Date.now()) {
  if (!save.timer.running) return [];
  const elapsed = Math.min(MAX_TIMER_STRETCH_MS, Math.max(0, now - save.timer.startedAt));
  touchDay(save, dayKey(new Date(now))).focusMs += elapsed;
  save.timer.sessionMs += elapsed;
  save.timer.running = false;
  save.timer.startedAt = 0;
  return grantStudyTitles(save, now);
}

export function stopStudy(save, now = Date.now()) {
  const titles = pauseTimer(save, now);
  const session = save.timer.sessionMs;
  save.timer.sessionMs = 0;
  save.timer.minorId = "";
  return { session, titles };
}

/* ---------- report ---------- */

export function dailyReport(save, now = new Date()) {
  const today = dayKey(now);
  const day = save.days[today] || { checkins: 0, exams: 0, examCorrect: 0, exp: 0, focusMs: 0, conquered: [] };
  const week = [];
  for (let i = 6; i >= 0; i -= 1) {
    const key = shiftDay(today, -i);
    week.push({ key, exp: save.days[key]?.exp || 0 });
  }
  return {
    today,
    focusMs: focusMsToday(save, now.getTime()),
    conquered: day.conquered,
    exp: day.exp,
    exams: day.exams,
    progress: progressInfo(save),
    week,
  };
}

