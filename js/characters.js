// =========================================================
// Machimake Studio — 출근 캐릭터 (커스텀 SVG)
// 각 AI가 자기 책상에 앉아 일하는 모습. 표정·소품·색은 에이전트마다 다르다.
// =========================================================

const SPEC = {
  pickle: { ears: "cat", hat: "headset", glasses: true, prop: "clipboard", face: "focus" },
  muse: { ears: "bear", hat: "beret", glasses: false, prop: "notebook", face: "smile" },
  perplexity: { ears: "round", hat: "antenna", glasses: false, prop: "magnifier", face: "curious" },
  canva: { ears: "cat", hat: "cap", glasses: false, prop: "palette", face: "happy" },
  claude: { ears: "round", hat: "none", glasses: false, prop: "calculator", face: "calm" }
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

/** color 를 black 쪽으로 amount 만큼 */
function shade(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  const f = (v) => Math.round(v * (1 - amount));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function earsMarkup(kind, color, dark) {
  if (kind === "cat") {
    return `
      <path d="M92 56 L96 38 L110 50 Z" fill="${color}" stroke="${dark}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M144 56 L140 38 L126 50 Z" fill="${color}" stroke="${dark}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M95 52 L97 43 L104 49 Z" fill="#ffc9dd" opacity=".75"/>
      <path d="M141 52 L139 43 L132 49 Z" fill="#ffc9dd" opacity=".75"/>`;
  }
  if (kind === "bear") {
    return `
      <circle cx="94" cy="52" r="10" fill="${color}" stroke="${dark}" stroke-width="1.6"/>
      <circle cx="142" cy="52" r="10" fill="${color}" stroke="${dark}" stroke-width="1.6"/>
      <circle cx="94" cy="52" r="4.6" fill="#ffc9dd" opacity=".8"/>
      <circle cx="142" cy="52" r="4.6" fill="#ffc9dd" opacity=".8"/>`;
  }
  return `
    <circle cx="96" cy="56" r="7" fill="${mixFrom(color, 0.25)}" stroke="${dark}" stroke-width="1.4"/>
    <circle cx="140" cy="56" r="7" fill="${mixFrom(color, 0.25)}" stroke="${dark}" stroke-width="1.4"/>`;
}

function mixFrom(color, amount) {
  return mix(color, amount);
}

function hatMarkup(kind, color, dark) {
  switch (kind) {
    case "headset":
      return `
        <path d="M88 62 A30 30 0 0 1 148 62" fill="none" stroke="${dark}" stroke-width="3.4" stroke-linecap="round"/>
        <rect x="82" y="58" width="8" height="15" rx="4" fill="${dark}"/>
        <rect x="146" y="58" width="8" height="15" rx="4" fill="${dark}"/>
        <path d="M150 70 q10 8 2 14" fill="none" stroke="${dark}" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="152" cy="86" r="3" fill="${dark}"/>`;
    case "beret":
      return `
        <path d="M90 52 q30 -22 58 -2 q-6 8 -22 9 q-22 2 -36 -7 Z" fill="${dark}" opacity=".92"/>
        <circle cx="119" cy="38" r="4" fill="${mix(color, 0.5)}"/>
        <path d="M92 52 q28 -12 54 -2" fill="none" stroke="${mix(color, 0.4)}" stroke-width="2"/>`;
    case "antenna":
      return `
        <path d="M118 48 q0 -12 0 -16" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="118" cy="29" r="5.5" fill="${color}" stroke="${dark}" stroke-width="1.6"/>
        <circle cx="118" cy="29" r="9" fill="${color}" opacity=".28"/>`;
    case "cap":
      return `
        <path d="M90 54 q28 -24 58 -4 l2 6 q-30 -10 -60 -2 Z" fill="${dark}"/>
        <path d="M90 54 q-12 2 -14 9 q12 4 20 -3 Z" fill="${shade(color, 0.25)}"/>
        <circle cx="119" cy="36" r="3.4" fill="${mix(color, 0.55)}"/>`;
    default:
      return "";
  }
}

function propMarkup(kind, color, dark) {
  switch (kind) {
    case "clipboard":
      return `
        <rect x="136" y="98" width="17" height="21" rx="3" fill="#fff" stroke="${dark}" stroke-width="1.2"/>
        <rect x="140" y="95" width="9" height="4" rx="2" fill="${dark}"/>
        <line x1="139" y1="105" x2="150" y2="105" stroke="${mix(color, 0.2)}" stroke-width="1.6"/>
        <line x1="139" y1="109" x2="150" y2="109" stroke="${mix(color, 0.2)}" stroke-width="1.6"/>
        <line x1="139" y1="113" x2="146" y2="113" stroke="${mix(color, 0.2)}" stroke-width="1.6"/>`;
    case "notebook":
      return `
        <rect x="135" y="99" width="19" height="20" rx="3" fill="${mix(color, 0.35)}" stroke="${dark}" stroke-width="1.2"/>
        <line x1="140" y1="99" x2="140" y2="119" stroke="${dark}" stroke-width="1.6"/>
        <line x1="144" y1="106" x2="150" y2="106" stroke="#fff" stroke-width="1.4"/>
        <line x1="144" y1="110" x2="150" y2="110" stroke="#fff" stroke-width="1.4"/>
        <line x1="144" y1="114" x2="148" y2="114" stroke="#fff" stroke-width="1.4"/>`;
    case "magnifier":
      return `
        <circle cx="144" cy="107" r="7.5" fill="#e9fbff" stroke="${dark}" stroke-width="2"/>
        <line x1="149" y1="113" x2="155" y2="119" stroke="${dark}" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="142" cy="105" r="2" fill="#fff" opacity=".9"/>`;
    case "palette":
      return `
        <ellipse cx="145" cy="110" rx="11" ry="8" fill="${mix(color, 0.55)}" stroke="${dark}" stroke-width="1.3"/>
        <circle cx="141" cy="107" r="2" fill="#ff8fb1"/>
        <circle cx="147" cy="106" r="2" fill="#8fd3ff"/>
        <circle cx="149" cy="112" r="2" fill="#ffd27a"/>
        <circle cx="142" cy="113" r="2" fill="#a8e6a1"/>
        <rect x="152" y="96" width="2.6" height="16" rx="1.3" fill="${dark}" transform="rotate(18 153 104)"/>`;
    case "calculator":
      return `
        <rect x="136" y="98" width="18" height="21" rx="3" fill="#fff" stroke="${dark}" stroke-width="1.3"/>
        <rect x="139" y="101" width="12" height="5" rx="1.6" fill="${mix(color, 0.45)}"/>
        <circle cx="141" cy="110" r="1.6" fill="${dark}" opacity=".6"/>
        <circle cx="145" cy="110" r="1.6" fill="${dark}" opacity=".6"/>
        <circle cx="149" cy="110" r="1.6" fill="${dark}" opacity=".6"/>
        <circle cx="141" cy="114" r="1.6" fill="${dark}" opacity=".6"/>
        <circle cx="145" cy="114" r="1.6" fill="${dark}" opacity=".6"/>
        <circle cx="149" cy="114" r="1.6" fill="${dark}" opacity=".6"/>`;
    default:
      return "";
  }
}

function mouthMarkup(face) {
  switch (face) {
    case "smile":
      return `<path d="M112 80 q6 6 12 0" fill="none" stroke="#5b4d78" stroke-width="2" stroke-linecap="round"/>`;
    case "happy":
      return `<path d="M111 79 q7 8 14 0" fill="none" stroke="#5b4d78" stroke-width="2.2" stroke-linecap="round"/>
              <path d="M111 79 q7 8 14 0 q-7 3 -14 0 Z" fill="#ff9fb8" opacity=".55"/>`;
    case "curious":
      return `<circle cx="118" cy="81" r="2.6" fill="none" stroke="#5b4d78" stroke-width="1.8"/>`;
    case "calm":
      return `<path d="M113 81 h10" stroke="#5b4d78" stroke-width="2" stroke-linecap="round"/>`;
    default:
      return `<path d="M112 80 q6 4 12 0" fill="none" stroke="#5b4d78" stroke-width="2" stroke-linecap="round"/>`;
  }
}

/**
 * 책상에 앉은 캐릭터 한 명을 SVG 로 그린다.
 * @param {object} agent  {id,name,color,status}
 * @param {object} opts   {roomColor, label}
 */
export function deskSvg(agent, opts = {}) {
  const id = String(agent && agent.id || "ai");
  const spec = SPEC[id] || { ears: "round", hat: "none", glasses: false, prop: "notebook", face: "smile" };
  const color = (agent && agent.color) || "#b79cff";
  const dark = shade(color, 0.32);
  const bodyColor = mix(color, 0.55);
  const skin = "#fff7f3";
  const roomTint = opts.roomColor || "#c9b6ff";
  const working = (agent && agent.status) === "working";
  const uid = `d${id}`;

  return `
  <svg class="ch-svg ${working ? "is-working" : ""}" viewBox="0 0 200 190" role="presentation" aria-hidden="true">
    <defs>
      <linearGradient id="wall-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${mix(roomTint, 0.86)}"/>
        <stop offset="100%" stop-color="${mix(roomTint, 0.94)}"/>
      </linearGradient>
      <linearGradient id="desk-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fbf6ff"/>
        <stop offset="100%" stop-color="#e8d9fb"/>
      </linearGradient>
    </defs>

    <!-- 벽 + 바닥 -->
    <rect x="3" y="3" width="194" height="130" rx="16" fill="url(#wall-${uid})"/>
    <rect x="3" y="130" width="194" height="53" rx="16" fill="${mix(roomTint, 0.8)}"/>
    <rect x="3" y="128" width="194" height="8" fill="${mix(roomTint, 0.72)}" opacity=".55"/>

    <!-- 창문 -->
    <rect x="132" y="16" width="50" height="34" rx="7" fill="#e3f6ff" stroke="#fff" stroke-width="2.5"/>
    <line x1="157" y1="16" x2="157" y2="50" stroke="#fff" stroke-width="2.5"/>
    <line x1="132" y1="33" x2="182" y2="33" stroke="#fff" stroke-width="2.5"/>
    <circle cx="147" cy="24" r="4" fill="#ffe9a8" opacity=".9"/>

    <!-- 벽시계 -->
    <circle cx="60" cy="26" r="9" fill="#fff" stroke="${mix(roomTint, 0.5)}" stroke-width="2"/>
    <line x1="60" y1="26" x2="60" y2="20" stroke="${dark}" stroke-width="1.6" stroke-linecap="round"/>
    <line x1="60" y1="26" x2="64" y2="28" stroke="${dark}" stroke-width="1.6" stroke-linecap="round"/>

    <!-- 의자 -->
    <rect x="92" y="86" width="52" height="46" rx="16" fill="${mix(color, 0.72)}" stroke="${mix(color, 0.45)}" stroke-width="2"/>

    <!-- 캐릭터 -->
    <g class="ch-body">
      ${earsMarkup(spec.ears, bodyColor, dark)}
      <ellipse cx="118" cy="74" rx="27" ry="26" fill="${skin}" stroke="${mix(color, 0.4)}" stroke-width="2.4"/>
      <path d="M91 70 q4 -22 27 -22 q23 0 27 22 q-6 -10 -27 -10 q-21 0 -27 10 Z" fill="${bodyColor}" opacity=".95"/>
      <!-- 눈 -->
      <g class="ch-eye">
        <ellipse cx="107" cy="73" rx="3.4" ry="4.3" fill="#3f3558"/>
        <ellipse cx="129" cy="73" rx="3.4" ry="4.3" fill="#3f3558"/>
        <circle cx="108.2" cy="71.6" r="1.2" fill="#fff"/>
        <circle cx="130.2" cy="71.6" r="1.2" fill="#fff"/>
      </g>
      <!-- 볼 -->
      <ellipse cx="100" cy="81" rx="4.2" ry="2.8" fill="#ffc2d4" opacity=".75"/>
      <ellipse cx="136" cy="81" rx="4.2" ry="2.8" fill="#ffc2d4" opacity=".75"/>
      ${mouthMarkup(spec.face)}
      ${spec.glasses ? `
        <circle cx="107" cy="73" r="8" fill="none" stroke="${dark}" stroke-width="2"/>
        <circle cx="129" cy="73" r="8" fill="none" stroke="${dark}" stroke-width="2"/>
        <line x1="115" y1="73" x2="121" y2="73" stroke="${dark}" stroke-width="2"/>` : ""}
      ${hatMarkup(spec.hat, color, dark)}
      <!-- 몸통 -->
      <rect x="96" y="96" width="44" height="34" rx="16" fill="${bodyColor}" stroke="${mix(color, 0.4)}" stroke-width="2.2"/>
      <circle cx="118" cy="112" r="6" fill="${mix(color, 0.3)}" opacity=".55"/>
    </g>

    <!-- 모니터 -->
    <rect x="20" y="74" width="46" height="34" rx="5" fill="#2f2a45"/>
    <rect x="24" y="78" width="38" height="26" rx="3" fill="${mix(color, 0.42)}"/>
    <rect x="27" y="92" width="6" height="9" rx="1.6" fill="#fff" opacity=".9"/>
    <rect x="36" y="87" width="6" height="14" rx="1.6" fill="#fff" opacity=".75"/>
    <rect x="45" y="83" width="6" height="18" rx="1.6" fill="#fff" opacity=".6"/>
    <rect x="38" y="108" width="10" height="8" fill="#4a4266"/>
    <rect x="30" y="116" width="26" height="3.6" rx="1.8" fill="#4a4266"/>

    <!-- 책상 -->
    <rect x="10" y="118" width="180" height="11" rx="5" fill="url(#desk-${uid})" stroke="${mix(roomTint, 0.55)}" stroke-width="1.4"/>
    <rect x="10" y="129" width="180" height="6" rx="3" fill="${mix(roomTint, 0.6)}" opacity=".7"/>
    <rect x="22" y="135" width="7" height="26" rx="3" fill="${mix(roomTint, 0.5)}"/>
    <rect x="171" y="135" width="7" height="26" rx="3" fill="${mix(roomTint, 0.5)}"/>

    <!-- 책상 위 소품 -->
    <rect x="96" y="113" width="44" height="5" rx="2.5" fill="#efe6fb" stroke="${mix(roomTint, 0.6)}" stroke-width="1"/>
    <circle class="ch-paw ch-paw-l" cx="104" cy="115" r="4.6" fill="${bodyColor}" stroke="${dark}" stroke-width="1.2"/>
    <circle class="ch-paw ch-paw-r" cx="132" cy="115" r="4.6" fill="${bodyColor}" stroke="${dark}" stroke-width="1.2"/>
    ${propMarkup(spec.prop, color, dark)}
    <!-- 머그 -->
    <rect x="162" y="106" width="13" height="12" rx="3" fill="#fff" stroke="${mix(roomTint, 0.45)}" stroke-width="1.4"/>
    <path d="M175 109 q6 2 0 6" fill="none" stroke="${mix(roomTint, 0.45)}" stroke-width="1.6"/>
    <path d="M166 103 q2 -4 0 -6" fill="none" stroke="#cbb8e6" stroke-width="1.4" opacity=".9"/>
    <!-- 화분 -->
    <path d="M182 118 q-8 -2 -8 -10 q7 0 8 7 q1 -8 8 -8 q0 10 -8 11 Z" fill="#8fe3cf" opacity=".9"/>
    <rect x="178" y="114" width="12" height="8" rx="2" fill="${mix(roomTint, 0.5)}"/>
  </svg>`;
}

/** 말풍선·이름표가 붙은 책상 카드 */
export function deskCard(agent, opts) {
  const o = opts || {};
  const st = ["working", "done", "idle"].includes(agent.status) ? agent.status : "idle";
  const label = o.statusLabel || "";
  const load = o.load || { points: 0, limit: 10, pct: 0, level: "ok" };
  const speech = String(agent.speech || agent.currentTask || "").trim();
  const tasks = o.openCount || 0;
  return `
    <button type="button" class="desk-card is-${st} load-${load.level}"
      data-action="open-agent" data-id="${o.eid(agent.id)}"
      aria-label="${o.eid(agent.name)} ${o.eid(agent.role || "")} · ${o.eid(label)} · 부하 ${load.pct}퍼센트">
      <span class="desk-bubble ${speech ? "" : "empty"}">${speech ? o.eid(speech) : "조용히 집중 중"}</span>
      <span class="desk-figure">${deskSvg(agent, { roomColor: o.roomColor })}</span>
      <span class="desk-info">
        <span class="desk-name">${o.eid(agent.name || agent.id)}</span>
        <span class="desk-role">${o.eid(agent.badge || agent.role || "")}</span>
        <span class="status-chip ${st}"><i class="status-dot"></i>${o.eid(label)}</span>
      </span>
      <span class="desk-load" aria-hidden="true">
        <span class="load-bar level-${load.level}"><span style="width:${Math.min(100, load.pct)}%"></span></span>
        <span class="load-text">부하 ${load.points}/${load.limit} · ${load.pct}%${tasks ? ` · 일 ${tasks}건` : ""}</span>
      </span>
    </button>`;
}
