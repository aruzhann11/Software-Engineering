## Project
Smart Campus room availability checker (React + TypeScript + Vite); single room, fictional local data.

## Architecture
- `src/App.tsx`: Main UI state, input controls, and separate AI explanation card.
- `src/lib/availability.ts`: Pure domain logic for slot validation, conflict detection, and verdict generation.
- `src/lib/explainer.ts`: Adapter/formatter for deterministic AI-style explanations with output caps (<= 250 chars, <= 2 sentences).
- `src/lib/*.test.ts`: Unit and regression test suites (Vitest).

## Setup & Safe Commands
- Install dependencies: `npm install`
- Run dev server: `npm run dev`
- Run tests: `npm test`
- Run linter: `npm run lint`
- Production build: `npm run build`

## Engineering & Coding Conventions
- Preserve acceptance criteria AC1–AC6; no backend, authentication, or real booking persistence.
- Prefer pure functions and minimal, focused diffs; apply at most 1–2 justified design patterns.
- Do not mutate booking fixtures; keep UI responsive and clearly separate authoritative verdicts from AI explanations.

## Forbidden Actions
- **No secrets or real data:** Never add real API keys, tokens, credentials, or personal student/campus data.
- **No production deployments:** Never trigger deployments or modify hosting configs without explicit human approval.
- **No destructive commands:** Do not run `rm -rf`, `git push --force`, `git reset --hard`, or delete existing test suites.
- **No unreviewed dependency changes:** Do not install, upgrade, or remove packages in `package.json` without explicit review.

## Verification & Test Expectations
- Every code change must pass `npm test`, `npm run lint`, and `npm run build` with zero errors.
- Add focused regression tests for any bug fix or refactoring and report changed files, rationale, and exact command outputs.