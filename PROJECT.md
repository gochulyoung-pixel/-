# 꼬마깜뽀 (KKOMAKKAMPO) — 아동복 B2B 도매 플랫폼

아동복 소매 사장님을 위한 도매 쇼핑몰입니다.
PRD를 기준으로 만들어졌습니다.

## 기술 구성

- 화면/서버: Next.js (TypeScript)
- 데이터 저장: PostgreSQL (로컬)
- 스타일: Tailwind CSS

## 실행 방법

1. PostgreSQL 켜기: `C:\Users\Public\pgsql\start-db.bat` 두 번 클릭
2. 프로젝트 폴더 열기: `C:\Users\Public\kkomakkampo`
3. 터미널에서 `npm run dev` 실행
4. 브라우저에서 `http://localhost:3000` 접속

## 폴더 구조 (주요)

- `src/app/` — 홈, 상품, 장바구니, 관리자 등 페이지
- `src/app/api/` — 서버 기능 (ZIP 업로드 등 나중에 추가)
- `.env.local` — DB 연결 정보 (개인 설정, 공유 금지)

## 개발 순서 (PRD 기준)

1단계: 회원가입 및 도매 회원 승인, 상품 등록/검색, 장바구니/주문
2단계: ZIP 통합 업로드(이미지+엑셀 단가표), 사이즈별 가격 자동 계산
3단계: 실시간 상담, 주문/배송 관리, 재고 관리
4단계: 인기상품 집계, 기획전, 매출 분석
