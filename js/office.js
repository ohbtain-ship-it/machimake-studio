// =========================================================
// Machimake Studio v3 — 한방에 출근현황 오피스 뷰
// 7명 전원의 출근 상태·부하·지금 하는 일을 첫 화면 한 판에 모은다.
// =========================================================

import { STUDIO_ROOMS } from "./config.js?v=23";
import { ISO_LAYOUT, ISO_ORDER, CEO_ID } from "./isoffice.js?v=23";
import {
  agentLoad,
  agentsBySlack,
  dailyStats,
  viralLatest,
  eventStats,
  conversationStats,
  fmtClock
} from "./metrics.js?v=23";

const SHIFT_LABEL = {
  working: "출근 · 작업중",
  done: "완료",
  idle: "대기중"
};

const SHIFT_SHORT = {
  working: "작업중",
  done: "완료",
  idle: "대기중"
};

const ROUTINE_STATUS = {
  working: { label: "진행 중", tone: "working" },
  todo: { label: "대기", tone: "idle" },
  idle: { label: "준비", tone: "idle" },
  done: { label: "완료", tone: "done" }
};

function routineRows(routines, agents, esc) {
  const items = Object.entries((routines && routines.items) || {});
  if (!items.length) return `<div class="board-empty">루틴이 아직 없어요.</div>`;
  return items.map(([id, r]) => {
    const owner = agents.find((a) => a.id === r.ownerId);
    const st = ROUTINE_STATUS[r.status] || ROUTINE_STATUS.todo;
    return `
      <li class="routine-row" data-routine="${esc(id)}">
        <span class="routine-icon" aria-hidden="true">${esc(r.icon || "•")}</span>
        <span class="routine-body">
          <b>${esc(r.label || id)}</b>
          <small>${esc(r.time || "")}${owner ? ` · ${esc(owner.name)}` : ""}</small>
        </span>
        <span class="status-chip ${st.tone}"><i class="status-dot"></i>${esc(st.label)}</span>
      </li>`;
  }).join("");
}

