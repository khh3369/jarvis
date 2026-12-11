#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""지식 도서관(📚 knowledge library) 정적 팩 생성 공통 도구.

- 앱 본체와 분리된 지식 데이터 레이어입니다. web/knowledge/ 아래에만 씁니다.
- 각 '권(edition)'은 분야(field) + 날짜(YYYY-MM-DD) 하나에 대응하고,
  같은 분야·같은 날짜는 새로 쓰지 않고 '덮어써서 최신판'만 남깁니다(중복 방지).
"""
import json, os, re, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KB = os.path.join(ROOT, "web", "knowledge")
ED = os.path.join(KB, "editions")

FIELDS = [
    {"id": "ai-papers",       "name": "AI 논문",      "emoji": "📄", "order": 1, "desc": "arXiv 최신 논문과 AI 표준·동향"},
    {"id": "current-affairs", "name": "시사상식",      "emoji": "📰", "order": 2, "desc": "국내외 헤드라인·경제 지표·시사 용어"},
    {"id": "daily",           "name": "오늘의 복습",   "emoji": "📅", "order": 3, "desc": "매일 1개념·1전략 — 날짜별로 쌓이는 복습 카드"},
    {"id": "elem",            "name": "초등 교과",     "emoji": "🎒", "order": 4, "desc": "2022 개정 교육과정 초등 로드맵"},
    {"id": "middle",          "name": "중등 교과",     "emoji": "🏫", "order": 5, "desc": "중1~3 성취기준·내신·AI 변형 출제 대비"},
    {"id": "high",            "name": "고등 교과",     "emoji": "🎓", "order": 6, "desc": "192학점·선택과목·수능 로드맵"},
    {"id": "university",      "name": "대학 전공",     "emoji": "🏛️", "order": 7, "desc": "계열별 표준 전공서적·선수과목 로드맵"},
    {"id": "instructors",     "name": "1타 강사 분석", "emoji": "🎤", "order": 8, "desc": "과목별 대표 강사 커리큘럼·교수법"},
]
FIELD_BY_ID = {f["id"]: f for f in FIELDS}

KST = datetime.timezone(datetime.timedelta(hours=9))


def today_kst():
    return datetime.datetime.now(KST).strftime("%Y-%m-%d")


def now_kst():
    return datetime.datetime.now(KST).replace(microsecond=0).isoformat()


def edition(field, date, title, subtitle, summary, sections=None, items=None,
            sources=None, tags=None, limits="", grades=None, majors=None):
    f = FIELD_BY_ID[field]
    return {
        "schema": 1,
        "field": field,
        "fieldName": f["name"],
        "emoji": f["emoji"],
        "date": date,
        "title": title,
        "subtitle": subtitle,
        "summary": summary,
        "tags": tags or [],
        "checkedAt": now_kst(),
        "sections": sections or [],
        "items": items or [],
        "sources": sources or [],
        "limits": limits,
        "grades": grades or [],
        "majors": majors or [],
        "library": True,
    }


def write_edition(ed):
    d = os.path.join(ED, ed["field"])
    os.makedirs(d, exist_ok=True)
    p = os.path.join(d, ed["date"] + ".json")
    with open(p, "w", encoding="utf-8") as fh:
        json.dump(ed, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    return p


def all_editions():
    """editions/ 아래의 모든 권을 읽어 (field, date, path, data) 목록으로."""
    out = []
    for field in os.listdir(ED) if os.path.isdir(ED) else []:
        d = os.path.join(ED, field)
        if not os.path.isdir(d):
            continue
        for name in sorted(os.listdir(d)):
            if not name.endswith(".json"):
                continue
            date = name[:-5]
            p = os.path.join(d, name)
            try:
                data = json.load(open(p, encoding="utf-8"))
            except Exception:
                continue
            out.append((field, date, "editions/%s/%s" % (field, name), data))
    out.sort(key=lambda x: (FIELD_BY_ID.get(x[0], {}).get("order", 99), x[1]), reverse=False)
    return out


def build_index(extra_sources=None, note=""):
    eds = all_editions()
    fields = []
    for f in FIELDS:
        mine = [e for e in eds if e[0] == f["id"]]
        dates = sorted({e[1] for e in mine})
        fields.append({
            "id": f["id"], "name": f["name"], "emoji": f["emoji"],
            "desc": f["desc"], "order": f["order"],
            "editions": len(mine), "dates": dates,
            "latest": dates[-1] if dates else "",
            "items": sum(len(e[3].get("items", [])) for e in mine),
        })
    lib_ver = today_kst().replace("-", ".") + ".1"
    idx = {
        "schema": 1,
        "libraryName": "알파 지식 도서관",
        "libraryVersion": lib_ver,
        "updatedAt": now_kst(),
        "appVersionHint": "1.6.3",
        "note": note or "본체(앱)와 분리된 지식 데이터입니다. 앱을 다시 설치하지 않아도 이 폴더의 권만 새로 받아 갱신할 수 있습니다.",
        "fields": fields,
        "editions": [
            {
                "field": field, "date": date, "path": path,
                "title": data.get("title", ""), "summary": data.get("summary", "")[:160],
                "tags": data.get("tags", [])[:6],
                "items": len(data.get("items", [])),
                "checkedAt": data.get("checkedAt", ""),
            }
            for field, date, path, data in eds
        ],
        "sources": extra_sources or [],
    }
    os.makedirs(KB, exist_ok=True)
    with open(os.path.join(KB, "index.json"), "w", encoding="utf-8") as fh:
        json.dump(idx, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    return idx


def kst_date(pub):
    """'Thu, 10 Dec 2026 15:51:00 GMT' → '2026-12-10' (KST 기준)"""
    try:
        from email.utils import parsedate_to_datetime
        dt = parsedate_to_datetime(pub)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return dt.astimezone(KST).strftime("%Y-%m-%d")
    except Exception:
        return ""
