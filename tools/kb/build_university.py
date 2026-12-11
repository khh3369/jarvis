#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🏛️ 대학 전공 — 계열별 '실제로 널리 쓰이는' 표준 전공서적과 선수과목 로드맵.

원칙: 존재를 확인할 수 있는 표준 교재만 수록합니다. 판본·출판사는 바뀌므로
      '대표 판본'으로만 적고, 장 번호는 판본에 따라 달라진다고 명시합니다.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import edition, write_edition, build_index, today_kst

DATE = today_kst()

MAJORS = [
    {
        "id": "cs", "name": "컴퓨터·AI", "emoji": "💻",
        "roadmap": ["이산수학·프로그래밍 기초", "자료구조·알고리즘", "컴퓨터구조·운영체제·네트워크", "데이터베이스·컴파일러", "AI·머신러닝·딥러닝", "대규모 시스템·LLM 응용"],
        "books": [
            {"title": "Discrete Mathematics and Its Applications", "authors": "Kenneth H. Rosen", "level": "1학년", "why": "논리·집합·관계·그래프·귀납법. 알고리즘 증명의 언어를 만듭니다.", "topics": ["명제 논리와 증명", "집합·함수·수열", "관계와 그래프", "경우의 수와 이산 확률", "부울 대수"], "prereq": []},
            {"title": "Structure and Interpretation of Computer Programs (SICP)", "authors": "Harold Abelson, Gerald Jay Sussman", "level": "1학년", "why": "추상화·재귀·고차 함수로 '계산'을 보는 눈. 언어가 아니라 사고방식을 가르칩니다.", "topics": ["프로시저 추상화", "데이터 추상화", "모듈성과 객체", "메타언어적 추상화(인터프리터)"], "prereq": ["프로그래밍 기초"]},
            {"title": "Introduction to Algorithms (CLRS)", "authors": "Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein", "level": "2학년", "why": "알고리즘의 표준 사전. 점근 분석부터 NP-완전성까지.", "topics": ["점근 표기와 재귀식", "정렬·분할정복", "해시·이진 탐색 트리", "동적 계획법·탐욕법", "그래프(최단경로·최소신장트리·최대흐름)", "NP-완전성과 근사"], "prereq": ["이산수학", "자료구조"]},
            {"title": "Computer Organization and Design", "authors": "David A. Patterson, John L. Hennessy", "level": "2학년", "why": "코드가 하드웨어에서 어떻게 도는지. 성능·파이프라인·메모리 계층.", "topics": ["명령어 집합", "산술 연산", "프로세서 파이프라인", "메모리 계층과 캐시", "병렬성"], "prereq": ["디지털 논리"]},
            {"title": "Operating System Concepts", "authors": "Abraham Silberschatz, Peter B. Galvin, Greg Gagne", "level": "2~3학년", "why": "프로세스·스레드·동기화·메모리·파일시스템의 고전.", "topics": ["프로세스와 스레드", "CPU 스케줄링", "동기화와 교착상태", "가상 메모리", "파일시스템과 입출력"], "prereq": ["컴퓨터구조"]},
            {"title": "Computer Networks", "authors": "Andrew S. Tanenbaum, David J. Wetherall", "level": "2~3학년", "why": "계층별로 네트워크를 이해하는 표준서.", "topics": ["물리·데이터링크 계층", "MAC과 이더넷", "네트워크·전송 계층(TCP/UDP)", "응용 계층(HTTP·DNS)", "네트워크 보안"], "prereq": []},
            {"title": "Database System Concepts", "authors": "Abraham Silberschatz, Henry F. Korth, S. Sudarshan", "level": "3학년", "why": "관계 모델·SQL·정규화·트랜잭션·동시성의 표준.", "topics": ["관계 모델과 SQL", "정규화", "저장·인덱스(B+트리)", "트랜잭션과 회복", "동시성 제어"], "prereq": ["자료구조"]},
            {"title": "Compilers: Principles, Techniques, and Tools", "authors": "Alfred V. Aho, Monica S. Lam, Ravi Sethi, Jeffrey D. Ullman", "level": "3학년", "why": "'드래곤 북'. 언어를 기계가 이해하는 과정을 끝까지.", "topics": ["어휘·구문 분석", "의미 분석과 타입", "중간 코드 생성", "최적화", "코드 생성"], "prereq": ["오토마타·형식언어"]},
            {"title": "Introduction to the Theory of Computation", "authors": "Michael Sipser", "level": "2~3학년", "why": "오토마타·계산가능성·복잡도. 무엇이 계산 가능한지의 경계.", "topics": ["유한 오토마타·정규 언어", "문맥자유 문법", "튜링 기계", "결정불가능성", "복잡도 클래스 P/NP"], "prereq": ["이산수학"]},
            {"title": "Artificial Intelligence: A Modern Approach", "authors": "Stuart Russell, Peter Norvig", "level": "3학년", "why": "AI의 지도. 탐색·추론·학습·에이전트를 한 틀로.", "topics": ["탐색과 게임", "제약 만족", "확률 추론·베이즈망", "기계학습 개요", "에이전트와 계획"], "prereq": ["알고리즘", "확률"]},
            {"title": "Deep Learning", "authors": "Ian Goodfellow, Yoshua Bengio, Aaron Courville", "level": "3~4학년", "why": "딥러닝의 이론적 기초(역전파·정규화·최적화).", "topics": ["선형대수·확률 기초", "순전파·역전파", "정규화와 최적화", "합성곱·순환 신경망", "생성 모델"], "prereq": ["선형대수", "미적분", "확률"]},
            {"title": "Pattern Recognition and Machine Learning", "authors": "Christopher M. Bishop", "level": "3~4학년", "why": "베이즈 관점의 머신러닝 정석.", "topics": ["확률 분포와 지수족", "선형 회귀·분류", "커널·SVM", "그래프 모델", "EM·변분 추론"], "prereq": ["확률", "선형대수"]},
            {"title": "Speech and Language Processing", "authors": "Daniel Jurafsky, James H. Martin", "level": "3~4학년", "why": "NLP·LLM의 표준 교재(3판은 온라인 공개).", "topics": ["언어 모델·n-gram", "품사·구문 분석", "단어 임베딩", "신경망 NLP", "트랜스포머와 LLM"], "prereq": ["확률", "머신러닝"]},
            {"title": "Designing Data-Intensive Applications", "authors": "Martin Kleppmann", "level": "4학년·실무", "why": "분산 시스템·저장소·스트림 처리의 실무 지도.", "topics": ["신뢰성·확장성·유지보수", "데이터 모델과 질의 언어", "복제·분할", "트랜잭션", "배치·스트림 처리"], "prereq": ["데이터베이스", "네트워크"]},
        ],
    },
    {
        "id": "math-sci", "name": "수학·자연과학", "emoji": "🔬",
        "roadmap": ["미적분·선형대수(1학년)", "해석학·대수학·확률(2학년)", "물리·화학·생물 기초(1~2학년)", "전공 심화(3~4학년)", "세미나·연구"],
        "books": [
            {"title": "Calculus", "authors": "Michael Spivak", "level": "1학년", "why": "미적분을 증명으로 다시 세우는 책. 해석학으로 가는 다리.", "topics": ["실수와 함수", "극한·연속", "미분의 정리들", "적분", "급수"], "prereq": []},
            {"title": "Thomas' Calculus", "authors": "George B. Thomas, Maurice D. Weir, Joel Hass", "level": "1학년", "why": "계산 중심의 표준 미적분 교재. 공학·자연계 공통.", "topics": ["미분과 응용", "적분법", "급수", "다변수 미적분", "벡터 해석"], "prereq": []},
            {"title": "Introduction to Linear Algebra", "authors": "Gilbert Strang", "level": "1학년", "why": "직관과 응용 중심의 선형대수 입문.", "topics": ["행렬과 소거", "벡터공간", "직교성", "고유값·대각화", "특이값 분해"], "prereq": []},
            {"title": "Linear Algebra Done Right", "authors": "Sheldon Axler", "level": "2학년", "why": "행렬식 없이 선형사상을 중심으로 다시 보는 선형대수.", "topics": ["벡터공간·기저", "선형사상", "고유값·내적공간", "연산자 이론"], "prereq": ["미적분"]},
            {"title": "Principles of Mathematical Analysis", "authors": "Walter Rudin", "level": "2학년", "why": "'베이비 루딘'. 해석학의 표준.", "topics": ["실수계", "수열·급수", "연속·미분", "리만-스틸체스 적분", "균등수렴"], "prereq": ["미적분", "논리와 증명"]},
            {"title": "Abstract Algebra", "authors": "David S. Dummit, Richard M. Foote", "level": "2~3학년", "why": "군·환·체의 표준 교재.", "topics": ["군과 부분군", "환·아이디얼", "체와 갈루아 이론", "가군", "실베스터·스미스 정규형"], "prereq": ["선형대수"]},
            {"title": "Introduction to Probability", "authors": "Dimitri P. Bertsekas, John N. Tsitsiklis", "level": "2학년", "why": "확률을 직관과 문제로 익히는 공학·CS 표준.", "topics": ["확률공간·조건부확률", "확률변수", "기댓값·분산", "극한 정리", "베이즈 추론"], "prereq": ["미적분"]},
            {"title": "All of Statistics", "authors": "Larry Wasserman", "level": "3학년", "why": "통계 추론을 압축해 빠르게 훑는 책(ML 전공자 필독).", "topics": ["추정", "가설검정", "회귀", "비모수·부트스트랩", "그래프 모델"], "prereq": ["확률"]},
            {"title": "Concrete Mathematics", "authors": "Ronald L. Graham, Donald E. Knuth, Oren Patashnik", "level": "2학년", "why": "이산 수학의 계산 기술(합·점화식·생성함수).", "topics": ["합과 점화식", "정수 함수", "생성함수", "이산 확률", "점근"], "prereq": []},
            {"title": "Fundamentals of Physics", "authors": "David Halliday, Robert Resnick, Jearl Walker", "level": "1학년", "why": "일반물리학의 세계 표준 교재.", "topics": ["역학", "진동과 파동", "열역학", "전기와 자기", "광학·현대물리"], "prereq": ["미적분(병행)"]},
            {"title": "The Feynman Lectures on Physics", "authors": "Richard P. Feynman, Robert B. Leighton, Matthew Sands", "level": "1~2학년", "why": "물리를 '이해'하게 만드는 강의록(온라인 무료 공개).", "topics": ["역학", "복사와 열", "전자기", "양자역학", "통계역학"], "prereq": []},
            {"title": "Introduction to Electrodynamics", "authors": "David J. Griffiths", "level": "2~3학년", "why": "전자기학의 표준 입문서.", "topics": ["정전기", "도체·유전체", "정자기", "맥스웰 방정식", "전자기파"], "prereq": ["일반물리", "벡터해석"]},
            {"title": "Introduction to Quantum Mechanics", "authors": "David J. Griffiths", "level": "3학년", "why": "양자역학의 친절한 표준 입문.", "topics": ["파동함수", "슈뢰딩거 방정식", "수소 원자", "각운동량", "섭동이론"], "prereq": ["선형대수", "미분방정식"]},
            {"title": "Classical Mechanics", "authors": "John R. Taylor", "level": "2~3학년", "why": "라그랑주·해밀턴 역학을 차근차근.", "topics": ["뉴턴 역학", "변분법", "라그랑주 역학", "해밀턴 역학", "강체·진동"], "prereq": ["일반물리", "미적분"]},
            {"title": "Physical Chemistry", "authors": "Peter Atkins, Julio de Paula", "level": "2~3학년", "why": "물리화학의 표준(열역학·양자·동역학).", "topics": ["열역학 법칙", "상평형", "양자화학", "분광학", "반응 속도론"], "prereq": ["일반화학", "미적분"]},
            {"title": "Organic Chemistry", "authors": "Jonathan Clayden, Nick Greeves, Stuart Warren", "level": "2학년", "why": "메커니즘 중심 유기화학의 표준.", "topics": ["결합과 구조", "친핵성 치환·제거", "카보닐 화학", "방향족", "합성 전략"], "prereq": ["일반화학"]},
            {"title": "Campbell Biology", "authors": "Lisa A. Urry, Michael L. Cain, Steven A. Wasserman 외", "level": "1학년", "why": "생물학의 세계 표준 입문서.", "topics": ["세포", "유전학", "진화", "생물 다양성", "생태학"], "prereq": []},
            {"title": "Molecular Biology of the Cell", "authors": "Bruce Alberts, Rebecca Heald, Alexander Johnson 외", "level": "3학년", "why": "세포·분자생물학의 기준서.", "topics": ["막과 수송", "세포 신호전달", "세포골격", "유전자 발현 조절", "암"], "prereq": ["생물학", "생화학"]},
            {"title": "Lehninger Principles of Biochemistry", "authors": "David L. Nelson, Michael M. Cox", "level": "2~3학년", "why": "생화학의 표준 교재.", "topics": ["아미노산·단백질", "효소", "당대사", "지질·산화적 인산화", "유전정보 흐름"], "prereq": ["유기화학"]},
        ],
    },
    {
        "id": "engineering", "name": "공학(전기전자·기계)", "emoji": "⚙️",
        "roadmap": ["미적분·물리·프로그래밍", "회로이론·정역학", "신호와 시스템·열역학", "전자회로·동역학·제어", "설계 프로젝트·전공 심화"],
        "books": [
            {"title": "Signals and Systems", "authors": "Alan V. Oppenheim, Alan S. Willsky", "level": "2학년", "why": "신호·시스템·푸리에·라플라스의 표준.", "topics": ["연속·이산 신호", "LTI 시스템", "푸리에 급수·변환", "라플라스·z 변환", "샘플링"], "prereq": ["미분방정식"]},
            {"title": "Microelectronic Circuits", "authors": "Adel S. Sedra, Kenneth C. Smith", "level": "2~3학년", "why": "전자회로의 표준(다이오드·MOSFET·증폭기).", "topics": ["다이오드", "MOSFET 바이어스", "증폭기 주파수 응답", "연산증폭기", "피드백"], "prereq": ["회로이론"]},
            {"title": "Engineering Mechanics: Statics", "authors": "Russell C. Hibbeler", "level": "1~2학년", "why": "정역학의 표준. 힘·모멘트·평형.", "topics": ["힘 벡터", "평형", "구조물 해석", "마찰", "단면 2차 모멘트"], "prereq": ["일반물리"]},
            {"title": "Engineering Mechanics: Dynamics", "authors": "Russell C. Hibbeler", "level": "2학년", "why": "동역학의 표준. 운동·에너지·충격.", "topics": ["입자 운동학", "뉴턴의 법칙", "일과 에너지", "충격량·운동량", "강체 평면 운동"], "prereq": ["정역학", "미적분"]},
            {"title": "Fundamentals of Engineering Thermodynamics", "authors": "Michael J. Moran, Howard N. Shapiro 외", "level": "2학년", "why": "공학 열역학의 표준.", "topics": ["1·2법칙", "엔트로피", "사이클(랭킨·브레이턴)", "냉동", "연소"], "prereq": ["일반물리", "미적분"]},
            {"title": "Control Systems Engineering", "authors": "Norman S. Nise", "level": "3학년", "why": "제어공학 입문의 표준(전달함수·근궤적·PID).", "topics": ["라플라스 모델링", "전달함수", "안정도(라우스·나이키스트)", "근궤적", "PID 설계"], "prereq": ["신호와 시스템"]},
        ],
    },
    {
        "id": "business", "name": "경영·경제", "emoji": "📈",
        "roadmap": ["경제학 원리·회계 원리", "미시·거시경제학", "통계·계량경제", "재무·투자·마케팅", "전략·사례 연구"],
        "books": [
            {"title": "Principles of Economics", "authors": "N. Gregory Mankiw", "level": "1학년", "why": "경제학 입문의 세계 표준.", "topics": ["수요·공급", "탄력성", "시장 실패", "거시 지표(GDP·물가·실업)", "통화·재정정책"], "prereq": []},
            {"title": "Intermediate Microeconomics: A Modern Approach", "authors": "Hal R. Varian", "level": "2학년", "why": "미시경제학의 표준 교재.", "topics": ["소비자 선택", "생산·비용", "시장 구조", "게임이론", "후생경제학"], "prereq": ["경제학 원리", "미적분"]},
            {"title": "Microeconomic Theory", "authors": "Andreu Mas-Colell, Michael D. Whinston, Jerry R. Green", "level": "대학원", "why": "미시이론의 최고 표준(박사 과정).", "topics": ["선호와 선택", "일반균형", "게임이론", "정보경제학", "사회적 선택"], "prereq": ["미시경제학", "해석학"]},
            {"title": "Macroeconomics", "authors": "Olivier Blanchard", "level": "2~3학년", "why": "거시경제학의 표준(단기·중기·장기 모형).", "topics": ["IS-LM", "노동시장", "필립스 곡선", "경제성장", "개방경제"], "prereq": ["경제학 원리"]},
            {"title": "Principles of Corporate Finance", "authors": "Richard A. Brealey, Stewart C. Myers, Franklin Allen", "level": "3학년", "why": "기업재무의 표준.", "topics": ["현재가치", "위험과 수익", "자본예산", "자본구조", "배당·옵션"], "prereq": ["회계 원리", "통계"]},
            {"title": "Investments", "authors": "Zvi Bodie, Alex Kane, Alan J. Marcus", "level": "3학년", "why": "투자론의 표준(포트폴리오·CAPM·채권·파생).", "topics": ["위험과 수익률", "포트폴리오 이론", "CAPM·APT", "채권·주식 평가", "선물·옵션"], "prereq": ["재무관리"]},
            {"title": "Financial Accounting", "authors": "Jerry J. Weygandt, Paul D. Kimmel, Donald E. Kieso", "level": "1~2학년", "why": "재무회계 입문의 표준.", "topics": ["회계 순환", "재무제표", "자산·부채·자본", "수익 인식", "현금흐름표"], "prereq": []},
            {"title": "Cost Accounting: A Managerial Emphasis", "authors": "Charles T. Horngren, Srikant M. Datar, Madhav V. Rajan", "level": "2~3학년", "why": "원가·관리회계의 표준.", "topics": ["원가 배분", "활동기준원가(ABC)", "예산", "차이 분석", "의사결정"], "prereq": ["재무회계"]},
            {"title": "Marketing Management", "authors": "Philip Kotler, Kevin Lane Keller", "level": "2~3학년", "why": "마케팅의 표준 교과서.", "topics": ["시장 세분화·포지셔닝", "4P", "브랜드", "가격 전략", "디지털 마케팅"], "prereq": []},
            {"title": "Competitive Strategy", "authors": "Michael E. Porter", "level": "3~4학년", "why": "산업 구조와 경쟁 전략의 고전.", "topics": ["5-force", "원가 우위·차별화", "진입 장벽", "경쟁자 분석", "전략적 포지션"], "prereq": ["경영학 원론"]},
            {"title": "Introductory Econometrics", "authors": "Jeffrey M. Wooldridge", "level": "3학년", "why": "계량경제의 표준 입문(회귀·내생성).", "topics": ["단순·다중 회귀", "가설검정", "이분산·자기상관", "도구변수", "패널 데이터"], "prereq": ["통계"]},
            {"title": "International Economics: Theory and Policy", "authors": "Paul R. Krugman, Maurice Obstfeld, Marc J. Melitz", "level": "3학년", "why": "국제무역·금융의 표준.", "topics": ["비교우위", "무역 정책", "환율 결정", "국제 수지", "통화 통합"], "prereq": ["미시·거시"]},
        ],
    },
    {
        "id": "humanities-law", "name": "인문·사회·법학", "emoji": "⚖️",
        "roadmap": ["고전 읽기·논증 글쓰기", "철학·사회학·정치학 원전", "법학 기초(헌법·민법)", "전공 심화·세미나", "논문·사례 연구"],
        "books": [
            {"title": "The Norton Anthology of English Literature", "authors": "Stephen Greenblatt 외 편집", "level": "1~2학년", "why": "영문학 정전의 표준 앤솔로지.", "topics": ["중세·르네상스", "17~18세기", "낭만주의", "빅토리아 시대", "20세기 이후"], "prereq": []},
            {"title": "Nicomachean Ethics", "authors": "Aristotle", "level": "1학년", "why": "행복·덕·중용. 윤리학의 출발점.", "topics": ["최고선과 행복", "덕의 정의", "중용", "실천적 지혜", "우정과 관조"], "prereq": []},
            {"title": "Critique of Pure Reason", "authors": "Immanuel Kant", "level": "3학년", "why": "인식론의 분수령. 무엇을 알 수 있는가.", "topics": ["선험적 감성론(시공)", "오성의 범주", "이율배반", "선험적 변증론"], "prereq": ["서양철학사"]},
            {"title": "The Protestant Ethic and the Spirit of Capitalism", "authors": "Max Weber", "level": "2학년", "why": "근대 자본주의와 종교 윤리의 관계.", "topics": ["칼뱅주의와 소명", "금욕과 축적", "관료제", "근대화 논쟁"], "prereq": []},
            {"title": "Suicide: A Study in Sociology", "authors": "Émile Durkheim", "level": "2학년", "why": "사회학적 방법론의 고전(통계로 사회를 본 첫 시도).", "topics": ["자살률과 사회적 사실", "이기적·이타적·아노미적 자살", "사회 통합", "방법론"], "prereq": []},
            {"title": "Capital: A Critique of Political Economy", "authors": "Karl Marx", "level": "3학년", "why": "정치경제학 비판의 고전.", "topics": ["상품과 가치", "잉여가치", "자본 축적", "공황", "노동일"], "prereq": ["경제학 원리"]},
            {"title": "A Theory of Justice", "authors": "John Rawls", "level": "3학년", "why": "정의론의 현대 고전(원초적 입장·차등 원리).", "topics": ["원초적 입장", "무지의 베일", "정의의 두 원칙", "반성적 평형", "공적 이성"], "prereq": ["윤리학"]},
            {"title": "The Concept of Law", "authors": "H. L. A. Hart", "level": "1~2학년", "why": "법철학·법학의 표준 입문.", "topics": ["1차·2차 규칙", "승인 규칙", "법과 도덕", "재판의 불확정성"], "prereq": []},
            {"title": "Law's Empire", "authors": "Ronald Dworkin", "level": "3학년", "why": "법해석 논쟁의 핵심(법은 '해석'이다).", "topics": ["규칙과 원칙", "해석주의", "성실성(fidelity)", "사법 재량 비판"], "prereq": ["법철학"]},
            {"title": "The Structure of Scientific Revolutions", "authors": "Thomas S. Kuhn", "level": "2학년", "why": "패러다임·정상과학·과학혁명.", "topics": ["패러다임", "정상과학", "위기와 혁명", "공약불가능성"], "prereq": []},
            {"title": "헌법학원론", "authors": "성낙인", "level": "1~2학년", "why": "국내 헌법학의 대표 교과서(판본 갱신 잦음).", "topics": ["헌법 총론", "기본권", "통치구조", "헌법재판"], "prereq": []},
            {"title": "민법총칙", "authors": "곽윤직", "level": "1~2학년", "why": "국내 민법의 고전 표준서(판본·개정 확인 필요).", "topics": ["권리와 의무", "법률행위", "대리", "무효·취소", "소멸시효"], "prereq": []},
        ],
    },
    {
        "id": "medicine-life", "name": "의약·생명", "emoji": "🩺",
        "roadmap": ["해부·생리·생화학", "병리·약리·미생물", "임상 각과", "임상실습", "전공의·연구"],
        "books": [
            {"title": "Gray's Anatomy for Students", "authors": "Richard L. Drake, A. Wayne Vogl, Adam W. M. Mitchell", "level": "1학년", "why": "해부학의 표준 입문서.", "topics": ["몸통", "팔·다리", "머리·목", "신경계", "영상 해부"], "prereq": []},
            {"title": "Guyton and Hall Textbook of Medical Physiology", "authors": "John E. Hall", "level": "1~2학년", "why": "생리학의 세계 표준.", "topics": ["세포·막 수송", "신경·근육", "심혈관", "호흡·신장", "내분비"], "prereq": ["해부학"]},
            {"title": "Ganong's Review of Medical Physiology", "authors": "Kim E. Barrett 외", "level": "1~2학년", "why": "요약·정리 중심 생리학(시험 대비에 강함).", "topics": ["신경 생리", "순환", "소화·대사", "내분비·생식"], "prereq": []},
            {"title": "Bates' Guide to Physical Examination and History Taking", "authors": "Lynn S. Bickley", "level": "2학년", "why": "문진·신체진찰의 표준. 임상실습 전 필독.", "topics": ["문진과 병력", "계통별 신체진찰", "정상과 이상 소견", "임상 추론"], "prereq": ["해부학", "생리학"]},
            {"title": "Robbins & Cotran Pathologic Basis of Disease", "authors": "Vinay Kumar, Abul K. Abbas, Jon C. Aster", "level": "2~3학년", "why": "병리학의 표준.", "topics": ["세포 손상·적응", "염증·재생", "종양", "혈액·면역", "장기별 병리"], "prereq": ["생리·생화학"]},
            {"title": "Katzung's Basic & Clinical Pharmacology", "authors": "Bertram G. Katzung", "level": "3학년", "why": "약리학의 표준.", "topics": ["약동학·약력학", "자율신경 약물", "심혈관 약물", "항생제", "항암제"], "prereq": ["생리학"]},
            {"title": "Harrison's Principles of Internal Medicine", "authors": "Joseph Loscalzo 외 편집", "level": "3~4학년", "why": "내과학의 기준서.", "topics": ["증상 접근", "감염", "심혈관·호흡기", "소화기·신장", "종양·혈액"], "prereq": ["병리·약리"]},
        ],
    },
]

