# 🏢 Machimake Studio (마치마케 스튜디오)

오준영 대표의 1인 AI 오피스 — **피클(마치마케)·뮤즈(Muse)·챗GPT·퍼플렉시티(Perplexity)·카드메이커 AI·클로드(Claude)·버드AI(Bard · Gemini)** 7명이 함께 일하는 실시간 협업 웹앱입니다.

| 담당 | 소속 · 직무 |
| --- | --- |
| 피클(마치마케) | 대표실 · 팀장/CS매니저 (수석 비서) |
| 뮤즈(Muse) | **기획/콘텐츠팀** · 카피라이터·기획자 — 기획·카피 초안 **메인** |
| 챗GPT | **기획/콘텐츠팀** · 스레드·후기 카피 + 체험단·데일리 참여 루틴·서칭 분산 (일일 한도 12) |
| 퍼플렉시티(Perplexity) | **기획/콘텐츠팀** · 트렌드 리서처 + **2차 검토** (재검토·출처확인·바이럴확인) |
| 카드메이커 AI | **디자인팀** — 대본→1080×1350 카드뉴스 5장(표지 1·본문 3·CTA 1) 자동 생성 (캔바는 미세 수정 보조) |
| 클로드(Claude) | **기획/콘텐츠팀** · 그로스 마케터 · 수익화·전략 |
| 버드AI(Bard · Gemini) | **백업·지원** — 부하 80% 초과 팀원 업무 백업 · 자료 서칭 · 대체 초안 · 부하 분산 (2026-12-18 초대, 일일 한도 10) |

**팀 편성(2026-12-18)**: 대표님 지시로 **클로드·챗GPT를 기획/콘텐츠팀으로 묶고 부하를 분산**했습니다. 클로드 부하는 7/8(88%) → 4/8(50%), 챗GPT는 2/12(17%) → 3/12(25%)가 되었고, 체험단·데일리 참여 자동 루틴(`-P92iH-DoZ94PLAj6fft`)과 `데일리 출석·참여` 루틴은 챗GPT가 맡습니다. 재무·살림 방은 상주 AI 없이 재무 업무와 협업 메모를 모아 두는 공용 보드로 남았습니다.

**업무 흐름**: 뮤즈(기획·카피) → 퍼플렉시티(2차 출처·바이럴 검토) → 대표 승인(`review`·`needsCeo`) → 자동 디자인(피클이 대본으로 1080×1350 5장 카드뉴스 생성 · 필요 시 캔바 보조) → 클로드(그로스·수익화) · 피클(팀장·CS)

- 🌐 **앱 주소**: https://ohbtain-ship-it.github.io/machimake-studio/
- 🔥 **Firebase Realtime Database**: https://machimake-studio-default-rtdb.firebaseio.com (`/studio`)
- 🗂️ **저장소**: https://github.com/ohbtain-ship-it/machimake-studio

**콘텐츠 방향(2026-12-17)**: 타겟은 개발자·파워유저가 아니라 **주부·청년·초보자**. DB·GitHub 같은 개발 용어 없이 바로 따라 하는 실전 AI 활용법을 다루고, 카드뉴스는 **5장(표지 1 · 본문 3 · CTA 1)**으로 압축합니다. 공식 벤치마크는 `@prompt_what`(실생활 시연 + 댓글 키워드 DM + 출처 표기)와 `@ai.trend.kr`(임팩트 표지 + 2줄 후킹).

**상시 규칙(2026-12-18 대표님 지시)**: ① 인스타·스레드·블로그 **플랫폼 간 크로스링크**(캡션·고정랫글·스레드 첫 답글·블로그 하단) ② **스레드 사진 2~4장 첨부**(다음 편부터, 텍스트만 금지) ③ 기획팀 바이럴 분석은 **최근 7일** 유튜브·인스타·레딧·스레드·지피터스에서 반응이 터진 AI 영상·이미지·숏폼 트렌드를 찾아 **① 요약(3줄) ② 바이럴 이유 ③ 원문 링크** 필수, 추측 금지 ④ AI 소식은 `news.hada.io`, 프롬프트는 `carat.im/prompt-gallery`·`prpt.ai`·`prompthero.com`을 먼저 참고. 프롬프트 5개에 모두 반영되어 있습니다.

## 주요 기능

