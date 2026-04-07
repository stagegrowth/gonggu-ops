---
description: 최근 Record들의 회고를 모아 lessons를 갱신/승격하고 통계를 새로고침한다
---

피드백 루프의 집계 단계. 인자: $ARGUMENTS (선택, 기본 = 최근 10개 records 대상)

## 절차

### 1. 회고 수집
- `docs/papyrus/projects/*/records/` 에서 최근 N개(기본 10) Record를 mtime 역순으로 수집
- 각 Record의 "## 회고 → 못한 점 / 개선할 점" 섹션을 추출

### 2. lessons 매칭 및 갱신
기존 lessons (`candidate/`, `active/`, `promoted/`)를 모두 로드한다.

각 회고 항목에 대해:
- 의미적으로 유사한 기존 lesson이 있는지 판단
- **있으면**: 해당 lesson의 `hit_count++`, `last_seen=오늘`, `source_records` 에 record 파일명 추가
- **없으면**: `candidate/` 에 신규 lesson 파일 생성 (id는 기존 최대값 + 1)

### 3. 승격 처리
- `candidate/` 중 `hit_count >= 2` → `active/` 로 이동
- `active/` 중 `hit_count >= 5` 또는 `severity: high` 이고 hit_count >= 2 → `promoted/` 로 이동
  - promoted 이동 시 사용자에게 "CLAUDE.md 본문에 다음 내용을 편입할까요?" 라고 물어보고 승낙 시 CLAUDE.md 적절한 섹션에 추가
- `active/` 중 `last_seen` 이 90일 이상 경과 → `archived/` 로 이동

### 4. INDEX.md 통계 갱신
`docs/papyrus/lessons/INDEX.md` 의 "통계 (Top by hit_count)" 섹션을 다음 형식으로 재작성:

```markdown
## 통계 (Top by hit_count)

| id | status | hit | last_seen | 제목 |
|---|---|---|---|---|
| L-0007 | active | 4 | 2026-04-07 | 빌드 실패 시 --no-verify로 우회 금지 |
...

총 lessons: candidate=N, active=N, promoted=N, archived=N
마지막 retro: YYYY-MM-DD
```

### 5. 보고
사용자에게 다음을 한 화면에 정리:
- 처리한 record 수
- 신규 candidate 수 / 승격 수 (candidate→active, active→promoted, active→archived)
- Top 5 active lessons (hit_count 순)
- CLAUDE.md 편입 제안이 있다면 별도 표시
