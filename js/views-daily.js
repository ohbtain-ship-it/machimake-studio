// =========================================================
// Machimake Studio — 오늘의 1·1·1 / 바이럴 리포트 / 팀 부하·대화 / 체험단·이벤트
// =========================================================

import { STUDIO_ROOMS } from "./config.js?v=22";
import {
  agentLoad,
  agentsBySlack,
  dailyStats,
  dailySchedule,
  viralList,
  viralLatest,
  eventStats,
  conversationStats,
  ACCOUNT_STATUS,
  CHANNEL_STATUS,
  fmtClock,
  isTodayTs
} from "./metrics.js?v=22";

/* 매일 자동 스케줄 — 완료/발행 시각을 KST HH:MM 으로 표기 (ms 숫자·ISO 문자열 모두 허용) */
function kstClock(v) {
  if (v == null || v === "") return "";
  const d = new Date(v);
  if (isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false
    }).format(d);
  } catch (e) { return ""; }
}

const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];
function weekdayKo(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
  if (!m) return "";
  return WEEKDAY_KO[new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getDay()];
}

const EVENT_STATUS_LABEL = {
  waiting: { label: "응모 대기", icon: "⏳" },
  applied: { label: "응모 완료", icon: "📨" },
  won: { label: "당첨", icon: "🎉" }
};

