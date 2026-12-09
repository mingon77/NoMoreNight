# NoMoreNight (NMN) — 시험 역산 스터디 플래너

> 더 이상의 밤샘은 없다.

시험일과 공부할 분량(강의 수·페이지 수)을 입력하면 **오늘부터 시험 전날까지 하루에 공부해야 할 양을 자동으로 계산**해 체크리스트로 만들어 주는 대학생용 웹 서비스입니다.

- **배포 URL:** https://nomorenight.vercel.app
- **과목:** Introduction to AI Programming, 2026 Fall — Assignment 3

## 프로젝트 개요

시험 기간마다 공부 분량을 제대로 나누지 못해 시험 전날 몰아서 밤을 새우는 대학생을 위한 플래너입니다. 과목명, 시험일, 총 분량, 공부하지 않을 요일만 입력하면 공부 가능한 날에 분량을 고르게 나눠 주고, 매일 체크하면서 달성률을 확인할 수 있습니다. 백엔드 없이 브라우저 localStorage에 데이터를 저장합니다.

## 주요 기능

| 기능 | 설명 | 우선순위 |
| --- | --- | --- |
| 과목 입력 폼 | 과목명, 시험일, 총 분량, 단위(강/페이지), 제외 요일, 복습일 사용 여부 입력 | Must |
| 일별 자동 분배 계산 | 오늘 포함 ~ 시험 전날, 제외 요일·복습일을 뺀 공부 가능일에 분량 배분 | Must |
| 체크리스트 | 날짜별로 여러 과목의 할 일을 묶어서 표시 | Must |
| 달성률 실시간 업데이트 | 체크할 때마다 전체·과목별 달성률 즉시 반영 | Must |
| localStorage 저장 | 새로고침·재방문 후에도 데이터 유지 | Must |
| Dashboard | 전체 달성률 게이지, D-Day, 오늘 할 일, 완료 과목 요약 | Should |
| D-Day 긴급도순 정렬 | D-3 이하 빨강, D-7 이하 주황, 그 외 초록 | Should |
| 과목 수정·삭제 | 수정 시 계획 재생성, 삭제 전 확인 | Should |
| 복습일 옵션 | 시험 전날은 분량 없이 복습만 (기본값 켜짐) | Should |
| 밀린 분량 재분배 | 체크하지 못한 분량을 남은 공부일에 다시 배분 | Nice |
| 과목별 필터 | 선택한 과목의 할 일만 보기 | Nice |

### 계산 규칙

1. 기간은 오늘을 포함해 시험 전날까지입니다.
2. 복습일 옵션을 켜면 시험 전날은 '복습'으로 비워 둡니다.
3. 기간에서 제외 요일과 복습일을 뺀 날이 공부 가능일(n일)입니다.
4. 하루 기본량 = ⌊총 분량 / n⌋, 나머지는 앞쪽 날짜부터 1씩 더 배정합니다.
   - 예) 23페이지 ÷ 5일 → 5, 5, 5, 4, 4페이지

## 페이지 구성

| 페이지 | 파일 | 내용 |
| --- | --- | --- |
| Home | `index.html` | 서비스 소개, 사용 방법, '플래너 시작하기' 버튼 |
| Planner | `planner.html` | 과목 입력 폼, 과목 목록, 날짜별 체크리스트 |
| Dashboard | `dashboard.html` | 달성률 게이지, D-Day, 과목별 진행 현황, 완료 과목 |

## 기술 스택

- HTML5, CSS3 (Flexbox, Grid, 반응형)
- Vanilla JavaScript (ES6)
- localStorage
- Vercel (정적 사이트 배포)

## 폴더 구조

```
nomorenight/
├── index.html        # Home
├── planner.html      # Planner
├── dashboard.html    # Dashboard
├── css/style.css
├── js/storage.js     # localStorage 읽기·쓰기, 날짜·진행률 공통 함수
├── js/planner.js     # 계산 알고리즘, 폼, 체크리스트
├── js/dashboard.js   # 달성률 게이지, D-Day, 정렬
└── README.md
```

## 로컬에서 실행하는 방법

빌드 과정이 없는 정적 사이트입니다.

1. 저장소를 내려받습니다.
   ```bash
   git clone https://github.com/mingon77/NoMoreNight.git
   cd NoMoreNight
   ```
2. `index.html`을 브라우저로 열면 바로 실행됩니다.
3. (선택) 로컬 서버로 실행하려면 다음 명령을 쓴 뒤 http://localhost:8000 에 접속합니다.
   ```bash
   python -m http.server 8000
   ```

## 제약사항

- 데이터는 같은 기기의 같은 브라우저에만 저장되며, 다른 기기와 동기화되지 않습니다.
- 브라우저 데이터를 지우면 저장된 계획도 사라집니다.
