// All plant drawings share a 24 × 30 coordinate system. The soil line is y=28.
const plantGroups = ["나무", "작은 꽃", "풀과 열매"];
const plantCatalog = [
  ["소나무", "pine", "427653"],
  ["전나무", "spire", "557953"],
  ["가문비나무", "tier", "517c6d"],
  ["측백나무", "spire", "799464"],
  ["향나무", "pine", "587f76"],
  ["은행나무", "fan", "d8b34d"],
  ["단풍나무", "maple", "c17b49"],
  ["자작나무", "oval", "a1b469"],
  ["버드나무", "willow", "85a967"],
  ["느티나무", "round", "739258"],
  ["사과나무", "fruit", "ba6346"],
  ["귤나무", "fruit", "df993d"],
  ["벚나무", "round", "dba8a2"],
  ["배나무", "fruit", "c7a95d"],
  ["덤불", "bush", "548850"],
  ["참나무", "oak", "69884e"],
  ["목련", "cupTree", "e9dac2"],
  ["올리브나무", "oval", "94a783"],
  ["별꽃", "star", "fff0cb"],
  ["민들레", "pom", "e2b745"],
  ["제비꽃", "violet", "a28ab2"],
  ["데이지", "daisy", "fff1cf"],
  ["꽃마리", "spray", "92b8bc"],
  ["괭이밥", "star", "eac657"],
  ["토끼풀꽃", "pom", "eee4cc"],
  ["양귀비", "cup", "cd7960"],
  ["튤립", "tulip", "d99289"],
  ["은방울꽃", "bell", "f4eed6"],
  ["물망초", "spray", "8baac2"],
  ["라벤더", "spike", "ab99b9"],
  ["코스모스", "daisy", "dba1ab"],
  ["금잔화", "pom", "dfa149"],
  ["초롱꽃", "bell", "aa95b7"],
  ["무스카리", "spike", "8896b8"],
  ["도라지꽃", "star", "a399c0"],
  ["수선화", "daisy", "e8c86c"],
  ["네잎클로버", "clover", "699560"],
  ["고사리", "fern", "7b9a60"],
  ["억새", "reed", "c5b189"],
  ["부들", "rush", "997752"],
  ["강아지풀", "rush", "a8b56d"],
  ["대나무", "bamboo", "82a068"],
  ["돌나물", "succulent", "96ad78"],
  ["알로에", "aloe", "789d87"],
  ["선인장", "cactus", "80a387"],
  ["딸기", "berry", "c76b57"],
  ["블루베리", "berry", "7986a8"],
  ["산딸기", "berry", "b56874"],
  ["로즈메리", "fern", "7d9b91"],
  ["잔디", "grass", "99b475"],
];
function plantArt(index) {
  const [, shape, tint] = plantCatalog[index],
    color = "#" + tint;
  const path = (d, fill) => '<path d="' + d + '" fill="' + fill + '"/>',
    line = (d, c = "#62784b") =>
      '<path d="' +
      d +
      '" fill="none" stroke="' +
      c +
      '" stroke-width="1.5" stroke-linecap="round"/>',
    dot = (x, y, r, c) =>
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
  const trunk = line("M12 28V12", "#896e4d"),
    crown =
      "M3 16Q1 11 6 9Q5 5 10 6Q14 0 18 6Q23 6 21 11Q26 18 17 19Q10 22 3 16Z",
    leaves = path(
      "M12 26Q5 26 4 21Q10 21 12 26M12 24Q15 18 20 19Q18 24 12 24",
      "#7c9b59",
    );
  if (shape === "bush")
    return (
      path("M1 26Q0 20 4 20Q4 16 8 17Q9 12 13 13Q17 13 17 18Q21 16 22 21Q25 21 24 26Q14 29 1 26Z", color) +
      path("M1 26Q1 22 5 23Q7 19 10 22Q13 20 15 23Q18 22 19 27Q9 29 1 26Z", "#316c4d")
    );
  if (index < 18) {
    const crowns = {
      pine: "M2 20L7 12H5L12 3L19 12H17L22 20Q13 23 2 20Z",
      spire: "M6 21Q5 14 12 1Q20 16 18 21Z",
      tier: "M2 22L8 15H4L9 10H7L12 2L18 10H15L21 16H17L23 22Z",
      fan: "M12 22Q7 16 2 12Q2 8 5 8Q5 4 9 5Q12 1 14 5Q19 3 20 8Q24 8 22 12Z",
      maple:
        "M12 22L2 15L6 14L3 9L8 11L8 5L11 8L13 1L15 9L19 5L18 12L23 10L20 16Z",
      oval: "M12 2C20 2 25 20 13 22C2 23 3 6 12 2Z",
      willow:
        "M2 22Q2 4 12 4Q23 3 23 23L19 18L18 24L15 17L13 21L10 17L7 23L6 17Z",
      oak: crown,
      round: crown,
      fruit: crown,
      cupTree: "M5 16L2 7L7 10L8 5L11 13L12 3L16 9L21 5L20 13L15 19Z",
    };
    return (
      trunk +
      path(crowns[shape], shape === "fruit" ? "#85a161" : color) +
      line("M12 22V13M12 18L8 15", "#62764d") +
      (shape === "fruit"
        ? dot(6, 13, 2, color) + dot(16, 9, 2, color) + dot(18, 16, 2, color)
        : "")
    );
  }
  const stem = line("M12 28Q11 19 12 12") + leaves;
  if (index < 36) {
    if (shape === "bell" || shape === "spray" || shape === "spike") {
      const stalk = line("M12 24Q10 13 14 5");
      return (
        leaves +
        stalk +
        [
          [14, 7],
          [10, 11],
          [15, 14],
        ]
          .map(([x, y]) =>
            shape === "bell"
              ? '<g transform="translate(' +
                x +
                " " +
                y +
                ')">' +
                path("M-3 3Q-3-4 0-4Q3-4 3 3Z", color) +
                "</g>"
              : dot(x, y, shape === "spike" ? 3 : 2.4, color),
          )
          .join("")
      );
    }
    if (["tulip", "cup"].includes(shape))
      return (
        stem +
        path(
          shape === "tulip"
            ? "M5 8L10 11L12 5L15 11L19 7Q20 20 12 20Q5 18 5 8Z"
            : "M4 11Q8 7 12 11Q16 6 20 10Q18 20 12 19Q7 19 4 11Z",
          color,
        )
      );
    const petals =
      shape === "star" ? 5 : shape === "daisy" ? 8 : shape === "violet" ? 4 : 7;
    return (
      stem +
      Array.from(
        { length: petals },
        (_, i) =>
          '<ellipse cx="12" cy="9" rx="' +
          (shape === "pom" ? 3.2 : 2.5) +
          '" ry="4" transform="rotate(' +
          (i * 360) / petals +
          ' 12 13)" fill="' +
          color +
          '"/>',
      ).join("") +
      dot(12, 13, 2.3, "#d8a24d")
    );
  }
  if (shape === "berry")
    return (
      leaves +
      line("M12 26V11M12 16L6 13M12 15L18 11") +
      path("M8 11Q5 5 2 7Q3 12 8 11M14 9Q17 3 21 6Q19 11 14 9", "#829856") +
      dot(7, 16, 3.5, color) +
      dot(15, 18, 3.5, color) +
      dot(18, 13, 3, color)
    );
  if (shape === "clover")
    return (
      line("M10 28L13 15") +
      [
        [9, 11],
        [15, 10],
        [9, 17],
        [16, 16],
      ]
        .map(([x, y]) => dot(x, y, 4, color))
        .join("")
    );
  if (shape === "rush" || shape === "reed")
    return (
      line("M10 28L16 7M10 28L7 14") +
      leaves +
      path(
        shape === "rush"
          ? "M13 14Q13 6 17 4Q21 6 16 15Z"
          : "M12 16Q12 5 21 2L19 7L22 6Q18 14 12 16Z",
        color,
      )
    );
  if (shape === "fern" || shape === "bamboo")
    return (
      line("M10 28L15 4", color) +
      [7, 13, 19]
        .map((y) =>
          path("M13 " + y + "q3 -5 8 -4q-2 5 -8 6q-5 -1 -7 -6q5 0 7 4", color),
        )
        .join("")
    );
  if (shape === "cactus")
    return path(
      "M10 28V19Q3 20 3 11Q4 8 6 11Q6 16 10 15V7Q12 1 15 7V18Q19 18 19 13Q22 9 22 14Q22 22 15 22V28Z",
      color,
    );
  return path(
    shape === "succulent"
      ? "M12 28Q1 24 2 17Q8 17 10 22Q5 13 9 11L13 20Q16 9 19 12L16 22Q20 17 23 19Q21 26 12 28Z"
      : "M12 28Q5 23 2 12L10 22L8 5L13 22L17 7L16 23L23 16L17 28Z",
    color,
  );
}
// 책숲: 읽은 책 10권마다, 다 푼 문제집 1권마다 숲에 한 그루씩 저절로 심는다.
function forestTally() {
  const read = new Set(D.reads.filter((r) => book(r.id) && !book(r.id).removed).map((r) => r.id)).size,
    work = finished().length;
  return { read, work, trees: Math.floor(read / 10) + work, next: 10 - (read % 10) };
}
// n번째로 심는 식물 종류: 50종을 골고루 돌아가며(37은 50과 서로소) 섞는다.
const forestKind = (n) => (n * 37 + 9) % plantCatalog.length;
// 심을 자리: 언덕 위 고른 점(Halton 수열)을 앞에서부터 쓴다. 캐릭터·모래길·하늘은 피한다.
const forestSlots = (() => {
  const halton = (i, b) => {
      let f = 1, r = 0;
      for (; i > 0; i = Math.floor(i / b)) (f /= b), (r += f * (i % b));
      return r;
    },
    ridge = [[0, 137], [60, 124], [100, 117], [164, 121], [200, 111], [226, 104], [285, 99], [340, 95], [400, 90]],
    top = (x) => {
      for (let k = 1; k < ridge.length; k++)
        if (x <= ridge[k][0]) {
          const [x0, y0] = ridge[k - 1], [x1, y1] = ridge[k];
          return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
        }
      return 90;
    },
    out = [];
  for (let i = 1; out.length < 900 && i < 20000; i++) {
    const x = 6 + halton(i, 2) * 388,
      y = 92 + halton(i, 3) * 82;
    if (y < top(x) + 5) continue;
    if (x > 236 && x < 362 && y < 153) continue; // 캐릭터와 책
    const l = 238 - (y - 127) * 2.68, r = 252 - (y - 128) * 1.65;
    if (y > 124 && x > l - 4 && x < r + 4) continue; // 모래길
    out.push([x, y]);
  }
  return out;
})();
function forestPlants(n) {
  return [...Array(Math.min(n, forestSlots.length)).keys()]
    .map((i) => [forestSlots[i], forestKind(i)])
    .sort((a, b) => a[0][1] - b[0][1])
    .map(([[x, y], k]) => {
      const s = (0.26 + ((y - 90) / 87) * 0.34) * (k < 18 ? 1.15 : k < 36 ? 0.8 : 0.9);
      return `<g transform="translate(${(x - 12 * s).toFixed(1)} ${(y - 28 * s).toFixed(1)}) scale(${s.toFixed(3)})">${plantArt(k)}</g>`;
    })
    .join("");
}
// sky: 글씨를 얹을 하늘을 위로 더 늘린다(뷰박스 단위).
function forestScene(n, sky = 0) {
  const th = kidTheme();
  if (th) return themeScene(th, n, sky);
  return forest
    .replace('viewBox="0 0 400 177"', `viewBox="0 ${-sky} 400 ${177 + sky}"`)
    .replace('width="100%" height="100%"', "")
    .replace('<path d="M0 0h400v177H0z" fill="url(#sky)"/>', `<path d="M0 ${-sky}h400v${177 + sky}H0z" fill="url(#sky)"/>`)
    .replace('d="M0 0H400V177H0Z"', `d="M0 ${-sky}H400V177H0Z"`)
    .replace('<path filter="url(#grain)"', forestPlants(n) + '<path filter="url(#grain)"');
}
const treeSvg = (k = 0) => (kidTheme() ? themeIcon(kidTheme(), k) : `<svg aria-hidden="true" viewBox="0 0 24 30">${plantArt(k)}</svg>`),
  // 다 읽은·다 푼 책 표지에 찍는 나무 도장
  treeStamp = () => `<em class="treestamp" title="다 읽었어요">${treeSvg(9)}</em>`,
  forestBadge = (t = forestTally()) =>
    bt("garden", `${treeSvg(0)}<span>지금까지 <b>${t.trees}${themeWord().unit}</b> ${themeWord().verb}</span>`, "forestbadge", `aria-label="${themeWord().title} 보기"`);
