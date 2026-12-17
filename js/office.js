// =========================================================
// Machimake Studio — 출근 캐릭터 오피스 뷰
// =========================================================

import { STUDIO_ROOMS, ROOM_ORDER, AGENT_STATUS } from "./config.js?v=4";
import { deskCard } from "./characters.js?v=4";
import {
  agentLoad,
  agentsBySlack,
  dailyStats,
  viralLatest,
  eventStats,
  conversationStats,
  fmtClock,
  isTodayTs
} from "./metrics.js?v=4";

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
  const loads = {};
  agents.forEach((a) => { loads[a.id] = agentLoad(a, tasks, S.routines); });
  const totalPoints = agents.reduce((n, a) => n + loads[a.id].points, 0);
  const totalLimit = agents.reduce((n, a) => n + loads[a.id].limit, 0);
  const busiest = agentsBySlack(agents, tasks, S.routines).slice(-1)[0];
  const daily = dailyStats(S.daily);
  const viral = viralLatest(S.viral);
  const ev = eventStats(tasks);
  const conv = conversationStats(S.messages);

  const zoneCards = ROOM_ORDER.map((roomId) => {
    const room = STUDIO_ROOMS[roomId];
    const roomAgents = agents.filter((a) => (a.room || "ceo") === roomId);
    const roomTasks = Object.entries(tasks)
      .map(([id, t]) => ({ id, ...(t || {}) }))
      .filter((t) => t.department === roomId);
    const openCount = roomTasks.filter((t) => t.status !== "done").length;
    const ceoTurn = roomTasks.filter((t) => t.needsCeo && t.status !== "done").length;
    const roomLoad = roomAgents.reduce((n, a) => n + loads[a.id].points, 0);

    const desks = roomAgents.length
      ? roomAgents.map((a) => deskCard(a, {
          eid: esc,
          roomColor: room.color,
          statusLabel: (AGENT_STATUS[a.status] && AGENT_STATUS[a.status].label) || a.statusLabel || "대기",
          load: loads[a.id],
          openCount: loads[a.id].openCount
        })).join("")
      : "";

    const board = roomId === "events" ? `
      <div class="zone-board">
        <div class="board-title">🎁 체험단 · 이벤트 · 데일리 참여</div>
        <ul class="routine-list">${routineRows(S.routines, agents, esc)}</ul>
        <div class="board-foot">
          <span class="board-metric"><b>${ev.counts.waiting}</b> 응모 대기</span>
          <span class="board-metric"><b>${ev.counts.applied}</b> 응모 완료</span>
          <span class="board-metric"><b>${ev.counts.won}</b> 당첨</span>
          <button type="button" class="btn btn-ghost btn-sm" data-action="switch-tab" data-tab="events">현황 보기 →</button>
        </div>
      </div>` : "";

    return `
      <article class="office-zone zone-${roomId}" style="--room-color:${room.color}">
        <header class="zone-head">
          <span class="zone-icon" aria-hidden="true">${room.icon}</span>
          <span class="zone-name">${esc(room.name)}</span>
          <span class="zone-meta">${openCount ? `업무 ${openCount}` : "업무 없음"}${ceoTurn ? ` · 👑 ${ceoTurn}` : ""}${roomAgents.length ? ` · 부하 ${roomLoad}` : ""}</span>
          ${roomAgents.length === 0 ? `<span class="zone-empty-tag">보드 운영</span>` : ""}
        </header>
        <div class="zone-body ${desks ? "" : "no-desk"}">
          ${desks}
          ${board}
        </div>
      </article>`;
  }).join("");

  const lastHandoffs = conv.list.filter((m) => m.toId || m.kind === "handoff").slice(-2).reverse();

  return `
    <section class="office-hero">
      <div class="office-hero-main">
        <h2>🏢 오늘의 출근 현황</h2>
        <p class="office-sub">${esc(H.todayLabel())} · ${onShift.length}/${agents.length}명 출근 · 캐릭터를 누르면 담당 업무·대화·부하가 보여요</p>
      </div>
      <div class="office-hero-stats">
        <div class="oh-stat"><b>${onShift.length}/${agents.length}</b><span>출근</span></div>
        <div class="oh-stat"><b>${daily.done}/${daily.total}</b><span>1·1·1 발행</span></div>
        <div class="oh-stat"><b>${H.ceoCount()}</b><span>대표 확인</span></div>
        <div class="oh-stat"><b>${conv.todayCount}</b><span>오늘 대화</span></div>
      </div>
    </section>

    <div class="office-load-strip">
      <div class="load-strip-label">
        <b>팀 부하 ${totalPoints}/${totalLimit}</b>
        <span>${busiest ? `가장 바쁜 사람 ${esc(busiest.agent.name)} ${busiest.load.pct}%` : ""}</span>
      </div>
      <div class="load-strip-bar"><span style="width:${totalLimit ? Math.round(totalPoints / totalLimit * 100) : 0}%"></span></div>
      <div class="load-legend">
        <span class="lg ok">여유</span><span class="lg warn">주의</span><span class="lg over">과부하</span>
      </div>
    </div>

    <div class="office-floor">${zoneCards}</div>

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
        <p class="ad-status"><span class="status-chip ${agent.status === "working" ? "working" : agent.status === "done" ? "done" : "idle"}"><i class="status-dot"></i>${esc((AGENT_STATUS[agent.status] || AGENT_STATUS.idle).label)}</span>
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
