#!/usr/bin/env bash
# Stop hook: 오늘 날짜의 Record가 없으면 경고하고 AI가 작성하도록 차단.
set -e

PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
RECORDS_DIR="$PROJECT_DIR/docs/papyrus/projects/gonggu-ops/records"
TODAY="$(date +%Y-%m-%d)"

mkdir -p "$RECORDS_DIR"

# 오늘 날짜로 시작하는 record 파일이 하나라도 있으면 통과
if ls "$RECORDS_DIR"/${TODAY}-*.md >/dev/null 2>&1; then
  exit 0
fi

# 없으면 stderr로 메시지를 내고 exit 2 → Claude에게 차단 메시지가 전달됨
cat >&2 <<EOF
[Papyrus] 오늘($TODAY)자 작업보고서가 없습니다.
세션을 종료하기 전에 다음 위치에 Record를 작성하세요:
  $RECORDS_DIR/${TODAY}-<slug>.md
템플릿: docs/papyrus/templates/record.md
EOF
exit 2
