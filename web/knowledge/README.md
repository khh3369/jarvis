# 📚 알파 지식 도서관 — 데이터 형식과 갱신 방법

본체(앱)와 **분리된** 지식 데이터입니다. 이 폴더의 파일만 추가/교체하면
앱을 다시 빌드하지 않아도 다음 동기화 때 새 권이 내려갑니다.

## 구조

```
knowledge/
  index.json                       ← 매니페스트 (앱이 가장 먼저 읽는 파일)
  editions/<분야>/<YYYY-MM-DD>.json ← 권(edition) 하나 = 분야 + 날짜
```

- 분야 id: `ai-papers` · `current-affairs` · `daily` · `elem` · `middle` · `high` · `university` · `instructors`
- **같은 분야 + 같은 날짜는 한 파일**입니다. 그날 더 좋은 내용이 생기면 **같은 파일을 덮어씁니다**.
  앱도 `field|date` 키로 병합하므로 중복된 권이 쌓이지 않습니다.
- `daily`(오늘의 복습)는 앱이 매일 기기에서 만들기 때문에 정적 파일이 없습니다.

## index.json

```json
{
  "schema": 1,
  "libraryName": "알파 지식 도서관",
  "libraryVersion": "2026.12.11.1",
  "updatedAt": "2026-12-11T10:02:52+09:00",
  "appVersionHint": "1.6.3",
  "fields": [{ "id": "middle", "name": "중등 교과", "emoji": "🏫", "order": 5,
               "editions": 1, "dates": ["2026-12-11"], "latest": "2026-12-11", "items": 0 }],
  "editions": [{ "field": "middle", "date": "2026-12-11", "path": "editions/middle/2026-12-11.json",
                 "title": "…", "summary": "…", "tags": [], "items": 0, "checkedAt": "…" }],
  "sources": []
}
```

## 권(edition) 형식

| 키 | 필수 | 설명 |
| --- | --- | --- |
| `schema`, `field`, `fieldName`, `emoji`, `date` | ✔ | 파일 경로의 분야·날짜와 반드시 일치 |
| `title`, `subtitle`, `summary` | ✔ | 서가 카드와 리더 상단 |
| `checkedAt` | ✔ | ISO 시각. **더 새로운 판이 이깁니다** |
| `sections[]` | ✔ | `{heading, body?, bullets[], table?{head,rows}}` — bullets는 `**굵게**` 허용 |
| `items[]` | | `{title, meta, url, note, published}` — 논문·뉴스 카드 |
| `sources[]` | | `{name, url, note}` — 출처. **반드시 실제 URL** |
| `limits` | ✔ | 이 권에서 확인하지 못한 것·주의점 |
| `grades[]` | | `{grade, subjects:[{name, areas[], units[]}]}` — 교과 서가 |
| `majors[]` | | `{id, name, emoji, roadmap[], books:[{title, authors, level, why, topics[], prereq[]}]}` |
| `instructors[]` | | `{subject, name, org, courses[], method, mistakes[], fit, source}` |
| `exam` | | `{title, period, days[{date, subjects[]}], books[{subject, publisher, author, scope}]}` |

## 생성 도구

```bash
python3 tools/kb/build_ai_news.py      # arXiv·Google News 실측 → AI 논문·시사상식 권
python3 tools/kb/build_curriculum.py   # 2022 개정 교육과정 → 초·중·고 권
python3 tools/kb/build_university.py   # 표준 전공서적 → 대학 전공 권
python3 tools/kb/build_instructors.py  # 공개 라인업 → 1타 강사 권
```

`build_ai_news.py`는 `/workspace/tmp/v163/{arxiv,news}.json`(수집 스냅샷)을 읽습니다.
없으면 먼저 arXiv API·Google News RSS에서 받아 그 경로에 저장하세요.

## 새 날짜의 권을 추가하는 법 (본체 재빌드 없이)

1. `editions/<분야>/<오늘 날짜>.json`을 위 형식으로 저장합니다.
2. `python3 tools/kb/build_ai_news.py` 등을 실행하면 `index.json`이 다시 만들어집니다
   (`build_index()`는 `editions/` 폴더를 그대로 읽습니다).
3. `web/`와 `android/app/src/main/assets/www/`를 동기화하고 푸시합니다.
   APK는 그대로 두어도 웹·앱 모두 다음 `🔄 지식 도서관만 업데이트`에서 새 권을 받습니다.

## 원칙

- 확인하지 않은 수치·출처·인물을 쓰지 않습니다. 모르면 `limits`에 씁니다.
- 개인정보(학교명·이름·연락처)는 **절대 이 폴더에 넣지 않습니다**(공개 저장소입니다).
  개인 설정은 앱의 `🎯 내 서가 설정`(기기 저장, `jarvisOne.knowledgePersonal.v1`)에만 둡니다.
- 교과서 단원명은 출판사별로 다르므로 '대표 단원'으로 적고, 시험 범위는 학교 자료를 그대로 인용합니다.
