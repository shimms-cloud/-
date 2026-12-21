# 로고 SVG 생성: python3 logo.py → logo-red.svg, logo-navy.svg
def logo(bg, flag, flagText, stripe):
    ANT, ROBE, EDGE = '#3a3d45', '#fbfbf8', '#cfd4dc'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
<rect width="600" height="600" fill="{bg}"/>
<g stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".35"><path d="M120 300 H70"/><path d="M128 250 L86 222"/><path d="M128 352 L86 380"/></g>
<path d="M435 560 V70" stroke="#8a6a4f" stroke-width="14" stroke-linecap="round"/>
<path d="M441 78 C490 58 520 108 580 84 V214 C520 238 490 188 441 208 Z" fill="{flag}"/>
<text x="510" y="166" font-family="Apple SD Gothic Neo, Noto Sans KR, sans-serif" font-size="58" font-weight="900" text-anchor="middle" fill="{flagText}">영차</text>
<path d="M215 420 H365 L410 600 H170 Z" fill="{ROBE}" stroke="{EDGE}" stroke-width="6" stroke-linejoin="round"/>
<path d="M250 420 L290 495 L330 420" fill="none" stroke="{EDGE}" stroke-width="7"/>
<path d="M290 495 l-30 45 M290 495 l26 50" stroke="{stripe}" stroke-width="14" stroke-linecap="round"/>
<path d="M352 445 L428 300" stroke="{EDGE}" stroke-width="58" stroke-linecap="round"/><path d="M352 445 L428 300" stroke="{ROBE}" stroke-width="48" stroke-linecap="round"/>
<circle cx="435" cy="282" r="30" fill="{ANT}"/>
<path d="M250 210 Q222 120 168 118 M330 210 Q360 128 404 112" stroke="{ANT}" stroke-width="13" fill="none" stroke-linecap="round"/>
<circle cx="166" cy="118" r="14" fill="{ANT}"/><circle cx="406" cy="112" r="14" fill="{ANT}"/>
<circle cx="290" cy="312" r="112" fill="{ANT}"/>
<path d="M182 248 q-46 -24 -84 -6 q38 10 84 20 z M182 262 q-40 10 -70 46 q34 -20 72 -30 z" fill="#fff" stroke="{EDGE}" stroke-width="3"/>
<rect x="178" y="232" width="224" height="42" rx="21" fill="#fff"/><path d="M182 253 H398" stroke="{stripe}" stroke-width="9"/>
<path d="M226 300 l32 18 l-32 18 M354 300 l-32 18 l32 18" stroke="#fff" stroke-width="11" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="216" cy="360" r="15" fill="#ff9aa5" opacity=".85"/><circle cx="364" cy="360" r="15" fill="#ff9aa5" opacity=".85"/>
<path d="M254 352 Q290 344 326 352 Q326 410 290 414 Q254 410 254 352 Z" fill="#7a1f2b"/><path d="M268 398 Q290 384 312 398 Q300 412 290 412 Q280 412 268 398Z" fill="#ff8a9a"/>
</svg>'''
open('logo-red.svg','w').write(logo('#f04452', '#fff', '#f04452', '#3182f6'))
open('logo-navy.svg','w').write(logo('#1e2a44', '#f2b33d', '#1e2a44', '#f04452'))
