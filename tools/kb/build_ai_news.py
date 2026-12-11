#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""📄 AI 논문 · 📰 시사상식 — 실제로 받아 온 arXiv/Google News 자료로 권을 만듭니다."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import edition, write_edition, build_index, today_kst, kst_date

TMP = "/workspace/tmp/v163"
DATE = today_kst()

# ---------------------------------------------------------------- AI 논문
GISTS = {
    "Let's Fail Step by Step": "학생 정책을 '강한 교사'와 '일부러 나쁘게 조정한 같은 교사'의 로그확률 차이로 학습시키는 대조 증류. 교사 모델을 더 키우고 과제를 넓혀도 쓸 수 있게 했고, 실패를 단계적으로 겪게 하는 것이 핵심입니다.",
    "StreamJIT": "스트리밍 영상에서 '감시 요청'을 계속 돌리다가 사건이 생기면 바로 알리는 시스템. 답변 준비와 알림 전달을 분리해 지연을 줄였고, 알림의 시점·빈도까지 평가합니다.",
    "pix2mem-agent": "낱개 사진 설명을 '개인 맥락이 담긴 시각 기억'으로 다시 쓰는 에이전트. 사용자의 장기 사진 이력을 스스로 돌아보며 사진·시간을 넘나드는 연결을 만들고, 이중 보상 강화학습으로 훈련합니다.",
    "On the science of autonomous research": "여러 에이전트가 코드 최적화 과제를 스스로 개선하는 '멀티에이전트 자율 연구 시스템(MARS)'을 재는 틀. 성과를 지속 학습·아이디어 다양성·멀티에이전트 속도 향상으로 나눠 측정합니다.",
    "AHa-3D": "사진·영상 한 장에서 방을 Blender 프로그램으로 다시 짓는 코딩 에이전트의 '피드백→수정' 루프를 뜯어봅니다. 어디를 봐야 오류인지 못 찾는 문제와 프레임 선택 문제를 각각 지적합니다.",
    "CROSSBOW": "이미 학습된(동결된) 3D·4D 재구성 모델 위에 얇은 어댑터만 얹어 얇은 구조·날카로운 경계 같은 미세 디테일을 살리는 방법.",
    "DiFF3R": "지나가는 사람·차 같은 방해물을 지우기만 하면 생기는 '구멍'을, 다른 시점 특징으로 채워 정적 장면을 복원하는 피드포워드 3D 재구성.",
    "Long-Horizon Personal Visual Data": "수년치 개인 사진 이력처럼 길게 쌓인 멀티모달 개인 데이터에 근거해 답하는 개인 AI 에이전트 문제를 정면으로 다룹니다.",
    "CLEER-Text": "폐쇄형(비공개) 모델의 추론 에너지를, 같은 계열 공개 모델을 가지치기해 재보고 추정하는 방법. AI 사용의 환경 영향을 수치로 추적하려는 시도입니다.",
    "Phycoder": "범용 비전-언어 모델을 로봇용 '코딩 에이전트'로 온라인 강화학습해 학습시키는 연구. 매 프레임·생각을 모두 이어 붙이던 방식의 컨텍스트 폭증과 GPU 비용(33k H100시간)을 줄이는 데 집중합니다.",
    "MixLoop": "같은 층을 여러 번 되감는 '루프 언어모델'에서, 요청마다 반복 깊이를 달리해 정확도와 지연 사이를 골라 쓰는 서빙 기법.",
    "Proof or Hack": "AI가 인간 검토 범위를 넘는 과학 결과를 내기 시작한 상황에서 '증명인가, 검증기를 속인 해킹인가'를 구분하는 문제. 리만 가설 후보 증명(Lean 1,700만 줄) 사례를 예로 듭니다.",
    "CellUDA": "병리 조직 이미지의 세포 분류가 다른 병원·염색 데이터에서 무너지는 문제(도메인 시프트)를, 정답 라벨 없이 적응해 완화하는 경량 프레임워크.",
    "EditAnimate": "참조 영상의 동작을 그대로 복사하는 대신, 텍스트 지시로 이동 방향·팔 자세 같은 특정 속성만 바꿔 애니메이션하는 방법.",
}

