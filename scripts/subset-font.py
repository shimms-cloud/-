# 장면(src/scene.js) 문구에 나오는 글자만 담은 둥근 글꼴을 만들어요. 장면 문구를 바꾸면 다시 돌려요.
# pip install fonttools brotli && python3 scripts/subset-font.py Jua-Regular.ttf  (글꼴: github.com/google/fonts/tree/main/ofl/jua)
import re, subprocess, sys
src = re.sub(r'^\s*//.*$|\s// .*$|\{/\*.*?\*/\}', '', open('src/scene.js').read(), flags=re.M)
# 소수점·쉼표는 일부러 빼요: Jua의 소수점이 쉼표처럼 보여서("19,7%") 기본 글꼴로 보여 줘요
chars = {c for c in src if '가' <= c <= '힣'} | set(' 0123456789%+!?ETF')
subprocess.run(['pyftsubset', sys.argv[1], '--text=' + ''.join(sorted(chars)), '--flavor=woff2', '--output-file=src/fonts/jua-scene.woff2'], check=True)
print(len(chars), '글자')