| 탭 | 내용 |
| --- | --- |
| 요약 카드 | AI 비서 수, 일하는 중 X/N, 오늘 맡긴 일, 내 차례, 협업 메모 수 — 실시간 자동 계산. AI 이름을 누르면 근무 상태(일하는 중 → 완료 → 대기) 변경 |
| 🔗 AI 연동 | 뮤즈·챗GPT·퍼플렉시티·카드메이커·클로드·버드AI용 연동 프롬프트 복사, Firebase REST API 엔드포인트, `/studio` JSON 스키마 |
| + 새 AI 초대 | 새 AI를 `/studio/agents`에 추가 (채팅 발신자·업무 담당자로 즉시 선택 가능) |
| 전체 평면도 | 대표실·기획/콘텐츠팀·디자인팀·이벤트·체험단·재무·살림 5개 방의 근무자, 업무 수, 일하는 중, 대표 차례 + 업무 흐름 표시 |
| 사내 채팅방 | `# 마치마케-스튜디오` 실시간 채팅 — 발신자 칩, 빠른 문구, 메시지 올리기 |
| 대표실 | '내 차례' 승인/수정 요청 큐 + 대표가 AI에게 새 일 맡기는 폼 |
| 기획/콘텐츠팀 | 전체 / 블로그 초안 / 인스타그램 분석 / 스레드 초안 / 사업계획 필터, 초안 보기·편집·저장, 상태 변경, 대표 승인 요청 |
| 디자인팀 | 카드뉴스·썸네일·커버 업무 — 대본→5장 카드뉴스 생성 결과 보기·편집, 상태 변경, 대표 승인 요청 (담당: 카드메이커 AI) |
| 이벤트·체험단 | 응모 대기 / 응모 완료 / 당첨 트래커, 새 이벤트 추가, 응모 상태 변경 |
| 재무·살림 | 살림·예산 업무 완료/삭제, 협업 메모 추가·완료·삭제 |
| 📈 수익·지표 | `/studio/analytics` 실시간 구독 — ① 애드센스·쿠팡파트너스 노출/클릭/수익 그래프(막대 + 꺾은선, 채널 비교 카드) ② 게시물별 조회수(막대·채널 색)·댓글수(꺾은선) 그래프 + 채널 필터(전체/인스타/릴스/스레드/유튜브/틱톡/티스토리/네이버) + 채널 색 범례 + 원문 링크. 집계 전·비공개 값은 `null` + `pending`으로 두고 '측정 전'으로 표시 |
| 오늘 1·1·1 | 오늘의 카드 6장(인스타·스레드·블로그 + 인스타 릴스·유튜브 쇼츠·틱톡) 위에 **⏱ 매일 자동 스케줄** 타임라인(08:00 / 10:00[금~일]·17:00[월~목] / 12:00) 표시. 슬롯별 완료·진행중·대기, 완료 시각, 발행 URL을 보여준다. `/studio/daily/<date>/schedule`이 있으면 그 값을 쓰고, 없으면 그날 `channels`(blog·shorts·reels·youtube·tiktok·instagram·threads) 상태로 자동 계산. 숏폼 3장은 `channels.reels`·`youtube`·`tiktok` 노드가 있으면 우선 쓰고, 없으면 `channels.shorts`에서 자동 생성 |

## 기술 스택

- 순수 HTML / CSS / ES Modules (빌드 단계 없음)
- Firebase JS SDK v10.14.1 (CDN) — Realtime Database 실시간 구독(`onValue`)
- GitHub Pages 배포 (`main` 브랜치 루트 `/`)

## 폴더 구조

```
machimake-studio/
├── index.html              # 앱 셸
├── css/style.css           # 파스텔 라벤더·핑크·민트 테마
├── js/
│   ├── config.js           # Firebase 설정, 방·상태·카테고리 상수
│   ├── store.js            # Firebase Realtime Database 읽기/쓰기
│   └── app.js              # 렌더링, 액션, 모달, AI 연동 프롬프트
├── seed/
│   ├── build_seed.py       # 샘플 데이터 생성 스크립트
│   └── studio.json         # 초기 샘플 데이터 (10개 업무 · 8개 메시지 · 3개 메모)
├── INTEGRATION.md          # AI 연동 프롬프트 & REST API 문서
└── .nojekyll
```

## 데이터 스키마 (`/studio`)

```json
{
  "meta": { "studioName": "마치마케 스튜디오", "subtitle": "…", "ceo": "오준영", "chief": "마치마케(피클)" },
  "agents": { "<agentId>": { "id", "name", "role", "dept", "badge", "status", "statusLabel", "currentTask", "room", "color" } },
  "messages": { "<pushKey>": { "senderId", "senderName", "senderTag", "avatarText", "text", "timestamp", "room" } },
  "tasks": { "<pushKey>": { "title", "department", "category", "assigneeId", "assigneeName", "status", "needsCeo", "summary", "content", "dueDate", "createdAt" } },
  "memos": { "<pushKey>": { "author", "title", "body", "createdAt" } }
}
```

