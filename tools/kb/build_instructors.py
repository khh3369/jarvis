#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🎤 1타 강사 분석 — 공개된 강사 라인업·시그니처 강좌·교수법 설명을 과목별로 정리.

근거는 모두 공개 자료(2026년 보도·공식 사이트·강사 소개 정리글)이며,
'1타' 순위는 해마다 바뀌므로 단정하지 않고 근거와 함께 적습니다.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import edition, write_edition, build_index, today_kst

DATE = today_kst()

INSTRUCTORS = [
    # ------------------------------------------------------------ 국어
    {"subject": "국어", "name": "윤혜정", "org": "EBSi", "free": True,
     "courses": ["윤혜정의 나비효과(개념)", "EBS 수능특강·수능완성 국어"],
     "method": "개념을 '나비효과'라는 비유로 구조화하고, EBS 연계 교재를 어떻게 분석할지에 집중합니다. EBS 대표강사로 6월 모평 출제 경향 분석 강연을 맡아 왔습니다.",
     "mistakes": ["연계 교재를 '읽기'만 하고 지문 구조를 뽑지 않는 것", "개념 강의를 여러 번 돌리며 문제 풀이를 미루는 것"],
     "fit": "개념을 처음 정리하거나, 학교·EBS 교재 중심으로 공부하는 학생",
     "source": "https://www.lecturernews.com/news/articleView.html?idxno=180518"},
    {"subject": "국어", "name": "강민철", "org": "메가스터디",
     "courses": ["강기분(기출 분석)", "새기분(확장)"],
     "method": "기출 분석의 밀도와 판서 흐름으로 독서·문학의 '읽는 방식'을 세우는 스타일.",
     "mistakes": ["기출을 '양'으로만 세는 것", "판서를 받아 적기만 하고 직접 재구성하지 않는 것"],
     "fit": "기출을 깊게 파고들며 독해 습관을 고정하고 싶은 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},
    {"subject": "국어", "name": "김동욱", "org": "메가스터디",
     "courses": ["일Class(본질·개념)", "취Class(체화)"],
     "method": "수능 국어의 본질을 이해시키고, 그 내용을 실제 풀이 감각으로 체화시키는 2단 구조. 설명이 차분하고 논리 전개가 또렷합니다.",
     "mistakes": ["개념만 듣고 '취Class'를 건너뛰는 것", "감으로 풀던 습관을 그대로 두는 것"],
     "fit": "국어를 감각이 아니라 이해로 풀고 싶은 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},
    {"subject": "국어", "name": "이원준", "org": "메가스터디",
     "courses": ["브레인크래커 CC"],
     "method": "독해의 '논리 코드'를 체계화하고 사고 과정을 언어화해 설명합니다.",
     "mistakes": ["스킬만 외우고 지문의 논리 구조를 확인하지 않는 것"],
     "fit": "상위권·재수생 중 읽는 법 자체를 구조적으로 정리하고 싶은 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},
    {"subject": "국어", "name": "김승리", "org": "대성마이맥",
     "courses": ["구조주의 독해 라인"],
     "method": "지문의 구조를 먼저 잡고 문제를 푸는 '구조주의' 독해.",
     "mistakes": ["체화 속도가 느린데 한 시즌을 통째로 매다는 것 — 샘플 강의로 궁합을 먼저 확인"],
     "fit": "이과 상위권처럼 구조적으로 읽는 방식을 선호하는 학생",
     "source": "https://study-know-how.blogspot.com/2026/04/202604megastudy-vs-daesung-vs-etoos-compare.html.html"},
    {"subject": "국어", "name": "박광일", "org": "이투스",
     "courses": ["독서(비문학) 강의"],
     "method": "독서 강의로 알려진 강사로 2025년 이투스에 영입되었습니다.",
     "mistakes": ["독서 지문을 '감'으로 읽고 근거를 표시하지 않는 것"],
     "fit": "독서 파트를 따로 보강하고 싶은 학생",
     "source": "https://namu.wiki/w/%EC%9D%B4%ED%88%AC%EC%8A%A4"},
    {"subject": "국어", "name": "김민정", "org": "이투스",
     "courses": ["대치동 현장 강의 업로드"],
     "method": "현장 강의를 그대로 올리는 방식으로 호평을 받으며 1타 자리에 올랐습니다.",
     "mistakes": ["현장 호흡을 따라가지 못하면 녹화 강의보다 효율이 떨어질 수 있음"],
     "fit": "현장감 있는 수업을 원하는 학생",
     "source": "https://namu.wiki/w/%EC%9D%B4%ED%88%AC%EC%8A%A4"},

    # ------------------------------------------------------------ 수학
    {"subject": "수학", "name": "현우진", "org": "메가스터디",
     "courses": ["시발점(기초 개념)", "뉴런(실전 개념)", "드릴(문제 풀이)", "킬링캠프(실전 모의)"],
     "method": "개념→실전개념→문제풀이→모의고사로 이어지는 단계형 커리큘럼. 압축과 전개로 끌고 갑니다.",
     "mistakes": ["수준에 맞지 않게 중간 단계부터 시작하는 것", "강의만 듣고 복습·문제량을 확보하지 않는 것"],
     "fit": "한 강사의 커리큘럼을 끝까지 따라가며 개념부터 실전까지 잡고 싶은 학생",
     "source": "https://ohsho30.tistory.com/entry/%EC%88%98%ED%95%99-1%ED%83%80-%EA%B0%95%EC%82%AC-%EB%B9%84%EA%B5%90%EF%BD%9C%EC%8B%9C%EB%8C%80%EC%9D%B8%EC%9E%AC%C2%B7%EB%A9%94%EA%B0%80%EC%8A%A4%ED%84%B0%EB%94%94%C2%B7%EB%8C%80%EC%84%B1%C2%B7%EC%9D%B4%ED%88%AC%EC%8A%A4-%EC%88%98%ED%95%99-%EA%B0%95%EC%82%AC-%ED%8A%B9%EC%A7%95-%EC%A0%95%EB%A6%AC"},
    {"subject": "수학", "name": "김기현", "org": "메가스터디",
     "courses": ["IDEA(개념)", "기출생각집(2·3점/4점)", "CONNECTION(개념↔문제)"],
     "method": "개념을 사고의 흐름으로 잡고, 문항 난도별로 기출을 정리해 연결합니다.",
     "mistakes": ["개념과 문제를 따로 공부해 연결이 안 되는 것"],
     "fit": "정갈한 개념 정리와 '생각의 연결'을 원하는 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},
    {"subject": "수학", "name": "한석원", "org": "대성마이맥",
     "courses": ["정석 계열 커리큘럼"],
     "method": "오랫동안 '정석' 계열로 알려진 대성 수학의 대표 라인.",
     "mistakes": ["기본 개념을 건너뛰고 어려운 문제부터 손대는 것"],
     "fit": "기본기를 단단히 다지고 싶은 학생",
     "source": "https://ohsho30.tistory.com/entry/%EC%88%98%ED%95%99-1%ED%83%80-%EA%B0%95%EC%82%AC-%EB%B9%84%EA%B5%90%EF%BD%9C%EC%8B%9C%EB%8C%80%EC%9D%B8%EC%9E%AC%C2%B7%EB%A9%94%EA%B0%80%EC%8A%A4%ED%84%B0%EB%94%94%C2%B7%EB%8C%80%EC%84%B1%C2%B7%EC%9D%B4%ED%88%AC%EC%8A%A4-%EC%88%98%ED%95%99-%EA%B0%95%EC%82%AC-%ED%8A%B9%EC%A7%95-%EC%A0%95%EB%A6%AC"},
    {"subject": "수학", "name": "정승제", "org": "이투스",
     "courses": ["개념 기본(노베이스 대상)", "담금질(상위권 대비 신규)"],
     "method": "쉬운 설명과 동기부여로 '수학을 다시 시작하는 용기'를 주는 스타일. 최근에는 노베이스 이미지를 벗기 위해 상위권용 강좌를 개설했습니다.",
     "mistakes": ["기초를 다진 뒤 문제량을 늘리지 않는 것", "쉬운 강의에만 머무는 것"],
     "fit": "수학 기초가 부족하거나 수포자에서 다시 시작하는 학생",
     "source": "https://namu.wiki/w/%EC%9D%B4%ED%88%AC%EC%8A%A4"},
    {"subject": "수학", "name": "이미지", "org": "대성마이맥",
     "courses": ["친절 개념 → 실전 문제풀이"],
     "method": "부드럽게 시작해 뒤로 갈수록 실전 문제로 끌고 가는 '성장형' 수업.",
     "mistakes": ["친절한 설명에 익숙해져 스스로 문제를 안 푸는 것"],
     "fit": "3등급→2등급, 2등급→1등급을 노리는 중상위권",
     "source": "https://ohsho30.tistory.com/entry/%EC%88%98%ED%95%99-1%ED%83%80-%EA%B0%95%EC%82%AC-%EB%B9%84%EA%B5%90%EF%BD%9C%EC%8B%9C%EB%8C%80%EC%9D%B8%EC%9E%AC%C2%B7%EB%A9%94%EA%B0%80%EC%8A%A4%ED%84%B0%EB%94%94%C2%B7%EB%8C%80%EC%84%B1%C2%B7%EC%9D%B4%ED%88%AC%EC%8A%A4-%EC%88%98%ED%95%99-%EA%B0%95%EC%82%AC-%ED%8A%B9%EC%A7%95-%EC%A0%95%EB%A6%AC"},
    {"subject": "수학", "name": "심주석", "org": "EBSi", "free": True,
     "courses": ["EBS 수학 개념·수능완성", "6월 모평 분석 강연"],
     "method": "단원별 출제 경향을 정리해 주고, EBS 연계교재와 기출 중심 학습을 강조합니다.",
     "mistakes": ["출제 경향 확인 없이 문제집만 푸는 것"],
     "fit": "EBS 교재로 무료로 수학을 정리하려는 학생",
     "source": "https://www.lecturernews.com/news/articleView.html?idxno=180518"},

    # ------------------------------------------------------------ 영어
    {"subject": "영어", "name": "조정식", "org": "메가스터디",
     "courses": ["믿어봐! 문장 읽는 법을 알려줄게", "구문·독해·유형 강좌"],
     "method": "기초부터 실전까지 흐름이 분명한 단계형 커리큘럼. 문장 단위 해석 정확도를 끌어올린 뒤 빈칸·순서·삽입으로 연결합니다.",
     "mistakes": ["해석이 흔들리는데 유형 문제부터 푸는 것", "단계를 건너뛰고 실전 강좌로 가는 것"],
     "fit": "영어를 어디서부터 시작할지 모르거나 해석·시간 관리가 불안한 학생",
     "source": "https://ohsho30.tistory.com/entry/%EC%98%81%EC%96%B4-1%ED%83%80-%EA%B0%95%EC%82%AC-%EB%B9%84%EA%B5%90%EF%BD%9C%EC%8B%9C%EB%8C%80%EC%9D%B8%EC%9E%AC%C2%B7%EB%A9%94%EA%B0%80%EC%8A%A4%ED%84%B0%EB%94%94%C2%B7%EB%8C%80%EC%84%B1%C2%B7%EC%9D%B4%ED%88%AC%EC%8A%A4-%EC%98%81%EC%96%B4-%EA%B0%95%EC%82%AC-%ED%8A%B9%EC%A7%95-%EC%A0%95%EB%A6%AC"},
    {"subject": "영어", "name": "이명학", "org": "대성마이맥",
     "courses": ["구문·독해(빈칸 특화)"],
     "method": "'문장을 읽는 기준'을 잡아 주는 스타일. 긴 문장에서 끊어 읽는 기준을 세우고 지문 이해로 연결합니다.",
     "mistakes": ["단어만 외우고 문장 구조를 정리하지 않는 것", "근거 없이 감으로 선지를 고르는 것"],
     "fit": "단어는 아는데 긴 문장에서 해석이 꼬이는 2~3등급 학생",
     "source": "https://ohsho30.tistory.com/entry/%EC%98%81%EC%96%B4-1%ED%83%80-%EA%B0%95%EC%82%AC-%EB%B9%84%EA%B5%90%EF%BD%9C%EC%8B%9C%EB%8C%80%EC%9D%B8%EC%9E%AC%C2%B7%EB%A9%94%EA%B0%80%EC%8A%A4%ED%84%B0%EB%94%94%C2%B7%EB%8C%80%EC%84%B1%C2%B7%EC%9D%B4%ED%88%AC%EC%8A%A4-%EC%98%81%EC%96%B4-%EA%B0%95%EC%82%AC-%ED%8A%B9%EC%A7%95-%EC%A0%95%EB%A6%AC"},
    {"subject": "영어", "name": "주혜연", "org": "이투스(EBSi 출신)", "free": False,
     "courses": ["기초 문법·어휘·독해", "EBS 수능완성 영어(과거 EBSi)"],
     "method": "부담 없이 시작하는 친절한 설명. 기초 문법과 독해 습관을 만드는 데 강점.",
     "mistakes": ["친절한 강의에 머물러 실전 시간 관리 훈련을 안 하는 것"],
     "fit": "영어를 오래 놓았거나 중하위권에서 다시 시작하는 학생",
     "source": "https://namu.wiki/w/%EC%9D%B4%ED%88%AC%EC%8A%A4"},
    {"subject": "영어", "name": "김기훈", "org": "메가스터디",
     "courses": ["어휘·구문"],
     "method": "어휘와 구문의 '터줏대감'으로 불리는 라인.",
     "mistakes": ["어휘를 한 번만 돌리고 복습을 안 하는 것"],
     "fit": "어휘·구문 기본기를 확실히 잡고 싶은 학생",
     "source": "https://study-know-how.blogspot.com/2026/04/202604megastudy-vs-daesung-vs-etoos-compare.html.html"},
    {"subject": "영어", "name": "김동하", "org": "이투스",
     "courses": ["구문·독해"],
     "method": "2026년 시대인재에서 이투스로 옮겨 반년 만에 1타 자리에 올랐다는 정리(나무위키, 2026-12-04 갱신).",
     "mistakes": ["소속·라인업은 자주 바뀌므로 공식 사이트에서 최신 확인"],
     "fit": "최근 이투스 영어 라인을 선호하는 학생",
     "source": "https://namu.wiki/w/%EC%9D%B4%ED%88%AC%EC%8A%A4"},

    # ------------------------------------------------------------ 한국사
    {"subject": "한국사", "name": "최태성", "org": "EBSi(큰별쌤)·이투스",
     "courses": ["별별한국사", "EBS 한국사"],
     "method": "스토리텔링으로 시대 흐름을 잡는 방식. '큰별쌤'으로 널리 알려져 있습니다.",
     "mistakes": ["연표 없이 사건만 외우는 것"],
     "fit": "한국사를 처음부터 흐름으로 잡고 싶은 학생",
     "source": "https://m.blog.naver.com/merryhunter/224165899577"},
    {"subject": "한국사", "name": "이다지", "org": "메가스터디",
     "courses": ["한국사 20강의 기적", "6강의 기적"],
     "method": "스토리텔링 압축 정리와 시험 직전 회독용 강좌로 알려져 있습니다.",
     "mistakes": ["압축 강의만 듣고 사료·연표 문제를 안 풀어 보는 것"],
     "fit": "단기간에 한국사 등급을 올려야 하는 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},

    # ------------------------------------------------------------ 사회탐구
    {"subject": "사회탐구", "name": "윤성훈", "org": "메가스터디",
     "courses": ["불후의 명강(사회·문화)"],
     "method": "개념 압축과 자료 분석. 사회문화의 대표 라인으로 정리됩니다.",
     "mistakes": ["개념만 외우고 표·그래프 해석 훈련을 안 하는 것"],
     "fit": "사회문화를 선택한 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},
    {"subject": "사회탐구", "name": "김종익", "org": "메가스터디",
     "courses": ["잘 생긴 개념완성(생활과 윤리)"],
     "method": "생활과 윤리를 개념 압축과 사례 중심으로 정리합니다.",
     "mistakes": ["철학자·이론 이름만 외우고 사례 적용을 못 하는 것"],
     "fit": "생활과 윤리를 선택한 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},
    {"subject": "사회탐구", "name": "이지영", "org": "이투스",
     "courses": ["생활과 윤리·사회문화"],
     "method": "이투스 사회탐구의 대표 라인으로 정리됩니다.",
     "mistakes": ["선택 과목별 출제 비중을 확인하지 않는 것"],
     "fit": "이투스에서 사탐을 듣는 학생",
     "source": "https://duckieduck.tistory.com/2"},
    {"subject": "사회탐구", "name": "박봄", "org": "EBSi", "free": True,
     "courses": ["박봄의 사회·문화 패턴", "EBS 수능완성 사탐"],
     "method": "EBS 수능완성 사탐 강의를 맡아 개념 요약·문항 풀이를 제공합니다.",
     "mistakes": ["EBS 교재를 '연계'로만 보고 개념을 건너뛰는 것"],
     "fit": "EBS 교재로 사탐을 정리하려는 학생",
     "source": "https://www.lecturernews.com/news/articleView.html?idxno=180826"},

    # ------------------------------------------------------------ 과학탐구
    {"subject": "과학탐구", "name": "배기범", "org": "메가스터디",
     "courses": ["필수본(물리학)"],
     "method": "물리 개념을 구조화해 정리하는 대표 라인.",
     "mistakes": ["공식만 외우고 상황 그림을 그리지 않는 것"],
     "fit": "물리학Ⅰ·Ⅱ를 선택한 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},
    {"subject": "과학탐구", "name": "백호", "org": "메가스터디",
     "courses": ["섬세한 개념완성", "상크스(생명과학)"],
     "method": "생명과학의 추론을 강화하는 스타일로 정리됩니다.",
     "mistakes": ["용어 암기에 치우쳐 유전 추론 연습을 안 하는 것"],
     "fit": "생명과학Ⅰ·Ⅱ를 선택한 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},
    {"subject": "과학탐구", "name": "고석용", "org": "메가스터디",
     "courses": ["킬러문항 극복 특강(화학)"],
     "method": "화학 킬러 문항 대응에 초점을 둔 강좌로 정리됩니다.",
     "mistakes": ["양적 관계 계산을 손으로 확인하지 않는 것"],
     "fit": "화학Ⅰ·Ⅱ 고난도 문항을 노리는 학생",
     "source": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html"},
    {"subject": "과학탐구", "name": "오지훈", "org": "메가스터디",
     "courses": ["지구과학 개념·실전"],
     "method": "지구과학의 대표 라인으로 정리됩니다.",
     "mistakes": ["그래프·지도 문제를 눈으로만 보고 넘기는 것"],
     "fit": "지구과학Ⅰ·Ⅱ를 선택한 학생",
     "source": "https://duckieduck.tistory.com/2"},
]

SRC_INST = [
    {"name": "메가스터디 2026 과목별 일타강사·시그니처 강의 정리", "url": "https://www.infoman119.com/2026/03/megastudy-top-instructors-2026-signature-courses.html", "note": "2026-03-28 · 강좌명·특징(2차 정리 자료)"},
    {"name": "메가 vs 대성 vs 이투스 비교 (2026-04-17)", "url": "https://study-know-how.blogspot.com/2026/04/202604megastudy-vs-daesung-vs-etoos-compare.html.html", "note": "과목별 라인업·강사 이동(2차 정리 자료)"},
    {"name": "영어 1타 강사 비교 (2026-05-16)", "url": "https://ohsho30.tistory.com/entry/%EC%98%81%EC%96%B4-1%ED%83%80-%EA%B0%95%EC%82%AC-%EB%B9%84%EA%B5%90%EF%BD%9C%EC%8B%9C%EB%8C%80%EC%9D%B8%EC%9E%AC%C2%B7%EB%A9%94%EA%B0%80%EC%8A%A4%ED%84%B0%EB%94%94%C2%B7%EB%8C%80%EC%84%B1%C2%B7%EC%9D%B4%ED%88%AC%EC%8A%A4-%EC%98%81%EC%96%B4-%EA%B0%95%EC%82%AC-%ED%8A%B9%EC%A7%95-%EC%A0%95%EB%A6%AC", "note": "조정식·이명학·주혜연 수업 특징(2차 정리 자료)"},
    {"name": "수학 1타 강사 비교 (2026-05-13)", "url": "https://ohsho30.tistory.com/entry/%EC%88%98%ED%95%99-1%ED%83%80-%EA%B0%95%EC%82%AC-%EB%B9%84%EA%B5%90%EF%BD%9C%EC%8B%9C%EB%8C%80%EC%9D%B8%EC%9E%AC%C2%B7%EB%A9%94%EA%B0%80%EC%8A%A4%ED%84%B0%EB%94%94%C2%B7%EB%8C%80%EC%84%B1%C2%B7%EC%9D%B4%ED%88%AC%EC%8A%A4-%EC%88%98%ED%95%99-%EA%B0%95%EC%82%AC-%ED%8A%B9%EC%A7%95-%EC%A0%95%EB%A6%AC", "note": "현우진·이미지·정승제 커리큘럼 특징"},
    {"name": "나무위키 — 이투스 (2026-12-04 갱신)", "url": "https://namu.wiki/w/%EC%9D%B4%ED%88%AC%EC%8A%A4", "note": "이투스 강사 라인업·영입 이력(위키, 2차 자료)"},
    {"name": "EBS 2026학년도 대입 학습전략설명회 보도", "url": "https://www.lecturernews.com/news/articleView.html?idxno=180518", "note": "EBS 대표강사 윤혜정·심주석, 수능완성 강사진(한병훈·정유빈·주혜연·박봄·양은혜)"},
]


def build_inst():
    subjects = {}
    for i in INSTRUCTORS:
        subjects.setdefault(i["subject"], []).append(i)
    secs = []
    for subj in ["국어", "수학", "영어", "한국사", "사회탐구", "과학탐구"]:
        rows = []
        for x in subjects.get(subj, []):
            rows.append([x["name"], x["org"], ", ".join(x["courses"]), x["method"], " / ".join(x["mistakes"])])
        secs.append({"heading": "%s — 대표 강사와 강의 특징" % subj,
                     "table": {"head": ["강사", "소속", "대표 강좌", "교수법 특징", "자주 하는 실수"], "rows": rows}})
    secs.insert(0, {"heading": "1타를 고르는 기준 (먼저 읽으세요)", "bullets": [
        "**'1타'는 마케팅 지표입니다.** 매출·브랜드 1위가 내 성적 1위를 보장하지 않습니다. 강사의 설명 방식과 내 수준의 궁합이 먼저입니다.",
        "**무료로 시작할 수 있습니다.** EBSi는 전 과목 무료(교재비만)이고, 수능 연계 교재의 실질 반영률이 높습니다. 사설 인강은 유료 샘플 1~2강을 꼭 들어 보고 결정하세요.",
        "**소속은 자주 바뀝니다.** 강사 이적·영입이 매년 있으므로(예: 2025~2026 이투스 영입, 대성→메가 이적) 결제 전 공식 사이트에서 확인하세요.",
        "**강의보다 복습이 성적을 만듭니다.** 강의 1시간 = 복습 1시간 + 문제 풀이 1시간으로 계획하세요.",
    ]})
    secs.append({"heading": "과목별 학습 전략 요약", "bullets": [
        "**국어** — 기출 1회독 뒤 '왜 틀렸는지'를 유형별로 분류. 독서는 문단별 핵심문장 표시, 문학은 갈래별 감상 용어 정리.",
        "**수학** — 개념→기출→오답 3단. 오답은 '개념/조건/계산/시간'으로 원인 분류. 4점 문항은 풀이를 쓰고 검산.",
        "**영어** — 매일 1지문 정밀 해석 + 어휘 30개. 듣기는 매일 15분. 빈칸·순서·삽입은 근거 문장 표시.",
        "**한국사** — 연표 1장에 시대별 키워드. 사료 문제는 '누가·언제·무엇을'로 정리.",
        "**사탐** — 개념 3회독 + 표·그래프 문제. 선택 과목별 출제 비중을 확인.",
        "**과탐** — 개념 + 상황 그림. 계산은 손으로 끝까지. 킬러 문항은 '조건→식→답' 순서로 연습.",
    ]})
    ed = edition(
        "instructors", DATE,
        "과목별 1타 강사 강의 분석",
        "EBSi(무료) · 메가스터디 · 대성마이맥 · 이투스 — 공개된 라인업·시그니처 강좌·교수법 정리",
        "공개 자료로 확인한 2026년 기준 과목별 대표 강사 라인업과 강의 특징입니다. 강사별 '자주 하는 실수'는 공개된 강의 소개·정리글에서 뽑았고, 순위는 단정하지 않았습니다.",
        sections=secs,
        tags=["1타강사", "EBSi", "메가스터디", "대성마이맥", "이투스"],
        sources=SRC_INST,
        limits="소속·강좌명은 2차 정리 자료(블로그·위키) 기준이므로 실제와 다를 수 있습니다. 결제 전 각 사이트의 공식 강좌 페이지에서 확인하세요. '1타' 표기는 시장 인지도이며 학습 효과의 보증이 아닙니다.",
    )
    ed["instructors"] = INSTRUCTORS
    return write_edition(ed)


if __name__ == "__main__":
    print("written:", build_inst())
    idx = build_index()
    print([(f["id"], f["editions"], f["items"]) for f in idx["fields"]])
