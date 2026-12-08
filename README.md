# 🏭 도구 공장 (commandtalk-test)

CommandTalk에서 대표가 승인한 아이디어를 AI가 작은 웹 도구로 만드는 저장소예요.

- 도구 하나 = 폴더 하나: `tools/<이름>/index.html` → 배포 주소 `/tools/<이름>/`
- 흐름: CommandTalk 🚀 → 이슈 + `ct-build` 라벨 → AI가 새 브랜치 → PR → 자동 검사 → 미리보기 → CommandTalk에서 ✅ 합치기 승인
- 검사: `npm run check` (문법, 파일 연결, 기본 태그, 외부 요청 금지) + AI PR은 도구 폴더 하나만 바꿨는지
- AI 규칙: `CLAUDE.md`

## 🎨 디자인·기능 키트 (`kit/`)
- `kit/kit.css`: 미니멀·전문가 톤 공통 디자인 (라이트·다크 자동, 도구마다 `--accent` 색 하나만 바꿈)
- `kit/kit.js`: 숫자 쉼표·원 단위, 복사·공유, 링크에 입력값 담기, 이 기기 기록 저장(내보내기·가져오기), 알림, 화면 모드
- `kit/example/`: 완성도 기준 예시 도구 (모임비 나누기) → 배포 주소 `/kit/example/`
- 모든 도구는 키트를 써야 자동 검사를 통과해요. AI는 키트를 고칠 수 없어요.