- `agents.status`: `working` | `done` | `idle`
- `tasks.status`: `todo` | `in_progress` | `review` | `done`
- `tasks.department`: `contents` | `design` | `events` | `finance` | `ceo`
- 퍼플렉시티 2차 검토 결과는 `verifyNote`(`verifiedAt`)에 남습니다.
- 이벤트·체험단 업무는 `eventStatus`: `waiting` | `applied` | `won` 를 함께 사용
- 대표가 수정 요청을 하면 `revisionNote`, 승인하면 `approvedAt` 이 추가됩니다.

### 매일 자동 스케줄 (`/studio/daily/<YYYY-MM-DD>/schedule`)

`오늘 1·1·1` 탭의 타임라인 3슬롯(`morning` 08:00 · `upload` 10:00[금~일]/17:00[월~목] · `noon` 12:00)이 읽는 값입니다. 루틴이 적어 주지 않아도 그날의 `daily/<date>/channels` 로 자동 계산합니다:

| 슬롯 | 자동 판정 (`schedule` 없을 때) |
| --- | --- |
| `morning` | `channels.blog.status === "done"` 이고 `channels.shorts`가 있으면 `done`, 일부 진행이면 `working`, 그 외 `idle` |
| `upload` | `channels.shorts.status === "done"` → `done`, `shorts`가 있으면 `working`, 없으면 `idle` |
| `noon` | `channels.instagram.status === "done"` + `channels.threads.status === "done"` → `done`, 하나라도 진행이면 `working`, 없으면 `idle` |

```json
{
  "date": "2026-12-19",
  "updatedAt": 1797681900000,
  "slots": {
    "morning": { "status": "done", "completedAt": "2026-12-19T13:36:53+09:00", "note": "…",
      "links": [ { "label": "티스토리 319호", "url": "https://ohbtain.tistory.com/319", "at": "2026-12-19T13:36:53+09:00" } ] },
    "upload": { "status": "done", "completedAt": "2026-12-19T13:44:52+09:00", "links": [ … ] },
    "noon": { "status": "done", "completedAt": "2026-12-19T15:27:46+09:00", "links": [ … ] }
  }
}
```

- `status`: `done` | `working` | `review` | `hold` | `idle` — 빼면 `channels`로 자동 계산한 값을 씁니다.
- `links[].at`, `completedAt`: ISO 문자열 또는 ms 숫자 — 화면에 KST `HH:MM`으로 표시됩니다. 없으면 링크 시각만 생략.
- `schedule` 노드가 없는 날은 `channels`만으로 계산되므로 08:00·12:00 루틴이 `channels`를 갱신하면 타임라인이 따라 바뀝니다.

### 오늘의 1·1·1 채널 카드 (`/studio/daily/<date>/channels`)

`오늘 1·1·1` 탭의 발행 상태 카드 6장과 진행 바(`6/6 발행`), 상단 핵심 바 숫자가 읽는 값입니다.

| 카드 | 읽는 노드 |
| --- | --- |
| 인스타 · 스레드 · 블로그 | `channels.instagram` · `channels.threads` · `channels.blog` |
| 인스타 릴스 (@machimake.ai) | `channels.reels` → 없으면 `channels.shorts.instagramUrl`(뒤에 `urls.instagram`) |
| 유튜브 쇼츠 (@machimake_ai) | `channels.youtube` → 없으면 `channels.shorts.youtubeUrl`(뒤에 `urls.youtube`) |
| 틱톡 (@machimake1) | `channels.tiktok` → 없으면 `channels.shorts.tiktokUrl`(뒤에 `urls.tiktok`) |

- 채널별 노드(`reels`·`youtube`·`tiktok`)가 있으면 그 값을 우선 씁니다: `status`, `title`, `note`, `url`, `publishedAt`, `ownerId`, `taskId`, `account`.
- 노드가 없으면 `channels.shorts` 하나로 기록된 값에서 3장을 자동으로 만듭니다: `status` · `title`(「 — 」 앞부분) · `publishedAt` · `ownerId` · `taskId` · `urls.*`.
- 자동 생성 카드의 발행 시각은 `schedule.slots.upload.links`에서 같은 URL의 `at`을 우선 쓰고(없으면 `shorts.publishedAt`), `shorts.note`의 플랫폼별 괄호 메모(예: `AI 레이블 추가 ON · 9:16 원본 비율…`)를 카드 메모로 붙입니다.

## 수익·지표 스키마 (`/studio/analytics`)

`📈 수익·지표` 탭이 구독하는 경로입니다. 매일 08:30 루틴은 **하위 경로에만** PATCH/PUT 합니다(예: `/studio/analytics/revenue.json`, `/studio/analytics/posts.json`, `/studio/analytics.json`). `PATCH /studio.json` 금지.