/* ============================== 오늘의 1·1·1 ============================== */
export function viewDaily(S, H) {
  const esc = H.esc;
  const d = dailyStats(S.daily);
  const agents = H.agentsSorted();
  const viral = viralLatest(S.viral);
  const sched = dailySchedule(S.daily, d.key);
  const wd = weekdayKo(sched.key);

  const schedRows = sched.slots.map((s, i) => {
    const links = (s.links || []).map((l) => {
      const at = l.at ? kstClock(l.at) : "";
      return `<a class="sched-link" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}${at ? `<small>${esc(at)}</small>` : ""}</a>`;
    }).join("");
    const doneAt = s.completedAt ? kstClock(s.completedAt) : "";
    return `
      <li class="sched-row tone-${esc(s.meta.tone)}">
        <span class="sched-node" aria-hidden="true">${s.status === "done" ? "✓" : esc(String(i + 1))}</span>
        <div class="sched-main">
          <div class="sched-top">
            <span class="sched-time">${esc(s.time)}</span>
            ${s.id === "upload" ? `<span class="sched-when">${esc(s.timeNote || "")}</span>` : ""}
            <span class="sched-chip ${esc(s.meta.tone)}">${esc(s.meta.icon)} ${esc(s.meta.label)}${doneAt ? ` · ${esc(doneAt)}` : ""}</span>
          </div>
          <b class="sched-title">${esc(s.title)}</b>
          ${s.note ? `<p class="sched-note">${esc(s.note)}</p>` : ""}
          ${links ? `<div class="sched-links">${links}</div>` : ""}
        </div>
      </li>`;
  }).join("");

  const cards = d.rows.map((r) => {
    const owner = agents.find((a) => a.id === r.ownerId);
    const st = r.status;
    const actions = [];
    if (st === "review") {
      actions.push(`<button type="button" class="btn btn-mint btn-sm" data-action="daily-approve" data-channel="${esc(r.id)}">✅ 발행 승인</button>`);
      actions.push(`<button type="button" class="btn btn-ghost btn-sm" data-action="daily-hold" data-channel="${esc(r.id)}">⏸ 보류</button>`);
    } else if (st === "approved") {
      actions.push(`<span class="chip chip-mint">✅ 발행 승인됨 — 발행만 남음</span>`);
    } else if (st === "todo" || st === "hold") {
      actions.push(`<button type="button" class="btn btn-primary btn-sm" data-action="daily-request" data-channel="${esc(r.id)}">▶ 제작 시작</button>`);
    }
    if (r.taskId) {
      actions.push(`<button type="button" class="btn btn-ghost btn-sm" data-action="open-task" data-id="${esc(r.taskId)}">📄 최종본 보기</button>`);
    }
    if (r.url) {
      actions.push(`<a class="btn btn-ghost btn-sm" href="${esc(r.url)}" target="_blank" rel="noopener">🔗 발행물 열기</a>`);
    }

    return `
      <article class="day-card tone-${r.meta.tone}">
        <header class="day-head">
          <span class="day-icon" aria-hidden="true">${r.icon}</span>
          <div class="day-title">
            <b>${esc(r.label)}</b>
            <small>${esc(r.hint || "")}</small>
          </div>
          <span class="status-chip ${r.meta.tone === "done" ? "done" : r.meta.tone === "review" ? "review" : r.meta.tone === "working" ? "working" : r.meta.tone === "hold" ? "hold" : "idle"}">
            <i class="status-dot"></i>${esc(r.meta.label)}
          </span>
        </header>
        <h3 class="day-name">${esc(r.title || "아직 안건이 없어요")}</h3>
        ${r.account ? `<p class="day-account">${esc(r.account)}</p>` : ""}
        ${r.note ? `<p class="day-note">${esc(r.note)}</p>` : ""}
        ${r.next ? `<p class="day-next">다음 → ${esc(r.next)}</p>` : ""}
        ${r.viralBasis ? `<p class="day-basis">📊 근거: ${esc(r.viralBasis)}</p>` : ""}
        <footer class="day-foot">
          ${owner ? `<span class="day-owner">${H.avatar(owner)} ${esc(owner.name)}</span>` : `<span class="muted small">담당 미지정</span>`}
          <span class="day-actions">${actions.join("")}</span>
        </footer>
      </article>`;
  }).join("");

  return `
    <section class="card section-card">
      <div class="section-head">
        <div>
          <h2>🎯 오늘의 1·1·1 <span class="queue-count">${d.done}/${d.total}</span></h2>
          <p class="sub">${esc(d.key)} · 팀이 완성본까지 만들어 <b>대표님은 최종 확인과 발행 결정만</b> 하시면 됩니다.</p>
        </div>
        <div class="section-head-actions">
          <button type="button" class="btn btn-ghost" data-action="switch-tab" data-tab="viral">📊 오늘의 바이럴 근거 보기</button>
        </div>
      </div>

      <div class="day-progress">
        <div class="day-progress-bar"><span style="width:${d.pct}%"></span></div>
        <div class="day-progress-text">
          <b>${d.done}/${d.total} 발행</b>
          <span>${d.review ? `대표 확인 ${d.review}건 · ` : ""}${d.done === d.total ? "오늘 목표 달성 🎉" : "남은 편집은 팀이 이어서 합니다"}</span>
        </div>
      </div>

      <div class="sched-box" aria-label="매일 자동 스케줄 진행 현황">
        <div class="sched-head">
          <h3>⏱ 매일 자동 스케줄 <span class="queue-count">${sched.done}/${sched.total} 완료</span></h3>
          <span class="sched-date">${esc(sched.key)}${wd ? ` (${esc(wd)})` : ""}${sched.isToday ? " · 오늘" : " · 최근 기록"}</span>
        </div>
        <ol class="sched-list">${schedRows}</ol>
      </div>

      <div class="day-grid">${cards}</div>

      <div class="rule-note">
        <b>규칙</b> 매일 인스타 1 · 스레드 1 · 블로그 1. 순서는 <b>바이럴 리포트 → 기획·카피 → 2차 검토 → (필요 시) 5장 PNG → 대표 최종 확인 → 발행 결정</b>.
        ${viral.report ? `오늘의 근거는 <b>${esc(String(viral.report.title || "").slice(0, 40))}</b> 리포트입니다.` : ""}
      </div>
    </section>
  `;
}

