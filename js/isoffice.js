// =========================================================
// Machimake Studio — 아이소메트릭 라이브 오피스 (v16 · 2D 치이카와풍 배경 + 대표 갑옷씨)
// office-bg.png(1055×785) 위에서 AI 7명 캐릭터 + 대표(갑옷씨)가 실제로 걸어 다니고 일한다.
// Firebase 실시간 상태(/studio/agents·tasks·messages)에 따라
//  · working / 검토 대기 / 부하 높음 → 자기 책상에서 타이핑·집중
//  · idle / done / 인수인계 발생     → 복도·정수기·소파·동료 자리로 이동
//  · 대표(오준영 · 갑옷씨)           → 라운지 소파 자리에서 쉬거나 팀원 책상을 천천히 순찰
// 좌표는 모두 배경 이미지(1055×785) 기준 발 위치(px).
// =========================================================

import { agentLoad, dailyStats } from "./metrics.js?v=22";

export const ISO_W = 1055;
export const ISO_H = 785;

/* -------------------- 캐릭터·이름표·자리 -------------------- */
export const ISO_LAYOUT = {
  pickle: {
    label: "피클", asset: "pickle", chii: "치이카와", desk: [352, 578], color: "#b79cff",
    workLines: ["팀 점검 중", "대표 보고 정리 중", "일정 체크 중"]
  },
  muse: {
    label: "뮤즈", asset: "muse", chii: "하치와레", desk: [462, 528], color: "#ff9fbe",
    workLines: ["대본 작성 중", "카피 다듬는 중", "초안 쓰는 중"]
  },
  chatgpt: {
    label: "챗GPT", asset: "chatgpt", chii: "우사기", desk: [665, 630], color: "#10a37f",
    workLines: ["스레드 초안 중", "체험단 루틴 확인 중", "글 쓰는 중"]
  },
  claude: {
    label: "클로드", asset: "claude", chii: "쿠리만쥬", desk: [505, 342], color: "#7fd6c2",
    workLines: ["수익화 구상 중", "전략 메모 중", "퍼널 설계 중"]
  },
  perplexity: {
    label: "퍼플렉시티", asset: "perplexity", chii: "모몽가", desk: [665, 445], color: "#20b8cd",
    workLines: ["2차 검토 중", "출처 확인 중", "리서치 중"]
  },
  canva: {
    label: "카드메이커", asset: "canva", chii: "후루혼야", desk: [548, 680], color: "#8b3dff",
    workLines: ["카드뉴스 뽑는 중", "PNG 만드는 중", "커버 다듬는 중"]
  },
  // 버드AI(Bard · Gemini): 백업·지원 — 전담 책상 없이 앞줄 대기 자리([430, 672])에서 대기하고,
  // 부하 80% 초과 팀원이 생기면 백업·서칭·대체 초안을 맡는다.
  bard: {
    label: "버드AI", asset: "bard", chii: "시사", desk: [430, 672], color: "#4285f4",
    workLines: ["백업 대기 중", "부하 체크 중", "대체 초안 준비 중"]
  },
  // 대표(오준영 · 갑옷씨): AI 7명 부하 계산·카드에는 포함하지 않고 스테이지만 순찰한다.
  ceo: {
    label: "👑 대표", asset: "ceo", chii: "갑옷씨", desk: [900, 520], color: "#f0b429",
    workLines: ["대표 자리에서 지켜보는 중 👑", "내 차례 확인 중 👑"]
  }
};
export const ISO_ORDER = ["pickle", "muse", "chatgpt", "claude", "perplexity", "canva", "bard"];
export const CEO_ID = "ceo";
// 스테이지에는 AI 7명 + 대표 1명이 서지만, 부하 계산·팀원 카드는 ISO_ORDER 7명 그대로다.
export const ISO_STAGE_ORDER = [...ISO_ORDER, CEO_ID];

/* -------------------- 걸어 다닐 수 있는 바닥 그래프 -------------------- */
// 2D 사무실 배경(1055×785): 왼쪽 정수기·복합기 → 왼쪽 책상 2개 → 가운데 2개 → 오른쪽 라운지 구조.
const NODES = {
  pickle: [352, 578], muse: [462, 528], claude: [505, 342], chatgpt: [665, 630],
  perplexity: [665, 445], canva: [548, 680], bard: [430, 672],
  cooler: [175, 525], printer: [235, 472], sofa: [878, 548], table: [790, 582],
  mid: [555, 500], front: [735, 612],
  H1: [203, 566], H2: [268, 614], H3: [338, 640],
  H4: [525, 540], H5: [628, 472], H6: [725, 505],
  ceo: [900, 520]
};