// 메인 카드 머리: 숲 그림 위에 날짜·제목·그루 수를 얹는다.
function forestHead(meta, title) {
  const t = forestTally();
  const th = kidTheme();
  return `<div class="fscene" ${th ? `style="background:${th.top}"` : ""}>${forestScene(t.trees, th ? 247 - themeH(th) : 70)}<div class="ftext"><div class="fmeta">${meta}</div><div class="fhead"><h2>${title}</h2>${forestBadge(t)}</div></div></div>`;
}
// 이전 책숲 홈(앱)에서 쓰는 입구
function gardenEntry() {
  return bt("garden", IC("Sprout", 18) + "<b>책숲</b><span>" + forestTally().trees + "그루 키우는 중</span>" + IC("ChevronRight", 16), "garden-entry");
}
function openGarden() {
  const t = forestTally(),
    w = themeWord(),
    th = kidTheme(),
    names = th ? th.names : plantCatalog.map(([name]) => name),
    seen = new Set([...Array(Math.min(t.trees, th ? themeSlots(th).length : forestSlots.length)).keys()].map(forestKind));
  sheet(
    w.title,
    `<div class="garden-land ${th ? "themeland" : ""}">${forestScene(t.trees)}</div>` +
      `<p class="space"><b>지금까지 ${t.trees}${w.unit} ${w.verb}</b></p>` +
      `<div class="ftally"><div>${treeSvg(9)}<span>읽은 책 <b>${t.read}권</b></span><b>${Math.floor(t.read / 10)}${w.unit}</b></div><div>${treeSvg(6)}<span>다 푼 문제집 <b>${t.work}권</b></span><b>${t.work}${w.unit}</b></div></div>` +
      `<p class="meta">책 10권을 읽을 때마다, 문제집 1권을 다 풀 때마다 ${w.noun}${th ? "가" : "이"} 하나씩 ${w.place} 늘어나요. 다음까지 책 ${t.next}권 남았어요.</p>` +
      `<p class="field space">${w.title}에 모인 ${w.noun} ${seen.size}/${names.length}종</p><div class="garden-grid ${th ? "themegrid" : ""}">` +
      names.map((name, i) => `<div class="garden-tile ${seen.has(i) ? "" : "unseen"}">${treeSvg(i)}<b>${seen.has(i) ? E(name) : "?"}</b></div>`).join("") +
      "</div>",
  );
}
Object.assign(A, { garden: openGarden });

