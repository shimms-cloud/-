# 영차개미 로고 생성: cd assets && python3 logo.py → logo-a.svg, logo-b.svg (PNG는 render_logo.cjs)
# 규격(앱인토스): 600×600 정사각, 불투명 배경, 둥근 모서리·투명 금지. 토스 목록에서 원·둥근 사각으로 잘려도 되게 핵심은 가운데 80% 안에 둬요.
# '영차' 글자는 Pretendard Black(OFL)을 패스로 바꾼 것(yeongcha-glyphs.txt)이라 폰트 없이도 똑같이 보여요.
w, d = open('yeongcha-glyphs.txt').read().split('\n', 1)
W = float(w)  # 글자 크기 100 기준 너비

def logo(bg, flag, flag_text, title):
    # 앱 안 개미(src/scene.js)와 같은 디자인: 흑갈색 몸, 머리·가슴·배 세 마디, 꺾인 더듬이, 코랄 머리띠, 웃는 눈
    ANT, SHINE, WHITE, ACC, PINK = '#3A302C', '#5E4F48', '#FFFFFF', '#FF5A3C', '#FF8C98'
    s = 0.62  # 글자 크기 62
    tx, ty = 482 - W * s / 2, 172
    # 어두운 목록에서도 윤곽이 보이게 흰 테두리를 먼저 깔고 그 위에 색을 칠해요
    def limb(d, w):
        return (f'<path d="{d}" stroke="{WHITE}" stroke-width="{w + 16}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
                f'<path d="{d}" stroke="{ANT}" stroke-width="{w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    def blob(tag, attrs):
        return f'<{tag} {attrs} fill="{ANT}" stroke="{WHITE}" stroke-width="10"/>'
    hand = lambda x, y: f'<circle cx="{x}" cy="{y}" r="30" fill="{ANT}" stroke="{WHITE}" stroke-width="8"/><circle cx="{x - 8}" cy="{y - 9}" r="8" fill="{SHINE}"/>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img" aria-label="{title}">
<rect width="600" height="600" fill="{bg}"/>
<g transform="translate(48 12) scale(0.86)">
<!-- 깃대와 깃발 -->
<path d="M410 92 V560" stroke="{WHITE}" stroke-width="32" stroke-linecap="round"/>
<path d="M410 92 V560" stroke="{ANT}" stroke-width="16" stroke-linecap="round"/>
<path d="M418 96 C462 82 500 112 548 96 V206 C500 222 462 192 418 206 Z" fill="{flag}"/>
<path transform="translate({tx:.1f} {ty}) scale({s})" d="{d}" fill="{flag_text}"/>
<!-- 다리(가슴에서 나와 배 양옆으로) -->
{limb("M212 450 L150 520 L172 604", 26)}{limb("M268 450 L330 520 L308 604", 26)}
<ellipse cx="166" cy="610" rx="34" ry="18" fill="{ANT}" stroke="{WHITE}" stroke-width="8"/><ellipse cx="314" cy="610" rx="34" ry="18" fill="{ANT}" stroke="{WHITE}" stroke-width="8"/>
<!-- 작은 가운뎃다리 -->
{limb("M200 440 L140 462 L118 500", 18)}{limb("M280 440 L340 462 L362 500", 18)}
<!-- 배(줄무늬)와 가슴 -->
{blob('ellipse', 'cx="240" cy="540" rx="88" ry="76"')}
<path d="M168 520 Q240 548 312 520 M164 566 Q240 594 316 566" stroke="{SHINE}" stroke-width="10" fill="none" stroke-linecap="round"/>
{blob('ellipse', 'cx="240" cy="438" rx="54" ry="46"')}
<!-- 꺾인(ㄱ자) 더듬이 -->
{limb("M204 200 L184 112 L124 84", 16)}{limb("M276 200 L296 112 L356 84", 16)}
<circle cx="122" cy="84" r="22" fill="{ANT}" stroke="{WHITE}" stroke-width="8"/><circle cx="358" cy="84" r="22" fill="{ANT}" stroke="{WHITE}" stroke-width="8"/>
<!-- 머리띠 꼬리(바람에 날려요) -->
<path d="M128 236 Q80 196 40 196 Q74 226 122 254 Z M124 252 Q86 236 48 246 Q86 262 124 272 Z" fill="{ACC}" stroke="{WHITE}" stroke-width="6" stroke-linejoin="round"/>
<!-- 머리 -->
{blob('ellipse', 'cx="240" cy="300" rx="126" ry="116"')}
<ellipse cx="180" cy="232" rx="34" ry="16" fill="{SHINE}" transform="rotate(-20 180 232)"/>
<path d="M116 254 Q240 214 364 254 L364 290 Q240 250 116 290 Z" fill="{ACC}"/>
<!-- 팔: 머리 앞에 그려 손이 가리지 않게. 오른팔은 깃대를 쥐고, 왼팔은 만세 -->
{limb("M282 424 L350 410 L404 318", 24)}{hand(410, 306)}
{limb("M198 424 L112 410 L72 344", 24)}{hand(66, 332)}
<!-- 웃는 얼굴 -->
<path d="M160 322 q26 -36 52 0 M268 322 q26 -36 52 0" stroke="{WHITE}" stroke-width="15" fill="none" stroke-linecap="round"/>
<path d="M202 360 Q240 354 278 360 Q274 414 240 416 Q206 414 202 360 Z" fill="#FF7A8A" stroke="{WHITE}" stroke-width="8" stroke-linejoin="round"/>
<ellipse cx="160" cy="364" rx="20" ry="12" fill="{PINK}" opacity=".85"/><ellipse cx="320" cy="364" rx="20" ry="12" fill="{PINK}" opacity=".85"/>
</g>
</svg>
'''

open('logo-a.svg', 'w').write(logo('#FFC531', '#FF5A3C', '#FFFFFF', '영차개미 로고: 노란 바탕에 머리띠를 두른 갈색 개미가 영차 깃발을 들고 있어요'))
open('logo-b.svg', 'w').write(logo('#3DD6B0', '#FF5A3C', '#FFFFFF', '영차개미 로고: 민트 바탕에 머리띠를 두른 갈색 개미가 영차 깃발을 들고 있어요'))