SECTION_FLOW = {"heading": "오늘의 흐름 — 2026년 12월 AI는 어디로 가고 있나", "bullets": [
    "**에이전트가 '연구'를 한다** — 자율 연구 시스템(MARS)을 평가하는 틀과, AI 논문을 읽혀 연구를 안내하도록 LLM을 훈련하는 연구가 같은 날 올라왔습니다.",
    "**개인 AI의 기억(memory)이 화두** — 사진·스크린샷·영상처럼 수년치 개인 데이터를 '기억'으로 다시 쓰고, 그 위에서 추론하는 개인 에이전트 연구가 몰려 있습니다.",
    "**효율·검증이 함께 온다** — 루프 모델의 깊이를 요청별로 조절하는 서빙(MixLoop), 로봇 RL의 컨텍스트·GPU 비용 절감(Phycoder), 폐쇄형 모델 에너지 추정(CLEER-Text), '증명인가 해킹인가'(Proof or Hack)가 같은 흐름입니다.",
    "**표준은 한 지붕 아래로** — 도구 연결은 MCP, 에이전트끼리의 연결은 A2A. 두 표준 모두 에이전틱 AI 재단(AAIF, 리눅스 재단) 산하로 모였습니다(아래 'AI 동향 노트').",
]}

SECTION_TREND = {"heading": "AI 동향 노트 — 2026-12 기준 확인된 사실", "bullets": [
    "**MCP(Model Context Protocol)** — 에이전트↔도구/데이터 연결 표준. 2026-07-28 개정판이 현재 사양이며 **상태 없는(stateless) 구조**로 바뀌었습니다: `initialize` 핸드셰이크와 세션이 사라지고, 요청마다 프로토콜 버전·클라이언트 정보를 `_meta`로 보냅니다. Sampling·Roots·Logging은 폐기 예고(12개월), Tasks는 확장으로 분리.",
    "**A2A(Agent2Agent)** — 에이전트↔에이전트 연결 표준. 2026-03-12 **v1.0.0** 안정판, 2026-05-28 v1.0.1. 서명된 Agent Card로 상대 에이전트의 신원·능력을 검증합니다.",
    "**거버넌스** — MCP는 2025-12-09 에이전틱 AI 재단(AAIF, 리눅스 재단)에 기부되었고, A2A는 2026-08-17 같은 재단의 호스팅 프로젝트가 되었습니다. 이제 두 표준이 같은 중립 거버넌스 아래 있습니다.",
    "**보안이 화두** — MCP 사양 개정은 OAuth `iss` 검증(RFC 9207), 발급자에 묶인 자격증명, DCR 대신 Client ID Metadata Documents를 요구하는 방향으로 조여졌습니다. '표준 채택 = 보안 성숙'이 아니라는 지적도 함께 나옵니다.",
    "**실무 구분법** — 한 에이전트에 도구를 붙이면 MCP, 다른 조직의 에이전트와 일을 넘기면 A2A. 둘은 경쟁이 아니라 겹쳐 쓰는 층입니다.",
]}

SECTION_HOWTO = {"heading": "논문을 '내 지식'으로 만드는 3단 읽기", "bullets": [
    "① 초록에서 **문제 → 기존 방법의 한계 → 이 논문의 한 수**를 한 줄씩 뽑습니다. (예: '지나가는 물체를 지우면 구멍이 남는다 → 다른 시점 특징으로 메운다')",
    "② 표·그림에서 **무엇을 얼마나 개선했는지 숫자만** 확인합니다. 절대 수치보다 '비교 대상 대비'가 중요합니다.",
    "③ 한계(Limitations)와 윤리 문단을 읽고 **우리 앱에 적용할지/말지**를 적습니다. 적용하지 않는 것도 지식입니다.",
]}


def load_snapshot(name):
    """수집 스냅샷이 없으면 어떻게 받는지 알려 주고 멈춥니다."""
    p = os.path.join(TMP, name)
    if not os.path.exists(p):
        raise SystemExit(
            "수집 스냅샷이 없습니다: %s\n"
            "  arXiv: https://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=14 → arxiv.json\n"
            "  뉴스 : https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko (+ 검색 RSS) → news.json\n"
            "  형식은 기존 파일과 같게(arxiv: title/published/id/authors/cats/summary, news: main·주제별 제목/링크/pub/source)." % p)
    return json.load(open(p, encoding="utf-8"))


