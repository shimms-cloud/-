#!/bin/bash
# data 가지에는 늘 커밋 하나, 파일 하나(etf.json)만 둬요. 내용이 그대로면 아무것도 하지 않아요.
set -euo pipefail
[ -s "$1" ] || exit 0
tree=$(printf '100644 blob %s\tetf.json\n' "$(git hash-object -w "$1")" | git mktree)
if git fetch -q --depth=1 origin data 2>/dev/null && [ "$tree" = "$(git rev-parse 'FETCH_HEAD^{tree}')" ]; then echo "바뀐 내용이 없어요."; exit 0; fi
bot='github-actions[bot]'
commit=$(git -c user.name="$bot" -c user.email="41898282+$bot@users.noreply.github.com" commit-tree "$tree" -m "ETF 목록 $(date -u +%F)")
git push -qf origin "$commit:refs/heads/data"
echo "data 가지에 올렸어요."
