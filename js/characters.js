// =========================================================
// Machimake Studio v3 — 찹쌀떡 캐릭터 (치이카와 스타일 오마주)
// 둥글둥글·말랑말랑한 6인. 표정·귀·소품으로 누군지 알아본다.
// =========================================================

const SPEC = {
  pickle: {
    body: "#fffdfd", ink: "#d6c6f2", ear: "round", inner: "#ffcfe2",
    blush: "#ffb4cf", accent: "#b79cff", prop: "clipboard", cap: null
  },
  muse: {
    body: "#fdfeff", cap: "#bcdcff", ink: "#c6adcf", ear: "cat", inner: "#ffcfe2",
    blush: "#ffb4cf", accent: "#7fb2e8", prop: "notebook"
  },
  chatgpt: {
    body: "#fff4d0", ink: "#e0bd7c", ear: "long", inner: "#ffc6d7",
    blush: "#ffb8cc", accent: "#e9b949", prop: "pen"
  },
  perplexity: {
    body: "#f2e9ff", ink: "#bca5e8", ear: "fluff", inner: "#e5d4ff",
    blush: "#ffc2da", accent: "#20b8cd", prop: "magnifier"
  },
  canva: {
    body: "#fbe3c9", ink: "#dfb896", ear: "round", inner: "#ffd2b6",
    blush: "#ffb09a", accent: "#ffc07a", prop: "brush", hat: "beret"
  },
  claude: {
    body: "#e6cdb2", ink: "#b08f6f", ear: "raccoon", inner: "#fdf2e6",
    blush: "#f3b0a4", accent: "#7fd6c2", prop: "memo", cape: true
  }
};

const FALLBACK = {
  body: "#fff7fb", ink: "#d9c8ee", ear: "round", inner: "#ffd6e6",
  blush: "#ffb9d2", accent: "#b79cff", prop: "notebook"
};

