const FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';

export function formatDuration(ms) {
  const minutes = Math.floor(ms / 60000);
  if (ms > 0 && !minutes) return "不到 1 分鐘";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} 小時 ${m} 分` : `${m} 分鐘`;
}

export function weekChartSvg(week) {
  const max = Math.max(1, ...week.map((day) => day.exp));
  const bars = week
    .map((day, index) => {
      const h = Math.round((day.exp / max) * 110);
      const x = 14 + index * 46;
      return `<rect x="${x}" y="${130 - h}" width="30" height="${h}" rx="6" fill="url(#gold)"/>
        <text x="${x + 15}" y="${124 - h}" text-anchor="middle" font-size="11" fill="#f6efe2">${day.exp}</text>
        <text x="${x + 15}" y="148" text-anchor="middle" font-size="11" fill="#b9a48c">${day.key.slice(5).replace("-", "/")}</text>`;
    })
    .join("");
  return `<svg class="week-chart" viewBox="0 0 340 156" role="img" aria-label="最近 7 天經驗值">
    <defs><linearGradient id="gold" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset="1" stop-color="#b8892c"/></linearGradient></defs>
    <line x1="8" x2="332" y1="130" y2="130" stroke="rgba(224,193,122,.4)"/>
    ${bars}
  </svg>`;
}

export function drawReportCanvas(info) {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1200;
  const ctx = canvas.getContext("2d");
  const bg = ctx.createLinearGradient(0, 0, 0, 1200);
  bg.addColorStop(0, "#3a1d14");
  bg.addColorStop(1, "#140d0a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 900, 1200);
  ctx.strokeStyle = "#e0c17a";
  ctx.lineWidth = 6;
  ctx.strokeRect(30, 30, 840, 1140);

  ctx.fillStyle = "#e0c17a";
  ctx.font = `bold 64px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("今日戰報", 450, 140);
  ctx.font = `28px ${FONT}`;
  ctx.fillStyle = "#d9c7ae";
  ctx.fillText(info.today, 450, 190);

  ctx.fillStyle = "#f6efe2";
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`${info.heroName}・Lv.${info.level}`, 450, 270);
  ctx.font = `30px ${FONT}`;
  ctx.fillStyle = "#e0c17a";
  ctx.fillText(info.title, 450, 316);

  ctx.textAlign = "left";
  const lines = [
    `⏱ 專注時間：${formatDuration(info.focusMs)}`,
    `⚔ 今日攻下：${info.conquered.length} 個章節`,
    `★ 今日經驗：${info.exp} EXP`,
    `↗ 整體進度：${info.progress.pct.toFixed(1)}%`,
    `紙本轉換率：${formatDuration(info.focusMs)} ➔ ${info.exp} EXP 戰力`,
  ];
  ctx.font = `34px ${FONT}`;
  ctx.fillStyle = "#f6efe2";
  lines.forEach((line, index) => ctx.fillText(line, 90, 420 + index * 66));

  ctx.fillStyle = "#d9c7ae";
  ctx.font = `26px ${FONT}`;
  ctx.fillText("最近 7 天考場戰力值", 90, 800);
  const max = Math.max(1, ...info.week.map((day) => day.exp));
  info.week.forEach((day, index) => {
    const h = Math.round((day.exp / max) * 220);
    const x = 100 + index * 104;
    const grad = ctx.createLinearGradient(0, 1060 - h, 0, 1060);
    grad.addColorStop(0, "#ffe7a3");
    grad.addColorStop(1, "#b8892c");
    ctx.fillStyle = grad;
    ctx.fillRect(x, 1060 - h, 64, h);
    ctx.fillStyle = "#b9a48c";
    ctx.font = `22px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(day.key.slice(5).replace("-", "/"), x + 32, 1094);
    ctx.fillStyle = "#f6efe2";
    ctx.fillText(String(day.exp), x + 32, 1050 - h);
    ctx.textAlign = "left";
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#c4452d";
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText("地政士討伐錄", 450, 1150);
  return canvas;
}
