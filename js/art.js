const ART = "./assets/manga/";

export const ART_FILES = {
  cutin: `${ART}cutin-hero.webp`,
  hero: `${ART}ref-hero.webp`,
  victory: `${ART}hero-victory.webp`,
  move: {
    property: `${ART}move-property.webp`,
    fire: `${ART}move-fire.webp`,
    thunder: `${ART}move-thunder.webp`,
    aurora: `${ART}move-aurora.webp`,
    generic: `${ART}move-generic.webp`,
  },
  boss: {
    full: `${ART}boss-full.webp`,
    tired: `${ART}boss-tired.webp`,
    kneel: `${ART}boss-kneel.webp`,
    ko: `${ART}boss-ko.webp`,
    form2: `${ART}boss-form2.webp`,
  },
};

export function preloadArt() {
  const all = [ART_FILES.cutin, ART_FILES.hero, ART_FILES.victory, ...Object.values(ART_FILES.move), ...Object.values(ART_FILES.boss)];
  for (const src of all) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
  }
}

export function bossImage(mood = "full", form = 1) {
  if (mood === "ko") return ART_FILES.boss.ko;
  if (mood === "kneel") return ART_FILES.boss.kneel;
  if (form === 2) return ART_FILES.boss.form2;
  if (mood === "tired") return ART_FILES.boss.tired;
  return ART_FILES.boss.full;
}

export function moveImage(theme) {
  return ART_FILES.move[theme] || ART_FILES.move.generic;
}

export function bossArt(mood = "full", form = 1, extraClass = "") {
  if (mood === "empty") mood = "full";
  return `<div class="boss-art mood-${mood} form-${form} ${extraClass}"><img src="${bossImage(mood, form)}" alt="" decoding="async"></div>`;
}

export function heroArt(pose = "ready", extraClass = "") {
  const src = pose === "victory" ? ART_FILES.victory : ART_FILES.hero;
  return `<div class="hero-art pose-${pose} ${extraClass}"><img src="${src}" alt="" decoding="async"></div>`;
}