const EDGES = [
  ["pickle", "H3"], ["H3", "H2"], ["H2", "H1"], ["H1", "cooler"], ["cooler", "printer"],
  ["pickle", "muse"], ["pickle", "H4"], ["muse", "H4"], ["muse", "mid"], ["H4", "mid"],
  ["claude", "mid"],
  ["mid", "H5"], ["H5", "perplexity"], ["H5", "H6"],
  ["H6", "front"], ["H6", "table"], ["table", "sofa"], ["front", "table"],
  ["front", "chatgpt"], ["chatgpt", "canva"],
  ["H3", "bard"],
  ["sofa", "ceo"]
];

const ADJ = {};
Object.keys(NODES).forEach((k) => { ADJ[k] = []; });
EDGES.forEach(([a, b]) => { if (ADJ[a] && ADJ[b]) { ADJ[a].push(b); ADJ[b].push(a); } });

function routeNodes(from, to) {
  if (from === to) return [to];
  if (!ADJ[from] || !ADJ[to]) return [to];
  const prev = { [from]: null };
  const q = [from];
  while (q.length) {
    const cur = q.shift();
    if (cur === to) break;
    for (const n of ADJ[cur]) {
      if (!(n in prev)) { prev[n] = cur; q.push(n); }
    }
  }
  if (!(to in prev)) return [to];
  const path = [];
  let c = to;
  while (c) { path.unshift(c); c = prev[c]; }
  return path;
}