// ── 모으기 테마: 숲(기본) 대신 물고기·공룡·곤충·공주님·로봇·자동차를 모은다. 아이마다 고른다.
// 그림은 themes/<id>/bg.webp(배경)과 items.webp(10×5 칸, 칸마다 아래 가운데 정렬)를 쓴다.
const THEME_AREA = {
  // top: 친구가 설 수 있는 땅(바다는 물)의 윗선 [x, y], bottom: 아랫선, avoid: 비울 곳 [x0, y0, x1, y1]. 모두 배경 비율(0~1).
  fish: { top: [[0, 0.24], [1, 0.24]], bottom: 0.93, avoid: [[0.72, 0.33, 1, 1]] },
  dino: { top: [[0, 0.62], [0.26, 0.54], [0.53, 0.5], [0.72, 0.56], [1, 0.6]], bottom: 0.96, avoid: [[0.74, 0.2, 1, 1]] },
  bug: { top: [[0, 0.62], [0.3, 0.54], [0.6, 0.5], [1, 0.55]], bottom: 0.96, avoid: [[0.68, 0.25, 1, 1], [0, 0.3, 0.07, 0.8]] },
  royal: { top: [[0, 0.52], [0.3, 0.48], [0.55, 0.46], [0.75, 0.47], [1, 0.47]], bottom: 0.96, avoid: [[0.71, 0.35, 1, 1]] },
  robot: { top: [[0, 0.6], [0.25, 0.52], [0.5, 0.52], [0.65, 0.56], [1, 0.56]], bottom: 0.96, avoid: [[0.75, 0.22, 1, 1], [0.6, 0.3, 0.78, 0.56]] },
  car: { top: [[0, 0.5], [0.3, 0.49], [0.44, 0.63], [0.76, 0.63], [1, 0.62]], bottom: 0.96, avoid: [[0.72, 0.28, 1, 1]] },
};
const THEME_LIST = (THEMES.themes || []).filter((t) => THEME_AREA[t.id]),
  themeById = (id) => THEME_LIST.find((t) => t.id === id) || null,
  // 공개판은 가족 설정의 아이별 테마, 우리 집 앱은 책숲 설정(S().theme)
  kidTheme = () => themeById(typeof famKid === "function" ? famKid()?.theme : typeof S === "function" ? S().theme : ""),
  themeUrl = (th, f) => `themes/${th.id}/${f}.webp`,
  themeH = (th) => +(400 * th.ratio).toFixed(1);
