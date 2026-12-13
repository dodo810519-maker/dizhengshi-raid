import { tierOf } from "./game.js";

const WARM = [
  "今天的你超棒！又啃下了一個硬骨頭章節，離穿上地政士袍又近了一步！",
  "辛苦了！讀書雖然孤單，但你現在累積的每一點經驗值，放榜那天都會翻倍還給你。",
  "今天進度+1！記得喝杯水、拉個筋，休息也是備考的一部分喔。",
];

function roleplay(title, majorTitle) {
  const text = `${title}${majorTitle}`;
  const lines = [];
  if (text.includes("34")) {
    lines.push("太猛了！《土地法》34 條之 1 被你搞懂了，以後客戶找你處理共有土地問題，你就是全場大腦！");
  } else {
    lines.push(`太猛了！「${title}」被你搞懂了，以後客戶問到這一塊，你就是全場大腦！`);
  }
  lines.push("恭喜！你剛才解決的章節，每年考試都有幾千人卡關，但你順利通過了！");
  if (text.includes("繼承")) {
    lines.push("這段民法繼承編唸完，未來的地政士事務所大老闆，請收下我的敬意！");
  } else {
    lines.push(`這段「${title}」唸完，未來的地政士事務所大老闆，請收下我的敬意！`);
  }
  return lines;
}

function review(pass) {
  return [`叮咚！經驗值入帳。這個章節你已經刷了第 ${pass} 遍，大腦的神經鏈結正在快速建立中！`];
}

export function pickCard({ title, majorTitle = "", pass }, last, rng = Math.random) {
  const routes = [
    { name: "暖心", lines: WARM },
    { name: "角色扮演", lines: roleplay(title, majorTitle) },
    { name: "微複習", lines: review(pass) },
  ];
  const order = [...routes].sort(() => rng() - 0.5);
  for (const route of order) {
    const options = route.lines.filter((line) => line !== last);
    if (options.length) return { route: route.name, text: options[Math.floor(rng() * options.length)] };
  }
  return { route: "暖心", text: WARM[0] };
}

export function scoreCard(correct, total, rng = Math.random) {
  const score = total ? Math.round((correct / total) * 100) : 0;
  const wrong = total - correct;
  if (total > 0 && correct === total) {
    const lines = [
      `你剛剛搞懂的這 ${total} 個觀念，每年考試至少淘汰掉 30% 沒唸懂的人。你現在已經踩在他們頭上了！`,
      "紙本書沒白唸！這個章節你已經徹底消化，距離拿到地政士證照又跨出了一大步！",
    ];
    return { icon: "🌟", score, head: `太神了！${total} 題全對！`, body: lines[Math.floor(rng() * lines.length)] };
  }
  if (correct * 5 >= total * 3) {
    return {
      icon: "👍",
      score,
      head: `觀念很扎實！拿到 ${score} 分！`,
      body: `實體書讀得很不錯喔！錯的 ${wrong} 題只是小坑，剛好被 App 幫你抓出來了，考前撞坑總比考場撞坑好！`,
    };
  }
  return {
    icon: "☕",
    score,
    head: "辛苦了，這章節本來就是魔王關！",
    body: "沒關係，紙本書唸一遍本來就只是『建立印象』，經驗值一樣入帳！休息一下，下一次我們再來把它征服！",
  };
}

export function pickMove(subject, node, pass) {
  const chapter = node?.title || "";
  const subjectTitle = subject?.title || "";
  const text = `${subjectTitle} ${chapter}`;
  const tier = tierOf(pass);
  const pack = (theme, name) => ({ theme, name, tier });
  if (/物權|共有|抵押|地上權|相鄰|所有權通則/.test(chapter)) return pack("property", "⚔️ 物權切割斬！");
  if (/信託/.test(text) && !/登記/.test(chapter)) return pack("seal", "📜 信託封印！");
  if (/登記|複丈|測量|書狀|更名|更正|塗銷|重測/.test(text)) return pack("thunder", "⚡ 產權過戶雷霆擊！");
  if (/地政士|執業|公會|獎懲/.test(text)) return pack("stamp", "✒️ 執業印鑑擊！");
  if (/稅|契|田賦|遺產稅|贈與|稽徵|受益費|房屋稅|地價稅|增值/.test(text)) return pack("aurora", "💎 房地合一極光破！");
  if (/土地法|徵收|重劃|收買|地權|地籍|空地|地用|優先購買/.test(text)) return pack("fire", "🔥 34 條之 1 烈焰爆破！");
  if (/繼承|遺囑|特留|結婚|離婚|收養|監護|婚生/.test(chapter)) return pack("bond", "🌸 身分連理光！");
  const byTier = {
    t1: ["fist", "👊 條文直拳！"],
    t2: ["chain", "✨ 重點連環斬！"],
    t3: ["ultimate", "🌟 地政奧義·三刷無雙！"],
  };
  const [theme, name] = byTier[tier.key] || byTier.t1;
  return pack(theme, name);
}

export const BOSS_MOODS = {
  empty: { label: "等待挑戰者", line: "先把章節寫進來，我才知道你要打哪裡。" },
  full: { label: "【滿血魔王】", line: "想拿證照？先過我這關！" },
  tired: { label: "【半血喘氣】", line: "可惡...這傢伙的法條啃得很紮實！" },
  kneel: { label: "【殘血跪地】", line: "不可能...考前三刷竟然被你解鎖了！" },
  ko: { label: "【魔王擊潰】", line: "K.O.！恭喜通關！準地政士誕生！" },
};
