# 영차개미 로고 생성: cd assets && python3 logo.py → logo-a.svg, logo-b.svg (PNG는 render_logo.cjs)
# 규격(앱인토스): 600×600 정사각, 불투명 배경, 둥근 모서리·투명 금지. 토스 목록에서 원·둥근 사각으로 잘려도 되게 핵심은 가운데 80% 안에 둬요.
# '영차' 글자는 Pretendard Black(OFL)을 패스로 바꾼 것(yeongcha-glyphs.txt)이라 폰트 없이도 똑같이 보여요.
w, d = open('yeongcha-glyphs.txt').read().split('\n', 1)
W = float(w)  # 글자 크기 100 기준 너비

def logo(bg, flag, flag_text, robe_edge, title):
    ANT, WHITE, ACC = '#2B2F38', '#FFFFFF', '#FF5A3C'
    s = 0.62  # 글자 크기 62
    tx, ty = 482 - W * s / 2, 172
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img" aria-label="{title}">
<rect width="600" height="600" fill="{bg}"/>
<g transform="translate(48 40) scale(0.86)">
<!-- 깃대와 깃발 -->
<path d="M410 92 V470" stroke="{WHITE}" stroke-width="32" stroke-linecap="round"/>
<path d="M410 92 V470" stroke="{ANT}" stroke-width="16" stroke-linecap="round"/>
<path d="M418 96 C462 82 500 112 548 96 V206 C500 222 462 192 418 206 Z" fill="{flag}"/>
<path transform="translate({tx:.1f} {ty}) scale({s})" d="{d}" fill="{flag_text}"/>
<!-- 몸(흰 한복)과 깃대를 쥔 팔 -->
<path d="M160 430 H320 L356 560 H124 Z" fill="{WHITE}" stroke="{robe_edge}" stroke-width="8" stroke-linejoin="round"/>
<path d="M240 430 V470" stroke="{robe_edge}" stroke-width="8" stroke-linecap="round"/>
<path d="M304 440 L398 300" stroke="{robe_edge}" stroke-width="62" stroke-linecap="round"/>
<path d="M304 440 L398 300" stroke="{WHITE}" stroke-width="46" stroke-linecap="round"/>
<circle cx="410" cy="292" r="34" fill="{ANT}" stroke="{WHITE}" stroke-width="8"/>
<!-- 더듬이 -->
<path d="M200 214 Q176 136 128 126 M282 214 Q306 136 354 126" stroke="{WHITE}" stroke-width="32" fill="none" stroke-linecap="round"/>
<circle cx="126" cy="126" r="26" fill="{WHITE}"/><circle cx="356" cy="126" r="26" fill="{WHITE}"/>
<path d="M200 214 Q176 136 128 126 M282 214 Q306 136 354 126" stroke="{ANT}" stroke-width="16" fill="none" stroke-linecap="round"/>
<circle cx="126" cy="126" r="18" fill="{ANT}"/><circle cx="356" cy="126" r="18" fill="{ANT}"/>
<!-- 머리, 머리띠, 얼굴 -->
<circle cx="241" cy="320" r="124" fill="{ANT}" stroke="{WHITE}" stroke-width="10"/>
<rect x="117" y="236" width="248" height="46" rx="23" fill="{WHITE}"/>
<path d="M125 259 H357" stroke="{ACC}" stroke-width="10"/>
<path d="M180 314 l34 20 l-34 20 M302 314 l-34 20 l34 20" stroke="{WHITE}" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M206 378 Q241 370 276 378 Q274 426 241 428 Q208 426 206 378 Z" fill="{WHITE}"/>
</g>
</svg>
'''

open('logo-a.svg', 'w').write(logo('#FFC531', '#FF5A3C', '#FFFFFF', '#D9DDE3', '영차개미 로고: 노란 바탕에 머리띠를 두른 개미가 영차 깃발을 들고 있어요'))
open('logo-b.svg', 'w').write(logo('#3DD6B0', '#FF5A3C', '#FFFFFF', '#B9E9DC', '영차개미 로고: 민트 바탕에 머리띠를 두른 개미가 영차 깃발을 들고 있어요'))
