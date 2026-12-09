#!/usr/bin/env python3
"""GitHub 실제 호출 확인 — 자동화 도구 · Jarvis OS 후보의 스타/활동/라이선스.
   실행: python3 tools/check-github-live.py"""
import json, urllib.request, urllib.parse

def get(url):
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "jarvis-one-check"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)

def search(q, n=5):
    return get("https://api.github.com/search/repositories?" + urllib.parse.urlencode({"q": q, "sort": "stars", "order": "desc", "per_page": n}))

def repo(full):
    return get("https://api.github.com/repos/" + full)

print("== GitHub 실제 검색: jarvis os / jarvisos")
for q in ["jarvis os", "jarvisos", "automation workflow", "android automation"]:
    try:
        d = search(q, 4)
        print(f"[{q}] total={d.get('total_count')}")
        for i in d.get("items", [])[:4]:
            lic = (i.get("license") or {}).get("spdx_id")
            print(f"   {i['full_name']:<38} ★{i['stargazers_count']:<7} push {i['pushed_at'][:10]}  {lic}  archived={i['archived']}")
    except Exception as e:
        print(f"[{q}] 오류: {e}")

print("\n== 앱에 넣은 도구 실제 확인")
for full in ["termux/termux-app", "RikkaApps/Shizuku", "SuperMonster003/AutoJs6", "termux/termux-tasker",
             "Genymobile/scrcpy", "n8n-io/n8n", "activepieces/activepieces",
             "openinterpreter/openinterpreter", "Significant-Gravitas/AutoGPT", "browser-use/browser-use"]:
    try:
        d = repo(full)
        lic = (d.get("license") or {}).get("spdx_id")
        print(f"   {d['full_name']:<40} ★{d['stargazers_count']:<7} fork {d['forks_count']:<6} push {d['pushed_at'][:10]}  {lic}  archived={d['archived']}")
    except Exception as e:
        print(f"   {full}: 오류 {e}")
