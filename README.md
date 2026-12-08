# 🏭 도구 공장 (commandtalk-test)

CommandTalk에서 대표가 승인한 아이디어를 AI가 작은 웹 도구로 만드는 저장소예요.

- 도구 하나 = 폴더 하나: `tools/<이름>/index.html` → 배포 주소 `/tools/<이름>/`
- 흐름: CommandTalk 🚀 → 이슈 + `ct-build` 라벨 → AI가 새 브랜치 → PR → 자동 검사 → 미리보기 → CommandTalk에서 ✅ 합치기 승인
- 검사: `npm run check` (문법, 파일 연결, 기본 태그, 외부 요청 금지) + AI PR은 도구 폴더 하나만 바꿨는지
- AI 규칙: `CLAUDE.md`
