#!/usr/bin/env bash
# Publish the repo and turn on Pages. Needs /tmp/gh_token from the device flow.
set -euo pipefail

TOKEN="$(cat /tmp/gh_token)"
OWNER=Aditya2375
REPO=yield
API=https://api.github.com
AUTH="Authorization: token ${TOKEN}"
ACCEPT="Accept: application/vnd.github+json"
cd /workspace/yield

echo "== create repo"
CODE=$(curl -s -o /tmp/repo.json -w "%{http_code}" -X POST "$API/user/repos" \
  -H "$AUTH" -H "$ACCEPT" \
  -d '{"name":"yield","description":"A study planner that spends your hours where they earn marks.","homepage":"https://aditya2375.github.io/yield/","private":false,"has_issues":true,"has_wiki":false,"has_projects":false,"auto_init":false}')
echo "http $CODE"
if [ "$CODE" != "201" ] && [ "$CODE" != "422" ]; then cat /tmp/repo.json; exit 1; fi

echo "== push"
printf 'https://x-access-token:%s@github.com\n' "$TOKEN" > /tmp/gh-cred
chmod 600 /tmp/gh-cred
git -c credential.helper='store --file=/tmp/gh-cred' push "https://github.com/${OWNER}/${REPO}.git" HEAD:main
git -c credential.helper='store --file=/tmp/gh-cred' push "https://github.com/${OWNER}/${REPO}.git" HEAD:main --tags || true

echo "== topics"
curl -s -o /dev/null -X PUT "$API/repos/${OWNER}/${REPO}/topics" -H "$AUTH" -H "$ACCEPT" \
  -d '{"names":["study-planner","students","education","vanilla-js","local-first","hackathon"]}'

echo "== pages"
curl -s -o /tmp/pages.json -w "http %{http_code}\n" -X POST "$API/repos/${OWNER}/${REPO}/pages" \
  -H "$AUTH" -H "$ACCEPT" -d '{"source":{"branch":"main","path":"/"}}' || true
cat /tmp/pages.json

echo "== wait for the build"
for i in $(seq 1 20); do
  STATUS=$(curl -s "$API/repos/${OWNER}/${REPO}/pages/builds/latest" -H "$AUTH" -H "$ACCEPT" | python3 -c "import sys,json;d=json.load(sys.stdin);print(d.get('status','?'))" 2>/dev/null || echo "?")
  echo "build: $STATUS"
  [ "$STATUS" = "built" ] && break
  sleep 10
done

echo "== check the live page"
for i in $(seq 1 10); do
  CODE=$(curl -s -o /tmp/live.html -w "%{http_code}" "https://${OWNER,,}.github.io/${REPO}/" || true)
  echo "live http $CODE"
  if [ "$CODE" = "200" ] && grep -q "Yield" /tmp/live.html; then
    echo "LIVE https://${OWNER,,}.github.io/${REPO}/"
    exit 0
  fi
  sleep 10
done
echo "page not serving yet"
exit 1
