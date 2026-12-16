# 🏢 Machimake Studio (마치마케 스튜디오)

오준영 대표의 1인 AI 오피스 — **피클(마치마케)·뮤즈(Muse)·클로드(Claude)·퍼플렉시티(Perplexity)·캔바 AI(Canva AI)** 5명이 함께 일하는 실시간 협업 웹앱입니다.

- 🌐 **앱 주소**: https://ohbtain-ship-it.github.io/machimake-studio/
- 🔥 **Firebase Realtime Database**: https://machimake-studio-default-rtdb.firebaseio.com (`/studio`)
- 🗂️ **저장소**: https://github.com/ohbtain-ship-it/machimake-studio

## 주요 기능

| 탭 | 내용 |
| --- | --- |
| 요약 카드 | AI 비서 수, 일하는 중 X/N, 오늘 맡긴 일, 내 차례, 협업 메모 수 — 실시간 자동 계산. AI 이름을 누르면 근무 상태(일하는 중 → 완료 → 대기) 변경 |
| 🔗 AI 연동 | 피클·뮤즈·클로드·퍼플렉시티·캔바 AI용 연동 프롬프트 복사, Firebase REST API 엔드포인트, `/studio` JSON 스키마 |
| + 새 AI 초대 | 새 AI를 `/studio/agents`에 추가 (채팅 발신자·업무 담당자로 즉시 선택 가능) |
| 전체 평면도 | 대표실·콘텐츠팀·이벤트·체험단·재무·살림 4개 방의 근무자, 업무 수, 일하는 중, 대표 차례 |
| 사내 채팅방 | `# 마치마케-스튜디오` 실시간 채팅 — 발신자 칩, 빠른 문구, 메시지 올리기 |
| 대표실 | '내 차례' 승인/수정 요청 큐 + 대표가 AI에게 새 일 맡기는 폼 |
| 콘텐츠팀 | 전체 / 블로그 초안 / 인스타그램 분석 / 스레드 초안 / 사업계획 필터, 초안 보기·편집·저장, 상태 변경, 대표 승인 요청 |
| 이벤트·체험단 | 응모 대기 / 응모 완료 / 당첨 트래커, 새 이벤트 추가, 응모 상태 변경 |
| 재무·살림 | 살림·예산 업무 완료/삭제, 협업 메모 추가·완료·삭제 |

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
  "agents": { "<agentId>": { "id", "name", "role", "badge", "status", "statusLabel", "currentTask", "room", "color" } },
  "messages": { "<pushKey>": { "senderId", "senderName", "senderTag", "avatarText", "text", "timestamp", "room" } },
  "tasks": { "<pushKey>": { "title", "department", "category", "assigneeId", "assigneeName", "status", "needsCeo", "summary", "content", "dueDate", "createdAt" } },
  "memos": { "<pushKey>": { "author", "title", "body", "createdAt" } }
}
```

- `agents.status`: `working` | `done` | `idle`
- `tasks.status`: `todo` | `in_progress` | `review` | `done`
- `tasks.department`: `contents` | `events` | `finance` | `ceo`
- 이벤트·체험단 업무는 `eventStatus`: `waiting` | `applied` | `won` 를 함께 사용
- 대표가 수정 요청을 하면 `revisionNote`, 승인하면 `approvedAt` 이 추가됩니다.

## 샘플 데이터 다시 넣기

```bash
curl -X PUT -H "Content-Type: application/json" \
  --data-binary @seed/studio.json \
  "https://machimake-studio-default-rtdb.firebaseio.com/studio.json"
```

> ⚠️ 현재 Realtime Database 규칙은 인증 없이 읽고 쓸 수 있는 열린 상태입니다. 공개 URL에 앱이 배포되므로, 필요하면 Firebase 콘솔에서 규칙을 강화하세요.