function hexToRgb(hex) {
  const h = String(hex || "#b79cff").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** color 를 white 쪽으로 amount(0~1) 만큼 섞는다 */
function mix(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  const f = (v) => Math.round(v + (255 - v) * amount);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function moodOf(agent) {
  const st = agent && agent.status;
  if (st === "working") return "work";
  if (st === "done") return "happy";
  return "rest";
}

/* ------------------------------ 귀 ------------------------------ */
function earsMarkup(kind, s) {
  const { body, ink, inner } = s;
  const line = `fill="${body}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"`;
  if (kind === "cat") {
    return `
      <path d="M44 35 Q38 11 58 22 Z" ${line}/>
      <path d="M88 35 Q94 11 74 22 Z" ${line}/>
      <path d="M47.5 30 Q44.5 18.5 55 24 Z" fill="${inner}"/>
      <path d="M84.5 30 Q87.5 18.5 77 24 Z" fill="${inner}"/>`;
  }
  if (kind === "long") {
    return `
      <ellipse cx="53" cy="15" rx="7.4" ry="16" ${line}/>
      <ellipse cx="79" cy="15" rx="7.4" ry="16" ${line}/>
      <ellipse cx="53.4" cy="15.5" rx="3.9" ry="10.5" fill="${inner}"/>
      <ellipse cx="78.6" cy="15.5" rx="3.9" ry="10.5" fill="${inner}"/>`;
  }
  if (kind === "fluff") {
    return `
      <g fill="${body}" stroke="${ink}" stroke-width="2">
        <circle cx="43" cy="24" r="10.5"/>
        <circle cx="33" cy="31" r="6"/>
        <circle cx="52" cy="32" r="6.2"/>
        <circle cx="89" cy="24" r="10.5"/>
        <circle cx="99" cy="31" r="6"/>
        <circle cx="80" cy="32" r="6.2"/>
      </g>
      <circle cx="43" cy="25" r="4.6" fill="${inner}"/>
      <circle cx="89" cy="25" r="4.6" fill="${inner}"/>`;
  }
  if (kind === "raccoon") {
    return `
      <circle cx="45" cy="25" r="8.4" ${line}/>
      <circle cx="87" cy="25" r="8.4" ${line}/>
      <circle cx="45" cy="25.5" r="4" fill="${inner}"/>
      <circle cx="87" cy="25.5" r="4" fill="${inner}"/>`;
  }
  return `
    <circle cx="45" cy="26" r="8.2" ${line}/>
    <circle cx="87" cy="26" r="8.2" ${line}/>
    <circle cx="45" cy="26.5" r="4.1" fill="${inner}"/>
    <circle cx="87" cy="26.5" r="4.1" fill="${inner}"/>`;
}

/* ------------------------------ 눈 · 입 ------------------------------ */
function eyesMarkup(mood) {
  if (mood === "happy") {
    return `
      <path d="M49.5 48.5 q6 -7 12 0" fill="none" stroke="#3b3350" stroke-width="2.7" stroke-linecap="round"/>
      <path d="M70.5 48.5 q6 -7 12 0" fill="none" stroke="#3b3350" stroke-width="2.7" stroke-linecap="round"/>`;
  }
  if (mood === "rest") {
    return `
      <path d="M50 47.5 q5.5 5 11 0" fill="none" stroke="#3b3350" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M71 47.5 q5.5 5 11 0" fill="none" stroke="#3b3350" stroke-width="2.6" stroke-linecap="round"/>`;
  }
  return `
    <ellipse cx="55.5" cy="47.5" rx="5.9" ry="7" fill="#3b3350"/>
    <ellipse cx="76.5" cy="47.5" rx="5.9" ry="7" fill="#3b3350"/>
    <circle cx="53.8" cy="44.6" r="2.3" fill="#fff"/>
    <circle cx="74.8" cy="44.6" r="2.3" fill="#fff"/>
    <circle cx="57.4" cy="50.2" r="1.2" fill="#fff" opacity=".92"/>
    <circle cx="78.4" cy="50.2" r="1.2" fill="#fff" opacity=".92"/>`;
}

function mouthMarkup(mood, s) {
  const ink = "#6b5b74";
  if (mood === "happy") {
    return `<path d="M62 56.5 q4 4.4 8 0" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>
            <path d="M62 56.5 q4 4.4 8 0 q-4 2.2 -8 0 Z" fill="${s.blush}" opacity=".5"/>`;
  }
  if (mood === "rest") {
    return `<path d="M63.5 57 q2.5 1.6 5 0" fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
  return `<path d="M61 55.6 q2.5 3.4 5 0 q2.5 3.4 5 0" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`;
}

/* ------------------------------ 모자 · 소품 ------------------------------ */
function hatMarkup(kind, s) {
  if (kind !== "beret") return "";
  return `
    <path d="M42 30 q10 -16 24 -16 q14 0 24 16 q-12 -6 -24 -6 q-12 0 -24 6 Z" fill="#8f5ad6" opacity=".92"/>
    <circle cx="66" cy="12.5" r="3.2" fill="#ffd9ec"/>
    <path d="M42 30 q24 -9 48 0" fill="none" stroke="#6f3fb0" stroke-width="1.8"/>`;
}

function propMarkup(kind, s) {
  const ink = s.ink;
  if (kind === "clipboard") {
    return `
      <rect x="100" y="68" width="18" height="15" rx="2.6" fill="#fff" stroke="${ink}" stroke-width="1.4"/>
      <rect x="105" y="66" width="8" height="3.4" rx="1.7" fill="${s.accent}" opacity=".8"/>
      <line x1="103" y1="73" x2="115" y2="73" stroke="${ink}" stroke-width="1.3" opacity=".8"/>
      <line x1="103" y1="76.5" x2="115" y2="76.5" stroke="${ink}" stroke-width="1.3" opacity=".55"/>
      <line x1="103" y1="80" x2="111" y2="80" stroke="${ink}" stroke-width="1.3" opacity=".55"/>`;
  }
  if (kind === "notebook") {
    return `
      <rect x="99" y="69" width="21" height="14" rx="2.6" fill="${mix(s.accent, 0.7)}" stroke="${ink}" stroke-width="1.4"/>
      <line x1="105" y1="69" x2="105" y2="83" stroke="${ink}" stroke-width="1.6"/>
      <line x1="109" y1="73.5" x2="117" y2="73.5" stroke="#fff" stroke-width="1.3"/>
      <line x1="109" y1="77" x2="117" y2="77" stroke="#fff" stroke-width="1.3"/>
      <line x1="109" y1="80.5" x2="114" y2="80.5" stroke="#fff" stroke-width="1.3"/>`;
  }
  if (kind === "pen") {
    return `
      <rect x="100" y="66" width="2.6" height="16" rx="1.3" fill="${mix(s.accent, 0.25)}" stroke="${ink}" stroke-width="1" transform="rotate(16 101 74)"/>
      <path d="M99.5 82.5 l2.8 -3 l1.2 3.4 Z" fill="#5b4d78" transform="rotate(16 101 81)"/>
      <rect x="110" y="72" width="12" height="11" rx="2.2" fill="#fff" stroke="${ink}" stroke-width="1.2"/>
      <line x1="112.5" y1="76" x2="119.5" y2="76" stroke="${ink}" stroke-width="1.2" opacity=".65"/>
      <line x1="112.5" y1="79.5" x2="117" y2="79.5" stroke="${ink}" stroke-width="1.2" opacity=".45"/>`;
  }
  if (kind === "magnifier") {
    return `
      <circle cx="108" cy="75" r="6.6" fill="#eafbff" stroke="${ink}" stroke-width="2"/>
      <line x1="113" y1="80" x2="118.5" y2="84" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="106" cy="73" r="1.9" fill="#fff"/>`;
  }
  if (kind === "brush") {
    return `
      <rect x="104" y="66" width="2.8" height="12" rx="1.4" fill="${mix(s.accent, 0.2)}" stroke="${ink}" stroke-width="1" transform="rotate(-16 105 72)"/>
      <path d="M101.5 78.5 q4 4 6 -0.5 q-2.4 5 -6 0.5 Z" fill="#ff9fbe" stroke="${ink}" stroke-width="1"/>
      <circle cx="115" cy="77" r="4.2" fill="#fff" stroke="${ink}" stroke-width="1.3"/>
      <circle cx="113.6" cy="75.6" r="1" fill="#ff8fb1"/>
      <circle cx="116.4" cy="78.2" r="1" fill="#8fd3ff"/>`;
  }
  if (kind === "memo") {
    return `
      <rect x="99" y="68" width="20" height="15" rx="2.4" fill="#fffdf8" stroke="${ink}" stroke-width="1.4"/>
      <line x1="102.5" y1="72.5" x2="115.5" y2="72.5" stroke="${ink}" stroke-width="1.2" opacity=".7"/>
      <line x1="102.5" y1="76" x2="115.5" y2="76" stroke="${ink}" stroke-width="1.2" opacity=".5"/>
      <line x1="102.5" y1="79.5" x2="110" y2="79.5" stroke="${ink}" stroke-width="1.2" opacity=".5"/>`;
  }
  return "";
}

/* ------------------------------ 캐릭터 본체 ------------------------------ */
/**
 * 책상 앞에 앉은 찹쌀떡 캐릭터 한 명.
 * @param {object} agent {id,name,color,status}
 * @param {object} opts  {roomColor, compact}
 */
export function characterSvg(agent, opts = {}) {
  const id = String((agent && agent.id) || "ai");
  const s = { ...FALLBACK, ...(SPEC[id] || {}) };
  const mood = moodOf(agent);
  const roomTint = opts.roomColor || "#c9b6ff";
  const uid = `c${id.replace(/[^a-z0-9]/gi, "")}`;

  return `
  <svg class="ch-svg mood-${mood}" viewBox="0 0 132 118" role="presentation" aria-hidden="true">
    <defs>
      <linearGradient id="bg-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${mix(roomTint, 0.86)}"/>
        <stop offset="100%" stop-color="${mix(roomTint, 0.95)}"/>
      </linearGradient>
    </defs>

    <rect x="0.5" y="0.5" width="131" height="117" rx="17" fill="url(#bg-${uid})" stroke="${mix(roomTint, 0.66)}" stroke-width="1"/>
    <path d="M0.5 84 h131 v16 a17 17 0 0 1 -17 17 h-97 a17 17 0 0 1 -17 -17 Z" fill="${mix(roomTint, 0.76)}"/>

    <!-- 벽 소품 -->
    <circle cx="20" cy="18" r="2.2" fill="#fff" opacity=".75"/>
    <circle cx="112" cy="26" r="1.7" fill="#fff" opacity=".6"/>
    <path d="M106 14 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4 Z" fill="#fff" opacity=".7"/>

    ${s.cape ? `<path d="M40 74 q26 12 52 0 l6 12 q-32 9 -64 0 Z" fill="#cf8f7b" opacity=".92"/>
                <path d="M40 74 q26 12 52 0" fill="none" stroke="#a9705c" stroke-width="1.6"/>
                <ellipse cx="66" cy="78" rx="9" ry="4" fill="#e6b09a" opacity=".9"/>` : ""}

    <g class="ch-body">
      ${earsMarkup(s.ear, s)}
      <ellipse cx="66" cy="82" rx="21.5" ry="15.5" fill="${s.body}" stroke="${s.ink}" stroke-width="2.2"/>
      <circle cx="66" cy="48" r="27" fill="${s.body}" stroke="${s.ink}" stroke-width="2.4"/>
      <ellipse cx="55" cy="33" rx="9.5" ry="6" fill="#fff" opacity=".55"/>
      ${s.cap ? `<path d="M40 42 q3 -25 26 -25 q23 0 26 25 q-10 -15 -26 -15 q-16 0 -26 15 Z" fill="${s.cap}"/>
                 <path d="M40 42 q4 -24 26 -24 q22 0 26 24" fill="none" stroke="${mix(s.cap, 0.2)}" stroke-width="1.6"/>` : ""}
      ${s.ear === "raccoon" ? `<path d="M40 43 q26 -9 52 0 q-6 11 -26 11 q-20 0 -26 -11 Z" fill="#8d6a4e" opacity=".3"/>` : ""}

      <g class="ch-eye">${eyesMarkup(mood)}</g>
      <ellipse cx="46" cy="58" rx="5.2" ry="3.1" fill="${s.blush}" opacity=".8"/>
      <ellipse cx="86" cy="58" rx="5.2" ry="3.1" fill="${s.blush}" opacity=".8"/>
      ${mouthMarkup(mood, s)}
      ${hatMarkup(s.hat, s)}
    </g>

    <!-- 책상 -->
    <rect x="6" y="82" width="120" height="8" rx="3.6" fill="#fffdf9" stroke="${mix(roomTint, 0.55)}" stroke-width="1.2"/>
    <rect x="6" y="89" width="120" height="8" rx="3" fill="${mix(roomTint, 0.6)}"/>
    <circle class="ch-paw ch-paw-l" cx="50" cy="83.5" r="4.5" fill="${s.body}" stroke="${s.ink}" stroke-width="1.6"/>
    <circle class="ch-paw ch-paw-r" cx="82" cy="83.5" r="4.5" fill="${s.body}" stroke="${s.ink}" stroke-width="1.6"/>

    ${propMarkup(s.prop, s)}

    <!-- 머그 -->
    <rect x="15" y="72" width="12" height="11" rx="2.6" fill="#fff" stroke="${mix(roomTint, 0.45)}" stroke-width="1.3"/>
    <path d="M27 74.5 q5 2 0 5.5" fill="none" stroke="${mix(roomTint, 0.45)}" stroke-width="1.5"/>
    <path d="M18.5 69 q2 -3.4 0 -5.4" fill="none" stroke="#cbb8e6" stroke-width="1.3" opacity=".85"/>

    ${mood === "happy" ? `<g class="ch-spark" fill="#ffd98a">
        <path d="M27 34 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z"/>
        <path d="M104 52 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4 Z" opacity=".85"/>
      </g>` : ""}
    ${mood === "rest" ? `<g class="ch-zzz" fill="#a99bd0" font-family="sans-serif" font-weight="700">
        <text x="96" y="34" font-size="11">z</text>
        <text x="105" y="26" font-size="8" opacity=".8">z</text>
      </g>` : ""}
  </svg>`;
}

/** 출근 현황 카드 — ①캐릭터 ②상태 배지 ③부하 게이지 ④지금 하는 일 */
export function shiftCard(agent, opts) {
  const o = opts || {};
  const st = ["working", "done", "idle"].includes(agent.status) ? agent.status : "idle";
  const label = o.statusLabel || "대기중";
  const load = o.load || { points: 0, limit: 12, pct: 0, level: "ok", openCount: 0 };
  const speech = String(agent.speech || agent.currentTask || "").trim();
  const name = agent.name || agent.id;
  const room = o.roomName ? `${o.roomName} · ` : "";

  return `
    <button type="button" class="shift-card is-${st} level-${load.level}"
      data-action="open-agent" data-id="${o.eid(agent.id)}"
      style="--room-color:${o.roomColor || "#b79cff"}"
      aria-label="${o.eid(name)} ${o.eid(room)}${o.eid(label)} · 부하 ${load.pct}퍼센트">
      <span class="shift-figure">${characterSvg(agent, { roomColor: o.roomColor })}</span>
      <span class="shift-main">
        <span class="shift-top">
          <b class="shift-name">${o.eid(name)}</b>
          <span class="shift-badge ${st}"><i></i><span class="badge-full">${o.eid(label)}</span><span class="badge-mini">${o.eid(o.shortLabel || label)}</span></span>
        </span>
        <span class="shift-role">${o.eid(agent.role || agent.badge || "")}</span>
        <span class="shift-gauge"><i style="width:${Math.min(100, load.pct)}%"></i></span>
        <span class="shift-loadtext">부하 <b>${load.pct}%</b> <em>${load.points}/${load.limit}</em><span class="load-extra">${load.openCount ? ` · 일 ${load.openCount}건` : ""}</span></span>
        <span class="shift-task">${speech ? `🖊 ${o.eid(speech)}` : "조용히 집중 중"}</span>
      </span>
    </button>`;
}
