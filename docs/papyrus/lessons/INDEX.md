# Lessons — Feedback Loop

> 실수에서 배워서 규칙으로 굳히는 시스템.
> "지적받은 것은 두 번 다시 지적받지 않는다."

## 디렉토리

- **`candidate/`** — 처음 발견된 교훈 (hit_count 1). 검증 전.
- **`active/`** — 2회 이상 재발 또는 사용자가 직접 강조. **세션 시작 시 AI가 반드시 읽는다.**
- **`promoted/`** — 5회 이상 또는 severity:high. CLAUDE.md 본문으로 편입 완료된 항목 보관.
- **`archived/`** — 90일 이상 미발생 또는 무효화된 교훈.

## 승격 규칙

| From → To | 조건 |
|---|---|
| candidate → active | `hit_count >= 2` 또는 사용자 명시적 지정 |
| active → promoted | `hit_count >= 5` 또는 `severity: high` 가 2회 이상 확인 |
| active → archived | `last_seen` 기준 90일 경과 |

## 워크플로우

1. **수집**: 사용자 지적 → `/lesson "<내용>"` 또는 Record의 "못한 점"에 기록
2. **집계**: 주기적으로 `/retro` 실행 → 최근 Records의 회고를 lessons와 매칭, hit_count 갱신, 신규 candidate 생성
3. **승격**: `/retro` 가 임계치 도달 항목을 자동으로 상위 디렉토리로 이동
4. **주입**: 세션 시작 시 CLAUDE.md 지침에 따라 AI가 `active/`의 모든 lesson을 읽음
5. **편입**: promoted 항목은 CLAUDE.md 본문에 통합 (`/retro`가 제안)

## 통계 (Top by hit_count)

> `/retro` 실행 시 자동 갱신.

_(아직 기록 없음)_

## 템플릿

[../templates/lesson.md](../templates/lesson.md)
