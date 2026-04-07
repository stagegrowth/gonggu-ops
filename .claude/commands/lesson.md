---
description: 새로운 교훈을 기록한다 (사용자 지적 즉시 호출)
---

사용자가 방금 지적한 내용을 lesson으로 기록한다.

입력: $ARGUMENTS

## 절차

1. `docs/papyrus/lessons/` 의 모든 하위 디렉토리(candidate/active/promoted)에서 유사한 lesson이 이미 있는지 grep으로 검색한다.

2. **이미 존재하는 경우**:
   - 해당 파일의 `hit_count` 를 1 증가
   - `last_seen` 을 오늘 날짜로 갱신
   - `hit_count >= 2` 이고 현재 `candidate/` 에 있다면 `active/` 로 이동
   - `hit_count >= 5` 이고 현재 `active/` 에 있다면 `promoted/` 로 이동하고, CLAUDE.md 본문에 편입할 것을 사용자에게 제안

3. **신규인 경우**:
   - `docs/papyrus/templates/lesson.md` 를 복제하여 `docs/papyrus/lessons/candidate/L-NNNN-<slug>.md` 생성
   - `L-NNNN` 은 기존 lessons의 최대 id + 1 (4자리 zero-pad)
   - frontmatter 채우기: id, created/last_seen=오늘, hit_count=1, status=candidate, severity는 내용에 따라 판단, tags 부여
   - 본문: 사용자 지적을 한 줄 규칙으로 정제, **Why/How to apply** 작성. 재발 맥락이 있다면 source_records 에 현재 작업의 record 파일명 추가

4. 작업 완료 후 한 줄로 보고: `[lesson] L-XXXX (status) "<제목>" — hit_count=N`