/* ============================== 바이럴 리포트 ============================== */
export function viewViral(S, H) {
  const esc = H.esc;
  const { report, id } = viralLatest(S.viral);
  const history = viralList(S.viral).filter((r) => r.id !== id);

  if (!report) {
    return `<section class="card section-card"><div class="empty"><span class="empty-emoji">📊</span>아직 바이럴 리포트가 없어요. 퍼플렉시티가 매일 08:30에 리포트를 올립니다.</div></section>`;
  }

  const metrics = (report.metrics || []).map((m) => `
    <tr class="metric-${esc(m.status || "pending")}">
      <th scope="row">${esc(m.label)}</th>
      <td><b>${esc(m.value)}</b></td>
      <td class="metric-src">${esc(m.source || "")}</td>
      <td><span class="metric-badge ${m.status === "verified" ? "ok" : "pending"}">${m.status === "verified" ? "확인" : "측정 전"}</span></td>
    </tr>`).join("");

  const formats = (report.formats || []).map((f) => `
    <li class="fmt-row">
      <b>${esc(f.name)}</b>
      <p>${esc(f.why || "")}</p>
      <small>근거 · ${esc(f.evidence || "")}</small>
    </li>`).join("");

  const angles = (report.angles || []).map((a) => {
    const ch = { instagram: "📸 인스타", threads: "🧵 스레드", blog: "📝 블로그" }[a.channel] || a.channel;
    return `
      <div class="angle-card">
        <span class="angle-ch">${esc(ch)}</span>
        <b>${esc(a.title || "")}</b>
        <p class="angle-hook">“${esc(a.hook || "")}”</p>
        <small>근거 · ${esc(a.evidence || "")}</small>
      </div>`;
  }).join("");

  return `
    <section class="card section-card viral-card">
      <div class="section-head">
        <div>
          <h2>📊 데일리 바이럴 리포트 <span class="queue-count">${esc(report.date || "")}</span></h2>
          <p class="sub">${esc(report.author || "")}${report.coAuthor ? ` · ${esc(report.coAuthor)}` : ""} · ${esc(report.basis || "")}</p>
        </div>
        <div class="section-head-actions">
          <span class="chip ${report.status === "review" ? "chip-ceo" : "chip-mint"}">${report.status === "review" ? "👑 대표 확인 대기" : "✅ 확인됨"}</span>
        </div>
      </div>

      <h3 class="viral-title">${esc(report.title || "")}</h3>

      <div class="table-wrap">
        <table class="metric-table">
          <caption class="sr-only">오늘의 근거 데이터</caption>
          <thead><tr><th scope="col">항목</th><th scope="col">값</th><th scope="col">출처</th><th scope="col">상태</th></tr></thead>
          <tbody>${metrics}</tbody>
        </table>
      </div>

      <div class="viral-grid">
        <div>
          <h4 class="viral-h4">📍 저장을 부르는 포맷</h4>
          <ul class="fmt-list">${formats}</ul>
        </div>
        <div>
          <h4 class="viral-h4">🔑 오늘의 키워드</h4>
          <div class="mini-chips">${(report.keywords || []).map((k) => `<span class="mini-chip">#${esc(k)}</span>`).join("")}</div>
          <h4 class="viral-h4" style="margin-top:16px">🎯 오늘 만들 3편</h4>
          <div class="angle-list">${angles}</div>
        </div>
      </div>

      <div class="rule-note"><b>제작 규칙</b> ${esc(report.rule || "")}</div>

      ${history.length ? `
        <h4 class="viral-h4">지난 리포트</h4>
        <ul class="viral-history">
          ${history.map((r) => `<li><span>${esc(r.date || "")}</span><b>${esc(r.title || "")}</b></li>`).join("")}
        </ul>` : ""}
    </section>
  `;
}

/* ============================== 팀 부하 · 대화 ============================== */
export function viewTeam(S, H) {
  const esc = H.esc;
  const agents = H.agentsSorted();
  const tasks = S.tasks || {};
  const loads = {};
  agents.forEach((a) => { loads[a.id] = agentLoad(a, tasks, S.routines); });
  const slack = agentsBySlack(agents, tasks, S.routines);
  const spare = slack.filter((x) => x.load.pct <= 60);
  const conv = conversationStats(S.messages);

  const rows = agents.map((a) => {
    const l = loads[a.id];
    const rooms = STUDIO_ROOMS[a.room || "ceo"] || STUDIO_ROOMS.ceo;
    const msgs = conv.list.filter((m) => m.senderId === a.id && isTodayTs(m.timestamp)).length;
    return `
      <tr class="team-row load-${l.level}">
        <td class="team-name">
          ${H.avatar(a)}
          <span><b>${esc(a.name)}</b><small>${esc(rooms.name)} · ${esc(a.role || "")}</small></span>
        </td>
        <td class="team-load">
          <div class="load-bar level-${l.level}"><span style="width:${Math.min(100, l.pct)}%"></span></div>
          <small>${l.points}/${l.limit} · ${l.pct}%${l.level === "over" ? " ⚠️" : ""}</small>
        </td>
        <td class="team-num">${l.openCount}</td>
        <td class="team-num">${l.ownedRoutines.length}</td>
        <td class="team-num">${msgs}</td>
        <td>${l.level === "over" ? `<span class="status-chip hold">과부하</span>` : l.pct <= 60 ? `<span class="status-chip done">여유</span>` : `<span class="status-chip working">적정</span>`}</td>
      </tr>`;
  }).join("");

  /* 피클 더블체크 — 데이터에서 계산 */
  const d = dailyStats(S.daily);
  const viral = viralLatest(S.viral);
  const checks = [
    { ok: !!(viral.report && viral.report.date === d.key), label: "오늘 바이럴 리포트 올라옴" },
    { ok: d.done + d.review > 0, label: "1·1·1 안건이 대표 확인까지 도달" },
    { ok: agents.every((a) => isTodayTs(a.updatedAt)), label: "팀 전원 오늘 상태 업데이트" },
    { ok: conv.handoffCount >= 3, label: `팀 간 인수인계 대화 ${conv.handoffCount}건 (기준 3건)` },
    { ok: H.ceoCount() > 0, label: `대표 확인 대기 ${H.ceoCount()}건 정리됨` }
  ];
  const checkHtml = checks.map((c) => `
    <li class="${c.ok ? "ok" : "no"}"><span class="ck">${c.ok ? "✓" : "·"}</span>${esc(c.label)}</li>`).join("");

  /* 부하 분산 — 가벼운 서칭·정리 업무만 옮긴다. 역할이 다른 업무는 건드리지 않는다. */
  const LIGHT_KEYS = ["서칭", "정리", "탐색", "레퍼런스", "분석", "바이럴", "체험단", "계정"];
  const isLight = (t) => {
    const cat = String(t.category || "");
    const pts = typeof t.points === "number" ? t.points : 2;
    return pts <= 2 && LIGHT_KEYS.some((k) => cat.includes(k));
  };
  const over = agents.filter((a) => loads[a.id].pct >= 85);
  const suggestions = [];
  const errandPlans = [];
  over.forEach((a) => {
    const l = loads[a.id];
    const light = l.open.filter(isLight).sort((x, y) => (x.points || 2) - (y.points || 2))[0];
    const target = spare.find((s) => s.agent.id !== a.id && (s.agent.errandFit || 0) >= 2)
      || spare.find((s) => s.agent.id !== a.id);
    if (!target) return;
    if (light) {
      suggestions.push({
        from: a, task: light, to: target.agent,
        reason: `${a.name} ${l.pct}% (한도 ${l.limit}) → ${target.agent.name} ${target.load.pct}%`
      });
    } else {
      errandPlans.push({ from: a, to: target.agent, pct: l.pct, targetPct: target.load.pct });
    }
  });

  const suggestionHtml = suggestions.length || errandPlans.length
    ? `${suggestions.map((s) => `
      <li class="suggest-row">
        <div class="suggest-body">
          <b>${esc(s.from.name)} → ${esc(s.to.name)}</b>
          <p>${esc(s.task.title || "")}</p>
          <small>${esc(s.reason)} · 가벼운 정리 업무라 옮겨도 됩니다</small>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-action="reassign-task" data-id="${esc(s.task.id)}" data-to="${esc(s.to.id)}">옮기기</button>
      </li>`).join("")}
      ${errandPlans.map((p) => `
      <li class="suggest-row">
        <div class="suggest-body">
          <b>${esc(p.from.name)} ${p.pct}% · 여유 ${esc(p.to.name)} ${p.targetPct}%</b>
          <p>역할이 다른 업무라 옮기지 않습니다. 새로 들어오는 서칭·정리 요청을 여유 AI(${esc(p.to.name)} ${p.targetPct}%)가 먼저 맡습니다.</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-action="errand-dispatch" data-to="${esc(p.to.id)}">여유 AI에 알리기</button>
      </li>`).join("")}`
    : `<li class="suggest-empty">지금은 부하가 고르게 퍼져 있어요. 피클이 하루 두 번(09:00 · 17:00) 다시 확인합니다.</li>`;

  const handoffRows = conv.handoffs.slice().reverse().slice(0, 12).map((m) => `
    <li class="hf-row">
      <span class="hf-time">${esc(fmtClock(m.timestamp))}</span>
      <span class="hf-from">${esc(m.senderName || m.senderId)}</span>
      <span class="hf-arrow" aria-hidden="true">→</span>
      <span class="hf-to">${esc(m.toName || m.toId)}</span>
      <span class="hf-text">${esc(String(m.text || "").split("\n")[0])}</span>
    </li>`).join("");

  return `
    <section class="card section-card">
      <div class="section-head">
        <div>
          <h2>👥 팀 부하·대화 <span class="queue-count">${agents.length}명</span></h2>
          <p class="sub">부하는 <b>열린 업무 + 맡은 루틴</b>으로 계산합니다. 85%가 넘으면 피클이 옮기고, 가벼운 서칭·정리는 여유 있는 AI로 보냅니다.</p>
        </div>
        <div class="section-head-actions">
          <span class="chip chip-mint">💬 오늘 대화 ${conv.todayCount}건</span>
          <span class="chip">🔁 인수인계 ${conv.handoffCount}건</span>
        </div>
      </div>

      <div class="table-wrap">
        <table class="team-table">
          <thead>
            <tr><th scope="col">팀원</th><th scope="col">오늘 부하</th><th scope="col">열린 일</th><th scope="col">루틴</th><th scope="col">오늘 대화</th><th scope="col">상태</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>

      <div class="team-grid">
        <div class="team-block">
          <h4 class="viral-h4">🧭 피클 더블체크</h4>
          <ul class="check-list">${checkHtml}</ul>
        </div>
        <div class="team-block">
          <h4 class="viral-h4">⚖️ 부하 분산 제안</h4>
          <ul class="suggest-list">${suggestionHtml}</ul>
        </div>
      </div>

      <h4 class="viral-h4">🔁 오늘의 인수인계 대화 <span class="muted small">${conv.handoffCount}건</span></h4>
      <ul class="handoff-list">${handoffRows || `<li class="suggest-empty">오늘 인수인계 기록이 없어요.</li>`}</ul>
    </section>
  `;
}

/* ============================== 체험단·이벤트 + 계정 ============================== */
export function viewEventsV2(S, H) {
  const esc = H.esc;
  const ev = eventStats(S.tasks || {});
  const routines = Object.entries((S.routines && S.routines.items) || {});
  const agents = H.agentsSorted();
  const accounts = Object.entries((S.accounts && S.accounts.items) || {});
  const accountGroups = { connected: [], method: [], verify: [], missing: [] };
  accounts.forEach(([id, a]) => {
    const st = ACCOUNT_STATUS[a.status] ? a.status : "missing";
    accountGroups[st].push({ id, ...a });
  });
  const totalAccounts = accounts.length;

  const routineCards = routines.map(([id, r]) => {
    const owner = agents.find((a) => a.id === r.ownerId);
    const st = r.status === "working" ? "working" : r.status === "done" ? "done" : "idle";
    return `
      <article class="routine-card">
        <header>
          <span class="routine-icon lg" aria-hidden="true">${esc(r.icon || "•")}</span>
          <div><b>${esc(r.label || id)}</b><small>${esc(r.time || "")}</small></div>
          <span class="status-chip ${st}"><i class="status-dot"></i>${r.status === "working" ? "진행 중" : r.status === "done" ? "완료" : "대기"}</span>
        </header>
        <p class="routine-note">${esc(r.note || "")}</p>
        <div class="mini-chips">
          ${(r.targets || []).map((t) => `<span class="mini-chip">${esc(t)}</span>`).join("")}
        </div>
        <footer class="routine-foot">
          ${owner ? `<span class="day-owner">${H.avatar(owner)} ${esc(owner.name)}</span>` : ""}
          <button type="button" class="btn btn-ghost btn-sm" data-action="switch-tab" data-tab="chat">대화 보기</button>
        </footer>
      </article>`;
  }).join("");

  const accountsHtml = Object.entries(ACCOUNT_STATUS).map(([key, meta]) => {
    const list = accountGroups[key] || [];
    if (!list.length) return "";
    return `
      <div class="acc-group tone-${meta.tone}">
        <div class="acc-group-head"><span class="acc-badge ${meta.tone}">${esc(meta.label)} ${list.length}</span></div>
        <ul class="acc-list">
          ${list.map((a) => `
            <li class="acc-row">
              <span class="acc-name"><b>${esc(a.label)}</b><small>${esc(a.site || "")}${a.username ? ` · ${esc(a.username)}` : ""}</small></span>
              <span class="acc-use">${esc(a.use || a.note || "")}</span>
            </li>`).join("")}
        </ul>
      </div>`;
  }).join("");

  const eventRows = ev.list.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map((t) => {
    const st = t.eventStatus || (t.status === "done" ? "applied" : "waiting");
    const meta = EVENT_STATUS_LABEL[st] || EVENT_STATUS_LABEL.waiting;
    const owner = agents.find((a) => a.id === t.assigneeId);
    return `
      <li class="event-row">
        <span class="event-meta">${meta.icon} ${esc(meta.label)}</span>
        <span class="event-body"><b>${esc(t.title || "")}</b><small>${esc(t.category || "")}${owner ? ` · ${esc(owner.name)}` : ""}${t.summary ? ` · ${esc(String(t.summary).slice(0, 70))}` : ""}</small></span>
        <button type="button" class="btn btn-ghost btn-sm" data-action="cycle-event-status" data-id="${esc(t.id)}">상태 변경</button>
      </li>`;
  }).join("");

  return `
    <section class="card section-card">
      <div class="section-head">
        <div>
          <h2>🎁 체험단 · 이벤트 · 데일리 참여</h2>
          <p class="sub">남는 시간에 돌아가는 자동 참여 루틴입니다. 신청서 작성까지 AI가 하고, <b>제출은 대표님 확인 후</b>에 합니다.</p>
        </div>
        <div class="section-head-actions">
          <button type="button" class="btn btn-primary" data-action="open-modal" data-modal="new-event">+ 새 이벤트</button>
        </div>
      </div>

      <div class="event-stats">
        <div class="event-stat"><b>${ev.counts.waiting}</b><span>⏳ 응모 대기</span></div>
        <div class="event-stat"><b>${ev.counts.applied}</b><span>📨 응모 완료</span></div>
        <div class="event-stat"><b>${ev.counts.won}</b><span>🎉 당첨</span></div>
        <div class="event-stat"><b>${routines.length}</b><span>🔁 데일리 루틴</span></div>
      </div>

      <div class="routine-grid">${routineCards}</div>

      <h4 class="viral-h4">📋 체험단·이벤트 업무</h4>
      <ul class="event-list">${eventRows || `<li class="suggest-empty">등록된 업무가 없어요.</li>`}</ul>

      <h4 class="viral-h4">🔑 연결 계정 현황 <span class="muted small">vault 실측 · 전체 ${totalAccounts}개</span></h4>
      <div class="acc-grid">${accountsHtml}</div>
      <div class="rule-note">
        <b>추가로 필요한 것</b> 토스 · 레뷰(revu.net) · 미블(mrblog.net) · 쿠팡 파트너스(본인 인증). 대표님이 로그인 정보를 넣어 주시면 vault에 저장하고 바로 루틴을 돌립니다.
        인스타 <b>@machimake.ai</b>는 1호 발행 계정인데 vault에는 @phobdub_s만 저장돼 있어 확인이 필요합니다.
      </div>
    </section>
  `;
}