export function viewOffice(S, H) {
  const esc = H.esc;
  const agents = H.agentsSorted();
  const onShift = agents.filter((a) => (a.shift || "on") !== "off");
  const tasks = S.tasks || {};
  const loadOf = (a) => agentLoad(a, tasks, S.routines);

  const loads = {};
  agents.forEach((a) => { loads[a.id] = loadOf(a); });
  const totalPoints = agents.reduce((n, a) => n + loads[a.id].points, 0);
  const totalLimit = agents.reduce((n, a) => n + loads[a.id].limit, 0);
  const totalPct = totalLimit ? Math.round((totalPoints / totalLimit) * 100) : 0;
  const busiest = agentsBySlack(agents, tasks, S.routines).slice(-1)[0];
  const daily = dailyStats(S.daily);
  const viral = viralLatest(S.viral);
  const ev = eventStats(tasks);
  const conv = conversationStats(S.messages);

  const counts = { working: 0, done: 0, idle: 0 };
  onShift.forEach((a) => { counts[[ "working", "done", "idle" ].includes(a.status) ? a.status : "idle"] += 1; });
  const offCount = agents.length - onShift.length;

  const reviewCount = Object.values(tasks).filter((t) => t && t.status === "review").length;

  // 아이소메트릭 스테이지용 7명 캐릭터 (좌표·이름표·걷기 로직은 isoffice.js)
  const isoAgents = ISO_ORDER.map((id) => {
    const L = ISO_LAYOUT[id];
    const a = agents.find((x) => x.id === id);
    const st = a && ["working", "done", "idle"].includes(a.status) ? a.status : "idle";
    return `
      <button type="button" class="iso-agent" data-action="open-agent" data-id="${esc(id)}" data-iso="${esc(id)}"
        data-state="${st === "working" ? "work" : "idle"}"
        style="--c:${esc((a && a.color) || L.color)};--flip:1"
        aria-label="${esc(L.label)} — ${esc(a ? (a.role || "팀원") : "팀원")} 상세 보기">
        <span class="iso-bubble" data-iso-bubble></span>
        <span class="iso-pill"><i aria-hidden="true"></i>${esc(L.label)}</span>
        <span class="iso-figure"><img class="iso-sprite" src="assets/chars/${L.asset}.png" alt="" draggable="false" /></span>
        <span class="iso-shadow" aria-hidden="true"></span>
      </button>`;
  }).join("");

  // 스테이지 속 대표(오준영 · 갑옷씨) — AI 팀원과 달리 클릭하면 대표실('내 차례')로 이동
  const ceoL = ISO_LAYOUT[CEO_ID];
  const ceoHtml = `
      <button type="button" class="iso-agent iso-ceo" data-action="switch-tab" data-tab="ceo" data-iso="${esc(CEO_ID)}"
        data-state="idle"
        style="--c:${esc(ceoL.color)};--flip:1"
        aria-label="👑 대표 오준영 — 대표실 내 차례 열기"
        title="👑 대표실 · 내 차례 열기">
        <span class="iso-bubble" data-iso-bubble></span>
        <span class="iso-pill"><i aria-hidden="true"></i>${esc(ceoL.label)}</span>
        <span class="iso-figure"><img class="iso-sprite" src="assets/chars/${esc(ceoL.asset)}.png" alt="" draggable="false" /></span>
        <span class="iso-shadow" aria-hidden="true"></span>
      </button>`;

  // 라이브 스테이지·상태 바 바로 아래: 7명이 지금 하는 일을 한 사람씩 카드로 구분 표기
  const isoCards = ISO_ORDER.map((id) => {
    const L = ISO_LAYOUT[id];
    const a = agents.find((x) => x.id === id) || null;
    const load = loads[id] || (a ? agentLoad(a, tasks, S.routines) : { pct: 0, points: 0, limit: 10, level: "ok", openCount: 0, open: [] });
    const st = a && ["working", "done", "idle"].includes(a.status) ? a.status : "idle";
    const off = !a || (a.shift || "on") === "off";
    const rev = Object.values(tasks).filter((t) => t && t.assigneeId === id && t.status === "review").length;
    const open = load.open || [];
    const focus = open.find((t) => t.status === "in_progress") || open.find((t) => t.status === "review") || open[0] || null;
    const taskText = off
      ? "퇴근했어요 🌙"
      : (a && (a.currentTask || (focus && focus.title) || a.speech)) || "다음 일을 기다리는 중";
    const badge = off
      ? { label: "퇴근", tone: "idle" }
      : st === "working"
        ? { label: "작업중", tone: "working" }
        : rev > 0
          ? { label: "검토", tone: "review" }
          : { label: "대기", tone: "idle" };
    const role = a && a.role ? a.role : "팀원";
    return `
      <button type="button" class="iso-card is-${esc(badge.tone)} level-${esc(load.level)}" data-action="open-agent" data-id="${esc(id)}" data-card="${esc(id)}"
        style="--c:${esc(L.color)}"
        aria-label="${esc(L.label)} — ${esc(role)} · ${esc(badge.label)} · 부하 ${load.pct}% 상세 보기">
        <span class="iso-card-top">
          <span class="iso-card-ico"><img src="assets/chars/${esc(L.asset)}.png" alt="" draggable="false" /></span>
          <span class="iso-card-id">
            <b class="iso-card-name">${esc(L.label)}</b>
            <small class="iso-card-role">${esc(role)}</small>
          </span>
          <span class="iso-card-badge ${esc(badge.tone)}"><i aria-hidden="true"></i>${esc(badge.label)}</span>
        </span>
        <span class="iso-card-task"><span class="iso-card-task-ico" aria-hidden="true">🖊</span> ${esc(taskText)}</span>
        <span class="iso-card-load">
          <span class="iso-card-gauge"><i style="width:${Math.min(100, load.pct)}%"></i></span>
          <span class="iso-card-loadtext">부하 <b>${load.pct}%</b> <em>${load.points}/${load.limit}</em>${load.openCount ? ` · 일 ${load.openCount}건` : ""}${rev > 0 ? ` · 검토 ${rev}` : ""}</span>
        </span>
      </button>`;
  }).join("");

  const lastHandoffs = conv.list.filter((m) => m.toId || m.kind === "handoff").slice(-2).reverse();

  return `
    <section class="shift-hero iso-hero">
      <div class="shift-hero-text">
        <h2>🏢 한방에 출근현황</h2>
        <p class="shift-sub">${esc(H.todayLabel())} · 실시간 아이소메트릭 오피스 · 대표 + AI ${onShift.length}/${agents.length}명 출근${offCount ? ` (${offCount}명 퇴근)` : ""} · 캐릭터를 누르면 상세 (👑 대표는 대표실)</p>
      </div>
      <div class="shift-hero-stats">
        <span class="ss working"><b>${counts.working}</b><i>작업중</i></span>
        <span class="ss done"><b>${counts.done}</b><i>완료</i></span>
        <span class="ss idle"><b>${counts.idle}</b><i>대기</i></span>
        <span class="ss"><b>${daily.done}/${daily.total}</b><i>1·1·1</i></span>
        <span class="ss ceo"><b>${H.ceoCount()}</b><i>대표 확인</i></span>
      </div>
    </section>

    <div class="iso-stage" id="isoStage" role="group" aria-label="마치마케 스튜디오 아이소메트릭 오피스">
      <img class="iso-bg" src="assets/office-bg.png?v=23" alt="마치마케 스튜디오 아이소메트릭 사무실" draggable="false" />
      <div class="iso-world" id="isoWorld">${isoAgents}${ceoHtml}</div>
      <span class="iso-live" aria-hidden="true"><i></i>LIVE</span>
      <div class="iso-controls" role="group" aria-label="오피스 이동 제어">
        <button type="button" class="iso-ctl" data-iso-ctl="focus" aria-pressed="false"><span aria-hidden="true">🎯</span> 전원 자리로 <b>OFF</b></button>
        <button type="button" class="iso-ctl is-on" data-iso-ctl="roam" aria-pressed="true"><span aria-hidden="true">🚶</span> 자유 이동 <b>ON</b></button>
      </div>
    </div>

    <div class="iso-statusbar" aria-label="오피스 현황">
      <div class="iso-sb-left">
        <span class="iso-sb-chip working"><i></i>작업중 <b>${counts.working}</b></span>
        <span class="iso-sb-chip review"><i></i>검토 대기 <b>${reviewCount}</b></span>
        <span class="iso-sb-chip done"><i></i>완료 <b>${counts.done}</b></span>
        <span class="iso-sb-chip idle"><i></i>대기 <b>${counts.idle}</b></span>
        <span class="iso-sb-chip walk"><span aria-hidden="true">🚶</span> 이동 중 <b id="isoWalkCount">0</b></span>
        <span class="iso-sb-chip ceo" id="isoCeoState"><span aria-hidden="true">👑</span> 대표 <b>순찰 중</b></span>
      </div>
      <div class="iso-sb-right">
        <span class="iso-sb-load">팀 부하 <b>${totalPct}%</b><span class="iso-sb-bar"><i style="width:${totalPct}%"></i></span><em>${totalPoints}/${totalLimit}</em></span>
        <span class="iso-sb-note">${busiest ? `가장 바쁜 사람 <b>${esc(busiest.agent.name)}</b> ${busiest.load.pct}%` : ""}</span>
      </div>
    </div>

    <section class="iso-team" aria-label="팀원별 지금 하는 일">
      <header class="iso-team-head">
        <h3>👥 팀원별 지금 하는 일</h3>
        <span class="iso-team-sub">AI ${ISO_ORDER.length}명 실시간 · 카드를 누르면 상세</span>
      </header>
      <div class="iso-cards">${isoCards}</div>
    </section>

    <div class="office-bottom">
      <section class="mini-card">
        <h3>🎯 오늘의 1·1·1</h3>
        <div class="mini-chips">
          ${daily.rows.map((r) => `<span class="mini-chip tone-${r.meta.tone}">${r.icon} ${esc(r.label)} <b>${esc(r.meta.label)}</b></span>`).join("")}
        </div>
        <button type="button" class="mini-more" data-action="switch-tab" data-tab="daily">발행 현황 보기 →</button>
      </section>
      <section class="mini-card">
        <h3>📊 바이럴 분석</h3>
        <p class="mini-line">${viral.report ? esc(String(viral.report.title || "").slice(0, 64)) : "오늘 리포트 없음"}</p>
        <div class="mini-chips">
          ${(viral.report && viral.report.keywords ? viral.report.keywords.slice(0, 4) : []).map((k) => `<span class="mini-chip">#${esc(k)}</span>`).join("")}
        </div>
        <button type="button" class="mini-more" data-action="switch-tab" data-tab="viral">리포트 보기 →</button>
      </section>
      <section class="mini-card">
        <h3>💬 팀 간 인수인계</h3>
        ${lastHandoffs.length ? lastHandoffs.map((m) => `
          <p class="mini-line"><b>${esc(m.senderName || m.senderId)}</b> → <b>${esc(m.toName || m.toId)}</b>
            <span class="muted small">${esc(fmtClock(m.timestamp))}</span><br>
            <span class="clamp2">${esc(String(m.text || "").split("\n")[0])}</span></p>`).join("")
          : `<p class="mini-line muted">오늘 인수인계 대화가 아직 없어요.</p>`}
        <button type="button" class="mini-more" data-action="switch-tab" data-tab="team">팀 부하·대화 보기 →</button>
      </section>
    </div>

    <section class="board-card" style="--room-color:${STUDIO_ROOMS.events.color}">
      <header class="board-card-head">
        <span aria-hidden="true">🎁</span>
        <b>체험단 · 이벤트 · 데일리 참여</b>
        <span class="board-metric"><b>${ev.counts.waiting}</b> 응모 대기</span>
        <span class="board-metric"><b>${ev.counts.applied}</b> 응모 완료</span>
        <span class="board-metric"><b>${ev.counts.won}</b> 당첨</span>
        <button type="button" class="btn btn-ghost btn-sm" data-action="switch-tab" data-tab="events">현황 보기 →</button>
      </header>
      <ul class="routine-list board-routines">${routineRows(S.routines, agents, esc)}</ul>
    </section>
  `;
}

/* -------------------- 에이전트 상세(모달 본문) -------------------- */
export function agentDetailHtml(agent, S, H) {
  const esc = H.esc;
  const load = agentLoad(agent, S.tasks || {}, S.routines);
  const tasks = load.open;
  const msgs = Object.entries(S.messages || {})
    .map(([id, m]) => ({ id, ...(m || {}) }))
    .filter((m) => m.senderId === agent.id || m.toId === agent.id)
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
    .slice(0, 4);
  const rooms = STUDIO_ROOMS[agent.room || "ceo"] || STUDIO_ROOMS.ceo;

  const taskRows = tasks.length
    ? tasks.map((t) => `
      <li class="ad-task">
        <span class="status-chip ${t.status === "review" ? "review" : t.status === "in_progress" ? "working" : "idle"}">${esc(H.taskStatusLabel(t.status))}</span>
        <span class="ad-task-body"><b>${esc(t.title || "(제목 없음)")}</b>
          <small>${esc(t.category || "")}${t.needsCeo && t.status !== "done" ? " · 👑 대표 확인 대기" : ""}</small></span>
      </li>`).join("")
    : `<li class="ad-empty">지금 맡은 일이 없어요.</li>`;

  const msgRows = msgs.length
    ? msgs.map((m) => `
      <li class="ad-msg">
        <span class="ad-msg-time">${esc(fmtClock(m.timestamp))}</span>
        <span class="ad-msg-text">${m.toId === agent.id && m.senderId !== agent.id ? `<em>${esc(m.senderName || m.senderId)} →</em> ` : ""}${esc(String(m.text || "").split("\n")[0])}</span>
      </li>`).join("")
    : `<li class="ad-empty">대화 기록이 없어요.</li>`;

  const routineRowsHtml = load.ownedRoutines.length
    ? load.ownedRoutines.map((r) => `<span class="mini-chip">${esc(r.icon || "•")} ${esc(r.label)}</span>`).join("")
    : `<span class="muted small">맡은 루틴 없음</span>`;

  return `
    <div class="ad-head">
      <div class="ad-figure">${H.avatar(agent)}</div>
      <div>
        <h3 class="ad-name">${esc(agent.name || agent.id)}</h3>
        <p class="ad-role">${esc(agent.role || "")} · ${esc(rooms.name)}</p>
        <p class="ad-status"><span class="status-chip ${agent.status === "working" ? "working" : agent.status === "done" ? "done" : "idle"}"><i class="status-dot"></i>${esc((SHIFT_LABEL[agent.status] || SHIFT_LABEL.idle))}</span>
          <span class="muted small">${esc(agent.speech || agent.currentTask || "")}</span></p>
      </div>
    </div>

    <div class="ad-load">
      <div class="ad-load-head"><b>오늘 부하</b><span>${load.points}/${load.limit} · ${load.pct}%</span></div>
      <div class="load-bar level-${load.level}"><span style="width:${Math.min(100, load.pct)}%"></span></div>
      <p class="muted small">열린 업무 ${load.openCount}건 + 맡은 루틴 ${load.ownedRoutines.length}건</p>
    </div>

    <h4 class="ad-h4">맡은 루틴</h4>
    <div class="mini-chips">${routineRowsHtml}</div>

    <h4 class="ad-h4">지금 맡은 일 <span class="muted small">${tasks.length}건</span></h4>
    <ul class="ad-list">${taskRows}</ul>

    <h4 class="ad-h4">최근 대화</h4>
    <ul class="ad-list">${msgRows}</ul>

    <div class="ad-actions">
      <button type="button" class="btn btn-primary btn-sm" data-action="assign-to-agent" data-id="${esc(agent.id)}">+ 이 AI에게 일 맡기기</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="switch-tab" data-tab="chat">사내 채팅에서 보기</button>
    </div>
  `;
}
