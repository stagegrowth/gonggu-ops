# Papyrus — Second Brain for AI

> "치매 걸린 아인슈타인" → "기억도 잘하는 아인슈타인"
> 모든 개선은 기록에서 출발한다.

## 구조 (PARA)

- **[Projects/](projects/)** — 진행 중인 프로젝트 (목표·기한 있음)
- **[Areas/](areas/)** — 지속적으로 관리해야 할 영역 (코드 품질, 운영, 인프라 등)
- **[Resources/](resources/)** — 주제별 연구 자료·참고 자료
- **[Archives/](archives/)** — 종료·보류된 항목
- **[Lessons/](lessons/)** — Feedback Loop. 실수에서 추출한 규칙과 통계

## 진입 규칙 (AI용)

새 세션을 시작하면 다음 순서로 읽는다:
1. 이 `INDEX.md`
2. 작업 대상 프로젝트의 `Architecture.md` + `_knowledge.md`
3. 최근 Records 3건 (`projects/<name>/records/`)
4. **`lessons/active/` 의 모든 파일** (생략 금지)
5. 관련 Resources

## 작업보고서(Record)

- 위치: `projects/<project>/records/YYYY-MM-DD-<slug>.md`
- 작업 종료 시 Stop hook이 자동 생성
- 템플릿: [templates/record.md](templates/record.md)

## 템플릿

- [record.md](templates/record.md) — 작업보고서
- [architecture.md](templates/architecture.md) — 프로젝트 아키텍처
- [knowledge.md](templates/knowledge.md) — 작업 중 알아야 할 것들