SRC_BOOKS = [
    {"name": "MIT OpenCourseWare — Computer Science curriculum", "url": "https://ocw.mit.edu/search/?d=Electrical%20Engineering%20and%20Computer%20Science", "note": "6.006(알고리즘)·6.033(시스템) 등 교재 목록 대조"},
    {"name": "Berkeley CS 위키 — Course guides", "url": "https://guide.berkeley.edu/courses/compsci/", "note": "CS61A(SICP 계열)·CS61B·CS170 교재 대조"},
    {"name": "MIT OCW — Physics (8.01·8.02)", "url": "https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/", "note": "Halliday·Resnick·Walker 및 Kleppner 대조"},
    {"name": "Harvard Economics — Undergraduate courses", "url": "https://economics.harvard.edu/undergraduate-program", "note": "Mankiw·Varian·Mas-Colell 계열 교재 대조"},
    {"name": "The Feynman Lectures on Physics (공식 무료판)", "url": "https://www.feynmanlectures.caltech.edu/", "note": "Caltech 공식 공개"},
]

def build_uni():
    ed = edition(
        "university", DATE,
        "대학 전공 표준서적 · 계열별 로드맵",
        "컴퓨터·AI · 수학·자연과학 · 공학 · 경영·경제 · 인문·사회·법학 · 의약·생명",
        "각 계열에서 실제로 널리 쓰이는 표준 전공서적만 골라, 선수 과목과 학습 순서를 붙였습니다. 책 제목을 누르면 그 책의 핵심 주제로 AI 심화 학습을 요청할 수 있습니다.",
        sections=[
            {"heading": "이 서가를 쓰는 법", "bullets": [
                "**한 권을 3단으로** — ① 목차(무엇을 다루나) ② 핵심 장 1~2개 정독 ③ 연습문제·증명 다시 풀기.",
                "**선수 과목을 건너뛰지 않기** — 예: 딥러닝 전에 선형대수·확률·미적분. 건너뛰면 3장에서 막힙니다.",
                "**한국어 판본이 있어도 원서 병행** — 용어(예: eigenvalue, gradient)를 영어로 아는 것이 논문 읽기에 필수입니다.",
                "**장 번호는 판본마다 다릅니다** — 아래 '핵심 주제'로 목차를 찾으세요.",
            ]},
            {"heading": "계열별 공통 뼈대", "bullets": [
                "**컴퓨터·AI** — 이산수학 → 자료구조/알고리즘 → 컴퓨터구조·OS·네트워크 → DB·컴파일러 → AI·ML·딥러닝 → 분산 시스템.",
                "**수학·자연과학** — 미적분·선형대수 → 해석학·대수학·확률 → 물리(역학·전자기·양자) / 화학(물리·유기) / 생물(세포·분자).",
                "**공학** — 미적분·물리 → 회로·정역학 → 신호와 시스템·열역학 → 전자회로·동역학·제어 → 설계.",
                "**경영·경제** — 경제 원리·회계 → 미시·거시 → 통계·계량 → 재무·투자·마케팅 → 전략.",
                "**인문·사회·법학** — 고전 읽기·논증 → 철학·사회학·정치학 → 법학 기초(헌법·민법) → 해석·사례.",
                "**의약·생명** — 해부·생리·생화학 → 병리·약리 → 임상 각과 → 실습.",
            ]},
        ],
        majors=MAJORS,
        tags=["전공서적", "로드맵", "선수과목"],
        sources=SRC_BOOKS,
        limits="표준 교재의 '존재'만 확인해 수록했습니다. 최신 판본·번역서 유무·강의 채택 여부는 학교마다 다르니 수강 전 강의계획서를 확인하세요.",
    )
    return write_edition(ed)


if __name__ == "__main__":
    print("written:", build_uni())
    idx = build_index()
    print([(f["id"], f["editions"]) for f in idx["fields"]])