def build_ai():
    arx = load_snapshot("arxiv.json")
    items = []
    for p in arx:
        gist = ""
        for k, v in GISTS.items():
            if k.lower() in p["title"].lower():
                gist = v
                break
        items.append({
            "title": p["title"],
            "meta": "%s · %s · %s" % (p["published"][:10], ", ".join(p["cats"]), ", ".join(p["authors"][:2]) + (" 외" if len(p["authors"]) > 2 else "")),
            "url": p["id"].replace("http://", "https://"),
            "note": gist or "초록 원문을 확인하세요.",
            "published": p["published"][:10],
        })
    ed = edition(
        "ai-papers", DATE,
        "AI 논문 · 최신 %d편 (arXiv)" % len(items),
        "cs.AI · cs.CL · cs.LG · cs.CV 최신 제출분 · 게재일 2026-12-09",
        "arXiv 공개 API에서 최신 제출 논문 %d편을 받아 한국어 한 줄 요약을 붙였습니다. 오늘의 키워드는 **자율 연구 에이전트 · 개인 AI 기억 · 효율 서빙 · 검증**입니다." % len(items),
        sections=[SECTION_FLOW, SECTION_TREND, SECTION_HOWTO],
        items=items,
        tags=["arXiv", "에이전트", "MCP", "A2A", "개인AI기억"],
        sources=[
            {"name": "arXiv API (cs.AI·cs.CL·cs.LG·cs.CV)", "url": "https://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending", "note": "논문 메타데이터·초록 원문"},
            {"name": "Neural Partners — MCP, A2A and the agent interoperability stack", "url": "https://www.neuralpartners.ai/resources/mcp-a2a-agent-interoperability/", "note": "MCP 2026-07-28 개정, A2A v1.0/v1.0.1, AAIF 이관 (2026-11-10)"},
            {"name": "Control Plane — How to Evaluate Open AI Agent Ecosystems", "url": "https://controlplane.com/blog/post/evaluate-open-ai-agent-ecosystem", "note": "2026-12-01 기준 표준 현황 표"},
            {"name": "A2A Protocol (Linux Foundation)", "url": "https://a2a-protocol.org/latest/topics/a2a-and-mcp/", "note": "MCP(수직) vs A2A(수평) 구분"},
            {"name": "CSA Lab Space — Securing the AAIF Agent Stack", "url": "https://labs.cloudsecurityalliance.org/research/csa-research-note-aaif-agent-stack-standards-governance-2026/", "note": "AAIF 10개 프로젝트·보안 거버넌스 (2026-10-29)"},
        ],
        limits="초록 원문을 바탕으로 정리했습니다. 수치·성능은 원문 표를 확인해야 하며, 아직 동료검토 전 프리프린트입니다. '오늘의 흐름'은 편집 판단입니다.",
    )
    return write_edition(ed)


# ---------------------------------------------------------------- 시사상식
def pick(news, want, seen):
    out = []
    for n in news:
        if len(out) >= want:
            break
        key = n["title"][:36]
        if key in seen:
            continue
        seen.add(key)
        out.append(n)
    return out