function nearestNode(x, y) {
  let best = "H1"; let bd = Infinity;
  for (const [k, p] of Object.entries(NODES)) {
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

/* -------------------- 자유 이동 스팟 -------------------- */
const SPOTS = {
  cooler: { go: "💧 정수기 가는 길", arrive: ["정수기에서 물 한 잔 💧", "물 마시고 한숨 돌리는 중"] },
  printer: { go: "🖨️ 복합기 가는 길", arrive: ["복합기에서 출력 중 🖨️", "자료 뽑는 중"] },
  sofa: { go: "🛋️ 소파로 이동", arrive: ["소파에서 생각 정리 중 🛋️", "잠깐 쉬는 중 💤", "아이디어 회의 중 💡"] },
  table: { go: "☕ 커피 타러 가는 길", arrive: ["커피 한 잔 ☕", "티타임 중 🍪", "다과 타임 🍪"] },
  mid: { go: "🚶 복도 산책", arrive: ["복도 산책 중 🚶", "잠깐 스트레칭 중 🙆"] },
  front: { go: "👀 앞줄 구경", arrive: ["앞줄 구경 중 👀", "새 모니터 구경 중 🖥️"] }
};

const ROAM_PREFS = {
  pickle: ["cooler", "printer", "mid", "table", "sofa"],
  muse: ["mid", "table", "printer", "cooler"],
  chatgpt: ["front", "table", "printer", "cooler"],
  claude: ["sofa", "mid", "table", "cooler"],
  perplexity: ["table", "sofa", "mid", "printer"],
  canva: ["front", "mid", "table", "printer"],
  bard: ["mid", "table", "printer", "cooler", "sofa"],
  ceo: ["sofa", "table", "mid", "front", "cooler", "printer"]
};

// 대표 전용 이동 멘트(순찰·라운지)
const CEO_SPOTS = {
  sofa: { go: "🛋️ 대표 자리로 복귀", arrive: ["대표 자리에서 지켜보는 중 👀", "소파에서 생각 정리 중 🛋️"] },
  table: { go: "☕ 커피 한 잔 가지러", arrive: ["커피 한 잔 ☕", "다과 타임 🍪"] },
  mid: { go: "🚶 복도 순찰 나가는 길", arrive: ["복도 순찰 중 🚶", "다들 잘하고 있나 둘러보는 중 👀"] },
  front: { go: "👀 앞줄 순찰", arrive: ["앞줄 구경 중 👀", "모니터 잘 돌아가나 확인 중 🖥️"] },
  cooler: { go: "💧 정수기 가는 길", arrive: ["정수기에서 물 한 잔 💧"] },
  printer: { go: "🖨️ 복합기 가는 길", arrive: ["출력물 확인 중 🖨️"] }
};

// 대표 말풍선: 대기 중인 승인 건이 있으면 그 수를, 없으면 1·1·1·순찰 멘트를 번갈아 보여 준다.
function ceoLines(now, mode) {
  const n = ctl.ceoQueue || 0;
  let pool;
  if (n > 0) {
    pool = [`승인할 거 ${n}건 있네`, `내 차례 ${n}건 확인해 볼까 👑`, `승인할 거 ${n}건 있네 — 대표실 가야지`];
  } else if (mode === "focus") {
    pool = ["오늘 1·1·1 끝!", "다들 고생 많아요", "바이럴 체크 중", "대표 자리에서 지켜보는 중 👑"];
  } else {
    pool = ["오늘 1·1·1 끝!", "다들 고생 많아요", "바이럴 체크 중", "순찰 한 바퀴 돌아볼까", "다들 잘하고 있나 👀"];
  }
  const slot = Math.floor(now / 7000);
  const seed = n > 0 ? 0 : 1;
  return pool[(slot + seed) % pool.length];
}

// 동료 자리를 찾아갈 때 옆에 서는 오프셋(px · 새 배경의 빈 바닥 기준)
const VISIT_OFFSET = {
  pickle: [48, 6], muse: [48, 10], claude: [32, 96],
  chatgpt: [-48, 14], perplexity: [44, 16], canva: [46, 6], bard: [-46, -2]
};

const REST_LINES = ["잠깐 휴식 중 ☕", "생각 정리 중 💭", "다음 일 기다리는 중 ✨"];

/* -------------------- 컨트롤러 (모듈 싱글턴) -------------------- */
const WALK_SPEED = 78; // world px / sec

const ctl = {
  root: null,
  world: null,
  els: {},
  ag: {},
  roam: true,
  focus: false,
  ceoQueue: 0,
  raf: 0,
  lastT: 0,
  lastMsgTs: null,
  lastStatusPaint: 0,
  lastWalkCount: -1,
  reduced: false
};

function prefersReduced() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}

function ensureAgent(id) {
  if (ctl.ag[id]) return ctl.ag[id];
  const desk = ISO_LAYOUT[id].desk;
  ctl.ag[id] = {
    id,
    isCEO: id === CEO_ID,
    exists: true,
    x: desk[0], y: desk[1],
    node: id,
    pendingNode: null,
    queue: [],
    facing: 1,
    stopUntil: performance.now() + 1800 + Math.random() * 2600,
    bubble: "",
    walkPhrase: "",
    arrivePhrase: "",
    force: null,
    bubbleOverride: null,
    // Firebase 상태 스냅샷
    status: "idle",
    loadPct: 0,
    over: false,
    review: 0,
    off: false,
    deskBound: false,
    speech: "",
    currentTask: ""
  };
  return ctl.ag[id];
}

/* -------------------- 공개: 스테이지 마운트 -------------------- */
export function mountIsoStage(stage, state, H) {
  if (!stage || !stage.querySelector(".iso-world")) return;
  const now = performance.now();

  ctl.root = stage;
  ctl.world = stage.querySelector(".iso-world");
  ctl.reduced = prefersReduced();

  // 1) DOM 요소 다시 묶기 (renderView 가 innerHTML 을 갈아끼울 때마다 호출됨) — AI 7명 + 대표
  for (const id of ISO_STAGE_ORDER) {
    const el = stage.querySelector(`[data-iso="${id}"]`);
    const rt = ensureAgent(id);
    if (!el) { delete ctl.els[id]; continue; }
    const prev = ctl.els[id];
    if (!prev || prev.el !== el) {
      ctl.els[id] = {
        el,
        fig: el.querySelector(".iso-figure"),
        bubble: el.querySelector(".iso-bubble"),
        _tr: "", _z: "", _flip: 0, _state: "", _bubble: null
      };
    }
  }

  // 2) Firebase 상태 → 런타임 반영
  const tasks = state.tasks || {};
  const routines = state.routines || {};
  const agents = state.agents || {};
  for (const id of ISO_ORDER) {
    const rt = ctl.ag[id];
    const a = agents[id];
    if (!a) {
      rt.exists = false;
      continue;
    }
    rt.exists = true;
    const load = agentLoad({ id, ...a }, tasks, routines);
    rt.status = ["working", "done", "idle"].includes(a.status) ? a.status : "idle";
    rt.loadPct = load.pct;
    rt.over = load.level === "over";
    rt.off = (a.shift || "on") === "off";
    rt.speech = String(a.speech || "").trim();
    rt.currentTask = String(a.currentTask || "").trim();
    // 담당 업무 중 '검토 대기(review)'가 있으면 책상에서 집중
    rt.review = Object.values(tasks).filter((t) => t && t.assigneeId === id && t.status === "review").length;
    rt.deskBound = rt.off ? false : (rt.status === "working" || rt.over || rt.review > 0);
  }

  // 2-b) 대표(갑옷씨) 런타임: Firebase 에이전트 기록과 무관하게 항상 출근 상태
  const ceoRt = ensureAgent(CEO_ID);
  ceoRt.exists = true;
  ceoRt.off = false;
  ceoRt.deskBound = false;
  ctl.ceoQueue = ceoQueueCount(state);

  // 3) 새 인수인계 메시지 감지
  checkMessages(state, now);

  // 4) 토글 버튼 연결 + 상태 동기화
  if (stage.dataset.isoWired !== "1") {
    stage.dataset.isoWired = "1";
    stage.addEventListener("click", onStageClick);
  }
  syncControls();
  paintNow();

  // 5) 프레임 루프 시작
  if (!ctl.reduced && !ctl.raf) {
    ctl.lastT = 0;
    ctl.raf = requestAnimationFrame(tick);
  }
}

function onStageClick(e) {
  const btn = e.target.closest("[data-iso-ctl]");
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  const act = btn.dataset.isoCtl;
  if (act === "focus") {
    ctl.focus = !ctl.focus;
    if (ctl.focus) ctl.roam = true;
  } else if (act === "roam") {
    ctl.roam = !ctl.roam;
    if (ctl.roam) ctl.focus = false;
  }
  for (const id of ISO_STAGE_ORDER) {
    const rt = ctl.ag[id];
    if (rt && rt.queue.length === 0) rt.stopUntil = Math.min(rt.stopUntil, performance.now());
  }
  syncControls();
}

/* 대표가 결정할 것 = 승인 대기 업무 + 오늘 발행 대기 안건 (app.js ceoQueue 와 같은 기준) */
function ceoQueueCount(state) {
  const tasks = state.tasks || {};
  const taskCount = Object.values(tasks).filter((t) => t && t.needsCeo && t.status !== "done").length;
  let dailyReviews = 0;
  try { dailyReviews = dailyStats(state.daily).rows.filter((r) => r.status === "review").length; } catch (_) { dailyReviews = 0; }
  return taskCount + dailyReviews;
}

function syncControls() {
  const root = ctl.root;
  if (!root) return;
  const fb = root.querySelector('[data-iso-ctl="focus"]');
  const rb = root.querySelector('[data-iso-ctl="roam"]');
  if (fb) {
    fb.classList.toggle("is-on", ctl.focus);
    fb.setAttribute("aria-pressed", ctl.focus ? "true" : "false");
    fb.innerHTML = `<span aria-hidden="true">🎯</span> 전원 자리로 <b>${ctl.focus ? "ON" : "OFF"}</b>`;
  }
  if (rb) {
    const on = ctl.roam && !ctl.focus;
    rb.classList.toggle("is-on", on);
    rb.setAttribute("aria-pressed", on ? "true" : "false");
    rb.innerHTML = `<span aria-hidden="true">🚶</span> 자유 이동 <b>${on ? "ON" : "OFF"}</b>`;
  }
}

/* -------------------- 인수인계 감지 -------------------- */
function checkMessages(state, now) {
  const msgs = state.messages || {};
  let maxTs = 0;
  const fresh = [];
  for (const [mid, m] of Object.entries(msgs)) {
    if (!m) continue;
    const ts = Number(m.timestamp || 0);
    if (ts > maxTs) maxTs = ts;
    if (ctl.lastMsgTs != null && ts > ctl.lastMsgTs) fresh.push([mid, m]);
  }
  if (ctl.lastMsgTs == null) { ctl.lastMsgTs = maxTs; return; }
  if (maxTs > ctl.lastMsgTs) ctl.lastMsgTs = maxTs;
  if (!fresh.length) return;
  fresh.sort((a, b) => (a[1].timestamp || 0) - (b[1].timestamp || 0));

  for (const [, m] of fresh) {
    const to = m.toId;
    if (!to || !ISO_LAYOUT[to]) continue;
    const rt = ctl.ag[to];
    if (!rt || !rt.exists) continue;
    const from = m.senderId;
    const hasFromAgent = !!(from && from !== to && ISO_LAYOUT[from] && ctl.ag[from]);
    if (hasFromAgent) {
      const offset = VISIT_OFFSET[from] || [40, 12];
      rt.force = {
        node: from,
        offset,
        until: now + 13000,
        phraseGo: `📨 ${ISO_LAYOUT[from].label}에게 인수인계 받으러 가는 길`,
        phraseArrive: `📨 ${ISO_LAYOUT[from].label}에게 인수인계 받았어요!`
      };
      rt.stopUntil = 0;
      const sr = ctl.ag[from];
      if (sr) sr.bubbleOverride = { text: "📤 인수인계 보냈어요!", until: now + 6000 };
    } else {
      rt.bubbleOverride = { text: "📨 새 지시 받았어요!", until: now + 7000 };
    }
  }
}

/* -------------------- 이동·행동 -------------------- */
function goTo(id, destNode, offset, phraseGo, phraseArrive) {
  const rt = ctl.ag[id];
  if (!rt || !NODES[destNode]) return;
  const start = rt.node || nearestNode(rt.x, rt.y);
  const path = routeNodes(start, destNode);
  const pts = path.map((n) => NODES[n].slice());
  if (offset) pts.push([NODES[destNode][0] + offset[0], NODES[destNode][1] + offset[1]]);
  while (pts.length && Math.hypot(pts[0][0] - rt.x, pts[0][1] - rt.y) < 3) pts.shift();
  if (!pts.length) {
    const base = NODES[destNode];
    pts.push([base[0] + (offset ? offset[0] : 0), base[1] + (offset ? offset[1] : 0)]);
  }
  rt.queue = pts;
  rt.node = null;
  rt.pendingNode = destNode;
  rt.walkPhrase = phraseGo || "";
  rt.arrivePhrase = phraseArrive || "";
  rt.bubble = "";
  rt.stopUntil = 0;
}

function arrive(id, now) {
  const rt = ctl.ag[id];
  rt.node = rt.pendingNode || id;
  rt.pendingNode = null;
  if (rt.node === id) {
    rt.stopUntil = now + 2400 + Math.random() * 2600;
    rt.bubble = "";
  } else {
    rt.stopUntil = now + 4200 + Math.random() * 4200;
    rt.bubble = rt.arrivePhrase || "잠깐 한숨 돌리는 중 ☕";
  }
  rt.arrivePhrase = "";
  rt.walkPhrase = "";
}

// 대표 순찰: 팀원 책상을 더 자주 돌아보고, 나머지는 라운지·복도·창가 쪽 스팟을 돈다.
function pickCeoRoam(id, now) {
  const rt = ctl.ag[id];
  const others = ISO_ORDER.filter((x) => ctl.ag[x] && ctl.ag[x].exists);
  if (others.length && Math.random() < 0.55) {
    const who = others[Math.floor(Math.random() * others.length)];
    const offset = VISIT_OFFSET[who] || [40, 12];
    const label = ISO_LAYOUT[who].label;
    goTo(id, who, offset, `👀 ${label} 책상 순찰 중`, `${label}, 잘하고 있나? 👏`);
    return;
  }
  const prefs = (ROAM_PREFS.ceo || ["sofa", "table", "mid"]).filter((k) => k !== rt.node);
  const dest = prefs.length ? prefs[Math.floor(Math.random() * prefs.length)] : "sofa";
  const spot = CEO_SPOTS[dest] || CEO_SPOTS.sofa;
  const line = spot.arrive[Math.floor(Math.random() * spot.arrive.length)];
  goTo(id, dest, null, spot.go, line);
}

function pickRoam(id, now) {
  const rt = ctl.ag[id];
  const prefs = (ROAM_PREFS[id] || ["cooler", "table", "mid"]).filter((k) => k !== rt.node);
  const others = ISO_ORDER.filter((x) => x !== id && ctl.ag[x] && ctl.ag[x].exists && x !== rt.node);
  if (others.length && Math.random() < 0.3) {
    const who = others[Math.floor(Math.random() * others.length)];
    const offset = VISIT_OFFSET[who] || [40, 12];
    const label = ISO_LAYOUT[who].label;
    goTo(id, who, offset, `💬 ${label} 자리로`, `💬 ${label}랑 수다 타임`);
    return;
  }
  const dest = prefs.length ? prefs[Math.floor(Math.random() * prefs.length)] : "cooler";
  const spot = SPOTS[dest] || SPOTS.cooler;
  const line = spot.arrive[Math.floor(Math.random() * spot.arrive.length)];
  goTo(id, dest, null, spot.go, line);
}

function workLine(id, now) {
  const lines = ISO_LAYOUT[id].workLines;
  const slot = Math.floor(now / 14000);
  const seed = id.split("").reduce((n, c) => n + c.charCodeAt(0), 0);
  return lines[(slot + seed) % lines.length];
}

function tick(now) {
  const root = ctl.root;
  if (!root || !root.isConnected) {
    ctl.raf = 0;
    ctl.lastT = 0;
    return;
  }
  ctl.raf = requestAnimationFrame(tick);
  const dt = ctl.lastT ? Math.min(0.05, (now - ctl.lastT) / 1000) : 0.016;
  ctl.lastT = now;

  const W = root.clientWidth || ISO_W;
  const k = W / ISO_W;
  // 작은 화면에서는 조금 빠르게 걸어 체감 속도를 맞춘다
  const speed = WALK_SPEED * Math.max(1, Math.min(2.2, ISO_W / W));

  let walking = 0;

  for (const id of ISO_STAGE_ORDER) {
    const rt = ctl.ag[id];
    const el = ctl.els[id];
    if (!rt || !el) continue;
    if (!rt.exists) {
      if (el.el.style.display !== "none") el.el.style.display = "none";
      continue;
    }
    if (el.el.style.display === "none") el.el.style.display = "";

    const wantFocus = ctl.focus || !ctl.roam;
    const deskBound = rt.deskBound || wantFocus;

    // 1) 인수인계 등 강제 방문
    if (rt.force) {
      if (now > rt.force.until) {
        rt.force = null;
      } else if (!rt.queue.length && rt.node !== rt.force.node) {
        goTo(id, rt.force.node, rt.force.offset, rt.force.phraseGo, rt.force.phraseArrive);
      }
    }

    // 2) 목적지 결정
    if (!rt.force && !rt.queue.length) {
      if (deskBound) {
        if (rt.node !== id) goTo(id, id, null, "", "");
      } else if (now >= rt.stopUntil) {
        if (rt.isCEO) {
          // 대표는 대표 자리(라운지 소파)에서 조금 더 오래 쉬다가 천천히 순찰을 나선다
          if (rt.node === id) {
            if (Math.random() < 0.45) pickCeoRoam(id, now);
            else rt.stopUntil = now + 5000 + Math.random() * 5000;
          } else if (Math.random() < 0.35) {
            goTo(id, id, null, "", "");
          } else {
            pickCeoRoam(id, now);
          }
        } else if (rt.node === id) {
          // 책상에서 쉬다가 62% 확률로 자리 이탈
          if (Math.random() < 0.62) {
            pickRoam(id, now);
          } else {
            rt.stopUntil = now + 3200 + Math.random() * 4200;
            rt.bubble = REST_LINES[Math.floor(Math.random() * REST_LINES.length)];
          }
        } else {
          // 스팟·동료 자리에서 42% 확률로 자기 자리 복귀, 나머지는 다른 곳으로
          if (Math.random() < 0.42) goTo(id, id, null, "", "");
          else pickRoam(id, now);
        }
      }
    }

    // 3) 걷기
    if (rt.queue.length) {
      const [tx, ty] = rt.queue[0];
      const dx = tx - rt.x;
      const dy = ty - rt.y;
      const dist = Math.hypot(dx, dy);
      const step = speed * (rt.isCEO ? 0.72 : 1) * dt; // 대표는 천천히 순찰
      if (dist <= step) {
        rt.x = tx;
        rt.y = ty;
        rt.queue.shift();
        if (!rt.queue.length) arrive(id, now);
      } else {
        rt.x += (dx / dist) * step;
        rt.y += (dy / dist) * step;
        if (Math.abs(dx) > 1.2) rt.facing = dx >= 0 ? 1 : -1;
      }
    }

    if (rt.queue.length) walking += 1;
    applyDom(id, el, rt, k, now);
  }

  // 상태바의 '이동 중' 숫자 · '👑 대표 순찰 중/대표 자리' 표시 (0.3초에 한 번만)
  if (now - ctl.lastStatusPaint > 300) {
    ctl.lastStatusPaint = now;
    if (walking !== ctl.lastWalkCount) {
      ctl.lastWalkCount = walking;
      const wc = document.getElementById("isoWalkCount");
      if (wc) wc.textContent = String(walking);
    }
    const ceoTag = document.getElementById("isoCeoState");
    if (ceoTag) {
      const label = (ctl.focus || !ctl.roam) ? "대기 중" : "순찰 중";
      const b = ceoTag.querySelector("b");
      if (b && b.textContent !== label) b.textContent = label;
    }
  }
}

/* -------------------- DOM 반영 -------------------- */
function computeView(id, rt, now) {
  const walking = rt.queue.length > 0;
  const wantFocus = ctl.focus || !ctl.roam;
  const deskBound = rt.deskBound || wantFocus;
  let state = "idle";
  let bubble = "";

  if (rt.isCEO) {
    // 대표(갑옷씨): 걷는 중이면 순찰 멘트, 자리(라운지 소파)에 있으면 승인 건수·1·1·1 멘트
    const seatMode = (ctl.focus || !ctl.roam) ? "focus" : "roam";
    if (walking) {
      state = "walk";
      bubble = rt.walkPhrase || (seatMode === "focus" ? "대표 자리로 복귀 🛋️" : "순찰 나가는 길 🚶");
    } else if (rt.node === CEO_ID) {
      state = "idle";
      bubble = ceoLines(now, seatMode);
    } else {
      state = "rest";
      bubble = now < rt.stopUntil ? (rt.bubble || ceoLines(now, "roam")) : "";
    }
    if (rt.bubbleOverride && now < rt.bubbleOverride.until) {
      bubble = rt.bubbleOverride.text;
      if (state !== "walk") state = "cheer";
    }
    return { state, bubble };
  }

  if (rt.off) {
    state = "off";
    bubble = "퇴근 중";
  } else if (walking) {
    state = "walk";
    bubble = rt.walkPhrase || "";
  } else if (rt.node === id) {
    if (deskBound) {
      state = "work";
      bubble = workLine(id, now);
    } else {
      state = "idle";
      bubble = (rt.bubble && now < rt.stopUntil) ? rt.bubble : "";
    }
  } else {
    state = "rest";
    bubble = now < rt.stopUntil ? (rt.bubble || "") : "";
  }

  if (rt.bubbleOverride && now < rt.bubbleOverride.until) {
    bubble = rt.bubbleOverride.text;
    if (state !== "walk") state = "cheer";
  }
  return { state, bubble };
}

function applyDom(id, el, rt, k, now) {
  const tr = `translate3d(${(rt.x * k).toFixed(2)}px, ${(rt.y * k).toFixed(2)}px, 0) translate(-50%, -100%)`;
  if (el._tr !== tr) {
    el.el.style.transform = tr;
    el._tr = tr;
  }
  const z = String(Math.round(rt.y));
  if (el._z !== z) {
    el.el.style.zIndex = z;
    el._z = z;
  }
  const flip = rt.facing < 0 ? -1 : 1;
  if (el._flip !== flip) {
    el.el.style.setProperty("--flip", String(flip));
    el._flip = flip;
  }

  const { state, bubble } = computeView(id, rt, now);
  if (el._state !== state) {
    el.el.dataset.state = state;
    el._state = state;
  }
  if (el._bubble !== bubble) {
    el._bubble = bubble;
    if (el.bubble) {
      el.bubble.textContent = bubble;
      el.bubble.classList.toggle("is-show", !!bubble);
    }
  }
}

function paintNow() {
  const root = ctl.root;
  if (!root) return;
  const k = (root.clientWidth || ISO_W) / ISO_W;
  const now = performance.now();
  for (const id of ISO_STAGE_ORDER) {
    const rt = ctl.ag[id];
    const el = ctl.els[id];
    if (!rt || !el) continue;
    if (!rt.exists) {
      el.el.style.display = "none";
      continue;
    }
    applyDom(id, el, rt, k, now);
  }
}
