# 고향 답례품 찾기 Implementation Plan

**Goal:** 답례품을 찾고 비교해 공식 페이지로 가는 토스 미니앱.
**Architecture:** 정적 웹 번들 하나. `gifts.json`(자료) → `gifts.ts`(고르기·정렬) → `App.tsx`(TDS 화면).
**Tech Stack:** Vite, React 18, TypeScript, @toss/tds-mobile, @apps-in-toss/web-framework 3
**Spec:** docs/superpowers/specs/2026-12-30-hometown-gifts-design.md

## Review Focus
- 값이 `null`인 답례품이 정렬에서 맨 뒤로 가는가
- 외부 링크가 고향사랑e음 밖으로 나가지 않는가
- 없는 답례품 주소로 들어와도 빈 화면이 안 되는가
- 상세 화면에서 뒤로 가면 고른 조건이 남아 있는가
- 고른 조건에 맞는 답례품이 없을 때 안내가 나오는가

- [x] Task 1: `gifts.json`, `selectGifts(gifts, { kind, region, sort })`, 자료 검사 테스트
- [x] Task 2: TDS 목록·상세 화면, 공식 페이지 연결, 브라우저 확인
- [x] Task 3: 데이터 요청문 초안 `docs/data-request.md`