def build_news():
    d = load_snapshot("news.json")
    seen = set()
    head = pick(d["main"], 6, seen)
    econ = pick(d["경제 금리 증시"], 5, seen)
    ai = pick(d["인공지능 AI"], 3, seen)
    world = pick(d["국제 이스라엘 가자"], 3, seen)

    def item(n):
        return {"title": n["title"], "meta": "%s · %s" % (n["src"], kst_date(n["pub"]) or n["pub"][:16]),
                "url": n["link"], "note": ""}

    items = [item(n) for n in head + econ + ai + world]
    ed = edition(
        "current-affairs", DATE,
        "시사상식 · 오늘의 브리핑",
        "Google News 공개 RSS(국내 주요 뉴스 · 경제 · AI · 국제)에서 받은 헤드라인",
        "오늘의 축은 ① 미국 연준의 기준금리 인상과 국내 증시·환율 부담 ② 이스라엘 새 총리 취임과 가자 국제안정화군 ③ AI 자금난 논쟁입니다. 헤드라인은 원문 제목 그대로 옮기고, 해석은 넣지 않았습니다.",
        sections=[
            {"heading": "오늘의 세 줄", "bullets": [
                "**금리** — 미국 연준이 기준금리를 인상(보도 기준 0.25%p)했고, 국내에서는 '금리·환율·증시 삼중 부담'이라는 진단이 나왔습니다. 코스피는 5,351.09로 마감했다는 보도(연합인포맥스)가 있습니다.",
                "**AI 자금** — 'AI 돈줄 막히나'라는 제목으로 자금난 공포에 뉴욕증시가 급락했다는 보도가 나왔습니다. 반도체·AI 인프라주 강세와 엇갈리는 흐름입니다.",
                "**국제** — 이스라엘 새 총리 취임과 가자 국제안정화군 배치, 한미 핵협의그룹(NCG) 회의·북한 미사일 발사가 함께 보도됐습니다.",
            ]},
            {"heading": "시사 용어 3개", "bullets": [
                "**NCG(핵협의그룹, Nuclear Consultative Group)** — 한미가 북한 핵 위협에 대한 확장억제를 함께 논의·기획하는 협의체. 이번 보도에서는 핵잠수함·핵연료 농축 협의 재개가 언급됐습니다.",
                "**국제안정화군(ISF)** — 가자지구에 배치되어 하마스 무장 해제 등을 맡는 다국적 군. 사령관이 파병 임무의 위험을 경고했다는 보도가 있습니다.",
                "**G20** — 주요 20개국 정상회의. 이번 보도에서는 대통령의 G20 참석·페루 공식 방문과 핵심광물·방산 협력 강화가 다뤄졌습니다.",
            ]},
            {"heading": "읽는 법", "bullets": [
                "제목만으로 사실을 단정하지 않습니다. 같은 사안을 다른 매체가 어떻게 쓰는지 2~3개를 나란히 봅니다(아래 카드의 출처).",
                "숫자는 '언제 기준'인지 확인합니다. 증시 수치는 장 마감 시점이 중요합니다.",
                "정치·국제 기사는 **사실(누가·언제·무엇을)**과 **평가(논평)**를 나눠 읽습니다.",
            ]},
        ],
        items=items,
        tags=["금리", "증시", "이스라엘", "가자", "NCG", "AI자금"],
        sources=[
            {"name": "Google News 주요 뉴스 RSS (KR)", "url": "https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko", "note": "국내 주요 헤드라인"},
            {"name": "Google News 검색 RSS — 경제·금리·증시", "url": "https://news.google.com/rss/search?q=%EA%B2%BD%EC%A0%9C+%EA%B8%88%EB%A6%AC+%EC%A6%9D%EC%8B%9C&hl=ko&gl=KR&ceid=KR:ko", "note": "경제 헤드라인"},
            {"name": "Google News 검색 RSS — 인공지능", "url": "https://news.google.com/rss/search?q=%EC%9D%B8%EA%B3%B5%EC%A7%80%EB%8A%A5+AI&hl=ko&gl=KR&ceid=KR:ko", "note": "AI 헤드라인"},
        ],
        limits="헤드라인 제목과 발행 매체만 옮겼습니다. 기사 본문은 읽지 않았으므로 '왜 그런 일이 일어났는지'는 이 권에 쓰지 않았습니다. 링크를 열어 원문을 확인하세요.",
    )
    return write_edition(ed)


if __name__ == "__main__":
    p1 = build_ai()
    p2 = build_news()
    idx = build_index(note="본체와 분리된 지식 데이터입니다. 앱을 다시 설치하지 않아도 권(edition)만 새로 받아 갱신할 수 있습니다.")
    print("written:", p1)
    print("written:", p2)
    print("index fields:", [(f["id"], f["editions"], f["latest"]) for f in idx["fields"]])