function themeWord(th = kidTheme()) {
  return th
    ? { title: th.title, noun: th.noun, unit: th.unit, verb: "모으는 중", place: th.title + "에" }
    : { title: "책숲", noun: "나무와 꽃", unit: "그루", verb: "키우는 중", place: "숲에" };
}
// 칸 안에서 그림이 차지하는 자리(아래 가운데 정렬)
function themeBox(th, k) {
  const C = THEMES.cell,
    [w, h] = th.sizes[k];
  return [(k % THEMES.cols) * C + (C - w) / 2, Math.floor(k / THEMES.cols) * C + C - 3 - h, w, h];
}
const themeSheet = (th) => `<image href="${themeUrl(th, "items")}" width="${THEMES.cell * THEMES.cols}" height="${THEMES.cell * 5}"/>`;
const themeIcon = (th, k) => `<svg aria-hidden="true" viewBox="${themeBox(th, k).join(" ")}" preserveAspectRatio="xMidYMax meet">${themeSheet(th)}</svg>`;
// 같은 순서로 늘 같은 자리에 오도록, 테마마다 정해진 씨앗으로 뽑는 난수
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const themeSlotCache = {};
// 놓을 자리: 땅 위 고른 점들을 왼쪽·오른쪽 가리지 않고 섞어서 쓴다. 방향(왼쪽·오른쪽 보기)도 섞는다.
function themeSlots(th) {
  if (themeSlotCache[th.id]) return themeSlotCache[th.id];
  const a = THEME_AREA[th.id],
    top = (x) => {
      for (let k = 1; k < a.top.length; k++)
        if (x <= a.top[k][0]) {
          const [x0, y0] = a.top[k - 1], [x1, y1] = a.top[k];
          return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
        }
      return a.top[a.top.length - 1][1];
    },
    rnd = seeded([...th.id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7)),
    pts = [];
  for (let tries = 0; pts.length < 400 && tries < 40000; tries++) {
    const x = 0.02 + rnd() * 0.96,
      y = rnd();
    if (y < top(x) + 0.04 || y > a.bottom) continue;
    if (a.avoid.some(([x0, y0, x1, y1]) => x > x0 - 0.03 && x < x1 && y > y0 && y < y1 + 0.05)) continue;
    // 먼저 놓인 친구와 너무 붙지 않게(처음 60개만 넉넉히 띄운다)
    const gap = pts.length < 60 ? 0.05 : pts.length < 150 ? 0.03 : 0;
    if (gap && pts.some(([px, py]) => Math.hypot((px - x) * 3.25, py - y) < gap * 3.25 * 0.6)) continue;
    pts.push([x, y, rnd() < 0.5]);
  }
  return (themeSlotCache[th.id] = pts);
}
function themeScene(th, n, sky = 0) {
  const H = themeH(th),
    a = THEME_AREA[th.id],
    slots = themeSlots(th),
    span = a.bottom - a.top.reduce((m, p) => Math.min(m, p[1]), 1),
    items = [...Array(Math.min(n, slots.length)).keys()]
      .map((i) => [slots[i], forestKind(i)])
      .sort((p, q) => p[0][1] - q[0][1])
      .map(([[x, y, flip], k]) => {
        // 지금 숲의 나무·꽃과 같은 작은 크기: 멀수록(위쪽) 작게
        const depth = Math.max(0, Math.min(1, (y - (a.bottom - span)) / span)),
          s = (0.26 + depth * 0.34) * 30,
          [bx, by, bw, bh] = themeBox(th, k),
          m = Math.max(bw, bh),
          w = (bw / m) * s,
          h = (bh / m) * s,
          X = x * 400 - w / 2,
          Y = y * H - h,
          img = `<svg x="${X.toFixed(1)}" y="${Y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="${bx} ${by} ${bw} ${bh}">${themeSheet(th)}</svg>`;
        return flip ? `<g transform="translate(${(2 * x * 400).toFixed(1)} 0) scale(-1 1)">${img}</g>` : img;
      })
      .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-sky} 400 ${H + sky}" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="tfade-${th.id}" x2="0" y2="1"><stop stop-color="${th.top}"/><stop offset="1" stop-color="${th.top}" stop-opacity="0"/></linearGradient></defs>` +
    `<rect y="${-sky - 1}" width="400" height="${sky + 2}" fill="${th.top}"/><image href="${themeUrl(th, "bg")}" width="400" height="${H}" preserveAspectRatio="none"/>` +
    (sky ? `<rect y="-1" width="400" height="16" fill="url(#tfade-${th.id})"/>` : "") +
    items +
    "</svg>"
  );
}