```json
{
  "updatedAt": 1797594960000,
  "measuredAt": "2026-12-18T20:56:00+09:00",
  "version": 1,
  "revenue": {
    "period": { "from": "2026-12-01", "to": "2026-12-18" },
    "channels": {
      "adsense": { "label": "구글 애드센스", "publisherId": "pub-…", "status": "verified",
        "periodFrom": "2026-12-01", "periodTo": "2026-12-18",
        "totals": { "impressions": 26, "clicks": 0, "pageviews": 947, "revenueUsd": 0, "currency": "USD" },
        "balanceUsd": 10.24, "lastPaymentUsd": 100.56, "note": "…" },
      "coupang": { "label": "쿠팡 파트너스", "status": "verified",
        "periodFrom": "2026-12-01", "periodTo": "2026-12-17",
        "totals": { "clicks": 1, "purchases": 0, "revenueKrw": 0, "conversionRate": 0, "impressions": null, "currency": "KRW" },
        "pendingDates": ["2026-12-18"], "note": "…" }
    },
    "days": [
      { "date": "2026-12-01",
        "adsense": { "pageviews": 1, "impressions": 0, "clicks": 0, "revenueUsd": 0, "status": "verified" },
        "coupang": { "clicks": 0, "purchases": 0, "revenueKrw": 0, "status": "verified" } },
      { "date": "2026-12-18",
        "adsense": { "pageviews": 204, "impressions": 5, "clicks": 0, "revenueUsd": 0, "status": "partial" },
        "coupang": { "clicks": null, "purchases": null, "revenueKrw": null, "status": "pending" } }
    ]
  },
  "posts": {
    "channels": [ { "id": "all", "label": "전체", "icon": "📊" }, { "id": "instagram", … }, { "id": "reels", … }, { "id": "threads", … }, { "id": "youtube", … }, { "id": "tiktok", … }, { "id": "tistory", … }, { "id": "naverblog", … } ],
    "items": [
      { "id": "th-1", "channel": "threads", "channelLabel": "스레드", "account": "@machimake.ai", "label": "1호",
        "title": "…", "url": "https://www.threads.com/@machimake.ai/post/DhEMPmXkjtp", "publishedAt": "2026-12-18T06:56:49+09:00",
        "views": 71, "viewsStatus": "verified", "viewsNote": "…",
        "comments": 3, "commentsNote": "자체 연결 답글 3 · 외부 댓글 0", "likes": 0, "status": "verified", "measuredAt": "…" }
    ]
  },
  "sources": [ { "key": "adsense", "label": "…", "url": "…", "checkedAt": "…", "evidence": "…" } ]
}
```

- 일별 `status`: `verified`(확정 실측) | `partial`(당일 잠정) | `pending`(집계 전, 값은 `null`) | `noData`(보고서에 행 없음, 값은 `null`)
- 게시물 `views`: 확인하지 못하면 `0`으로 두지 말고 `null` + `viewsStatus: "pending"` + `viewsNote`(사유). 화면은 '측정 전'으로 표시합니다.
- Firebase RTDB는 `null` 값을 저장하지 않아 키가 빠집니다(예: 측정 전 게시물의 `views`, `noData` 일자의 `impressions`). 웹앱은 키가 없거나 `null`이면 '측정 전/기록 없음'으로 처리하므로, 루틴도 모르는 값은 `null`로 두거나 키를 지우면 됩니다(절대 `0`으로 채우지 않기).
- `posts.items[].channel`: `instagram`(카드뉴스) | `reels`(인스타 릴스) | `threads` | `youtube`(유튜브 쇼츠) | `tiktok` | `tistory` | `naverblog` — 채널별 색은 웹앱 `CHANNEL_META`(인스타 #b06cf0 · 릴스 #e1306c · 스레드 #5a5a6e · 유튜브 #ff2b2b · 틱톡 #00a3b5 · 티스토리 #ff8c42 · 네이버 #2fbf71)이 정합니다.
- 게시물 그래프·필터는 `posts.items`를 `publishedAt` 오름차순으로 정렬해 표시합니다(왼쪽=먼저, 오른쪽=최신).
- 새 게시물을 추가할 때마다 `items` 배열에 항목을 추가하고 `updatedAt`·`measuredAt`을 갱신합니다.

## 샘플 데이터 다시 넣기

```bash
curl -X PUT -H "Content-Type: application/json" \
  --data-binary @seed/studio.json \
  "https://machimake-studio-default-rtdb.firebaseio.com/studio.json"
```

> ⚠️ 현재 Realtime Database 규칙은 인증 없이 읽고 쓸 수 있는 열린 상태입니다. 공개 URL에 앱이 배포되므로, 필요하면 Firebase 콘솔에서 규칙을 강화하세요.
