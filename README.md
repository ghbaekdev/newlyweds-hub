# 내집알림 (zipalim)

청년·신혼부부가 받을 수 있는 주거·생활 혜택과 공공임대·공공분양 공고를 모아 보여주는 서비스입니다.

- 운영: https://zipalim.app
- 스택: Next.js 16 (App Router, `"use cache"`), Supabase, Vercel

## 시작하기

```bash
cp .env.example .env.local   # 값 채우기: docs/commands.md
pnpm install
pnpm dev
```

## 문서

| 문서                                         | 내용                               |
| -------------------------------------------- | ---------------------------------- |
| [CLAUDE.md](CLAUDE.md)                       | 개발 규칙 요약                     |
| [Architecture](docs/architecture.md)         | FSD 디렉토리 구조와 레이어 규칙    |
| [Conventions](docs/conventions.md)           | 네이밍, Import, 컴포넌트 구조      |
| [State Management](docs/state-management.md) | 서버 데이터 흐름, 클라이언트 상태  |
| [Patterns](docs/patterns.md)                 | Entity API, 페이지 구성, API Route |
| [Commands](docs/commands.md)                 | 환경 변수, 실행 명령, 데이터 적재  |