// ── 아이별 색: 중심색(단추·글씨 강조)과 배경색. 기본은 테마에 맞추고, 가족 설정에서 따로 고를 수 있다.
const THEME_COLORS = {
  "": ["#155b43", "#fffef9"],
  fish: ["#1f6f8b", "#f1f8fb"],
  dino: ["#8a6a12", "#fffaea"],
  bug: ["#4f7a28", "#f6faee"],
  royal: ["#b0446f", "#fff5f6"],
  robot: ["#46619e", "#f4f6fc"],
  car: ["#c2602d", "#fff7ef"],
};
const ACCENTS = [["숲 초록", "#155b43"], ["잎 연두", "#4f7a28"], ["바다 청록", "#1f6f8b"], ["하늘 파랑", "#3a6fb0"], ["남색", "#46619e"], ["보라", "#7a4fa8"], ["장미", "#b0446f"], ["빨강", "#c2412d"], ["주황", "#c2602d"], ["겨자", "#8a6a12"], ["갈색", "#7a5236"]],
  BGS = [["흰 종이", "#fffef9"], ["연두", "#f6faee"], ["하늘", "#f1f8fb"], ["회청", "#f4f6fc"], ["라벤더", "#f7f4fc"], ["분홍", "#fff5f6"], ["살구", "#fff7ef"], ["크림", "#fffaea"]];
const kidColors = (k) => {
  const d = THEME_COLORS[themeById(k?.theme) ? k.theme : ""];
  return { accent: k?.accent || d[0], bg: k?.bg || d[1] };
};
// 아이 화면에 들어가면 그 아이 색으로, 가족 홈에서는 기본 색으로 칠한다.
function applyKidColors() {
  if (typeof famKid !== "function" || !root) return;
  const k = page === 30 ? null : famKid(),
    c = k ? kidColors(k) : null;
  for (const [v, x] of [
    ["--green", c?.accent],
    ["--moss", c && `color-mix(in srgb, ${c.accent} 82%, #fff)`],
    ["--mint", c && `color-mix(in srgb, ${c.accent} 12%, #fff)`],
    ["--paper", c?.bg],
  ])
    x ? root.style.setProperty(v, x) : root.style.removeProperty(v);
}
