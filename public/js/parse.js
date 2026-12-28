// "점심 9000, 커피 4500"처럼 적은 글을 항목으로 나눈다.
const NUM = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)`;
const DIG = '일이삼사오육칠팔구';
const HAN = String.raw`[일이삼사오육칠팔구십백천만]+(?:\s?[일이삼사오육칠팔구십백천]+)?\s?원`;
// 띄어 쓴 "1만 2천"도 한 금액으로 본다. "2잔", "1+1" 같은 작은 맨숫자는 금액이 아니다.
const AMOUNT = new RegExp(
  String.raw`(?<![\d.,+])(${NUM})\s?만(?:\s?(${NUM})\s?(천)?)?\s?원?|(?<![\d.,+])(${NUM})\s?천(?:\s?(\d{1,3})(?=\s?원))?\s?원?|(?<![\d.,+])(${NUM})(\s?원)?(?![\d+])|(?<=^|\s)(${HAN})`, 'g');
const n = (s) => Number(s.replaceAll(',', ''));

function hangul(s) {
  const part = (t) => {
    let total = 0, cur = 0;
    for (const ch of t) {
      const i = DIG.indexOf(ch);
      if (i >= 0) cur = i + 1;
      else { total += (cur || 1) * { 십: 10, 백: 100, 천: 1000 }[ch]; cur = 0; }
    }
    return total + cur;
  };
  const t = s.replace(/[\s원]/g, ''), i = t.indexOf('만');
  return i < 0 ? part(t) : (i ? part(t.slice(0, i)) : 1) * 10000 + part(t.slice(i + 1));
}

function amounts(text) {
  const out = [];
  for (const m of text.matchAll(AMOUNT)) {
    let v;
    if (m[1]) v = n(m[1]) * 10000 + (m[2] ? n(m[2]) * (m[3] ? 1000 : 1) : 0);
    else if (m[4]) v = n(m[4]) * 1000 + (m[5] ? n(m[5]) : 0);
    else if (m[6]) { v = n(m[6]); if (v < 100 && !m[7]) continue; }
    else v = hangul(m[8]);
    if (v > 0) out.push({ v: Math.round(v), s: m.index, e: m.index + m[0].length });
  }
  return out;
}

const clean = (s) => s.replace(/^[\s,.·:=-]+|[\s,.·:=-]+$/g, '').replace(/\s+/g, ' ');

export function parse(text) {
  const out = [];
  for (const chunk of text.split(/\n|,(?!\d{3}(?!\d))|\/(?!\d)/)) {
    const list = amounts(chunk);
    if (!list.length) continue;
    const front = !clean(chunk.slice(0, list[0].s)); // 금액을 먼저 적은 경우
    list.forEach((a, i) => {
      const name = front ? chunk.slice(a.e, list[i + 1]?.s) : chunk.slice(list[i - 1]?.e ?? 0, a.s);
      out.push({ name: clean(name) || '이름 없음', amount: a.v });
    });
  }
  return out;
}

export const CATS = ['식비', '카페', '교통', '생활', '쇼핑', '문화', '건강', '미용', '여행', '선물', '배움', '기타'];
const WORDS = {
  카페: '커피 카페 스타벅스 스벅 메가 이디야 컴포즈 투썸 빽다방 라떼 아메리카노 디저트 케이크 빵 베이커리 간식 아이스크림 과자 음료',
  교통: '택시 버스 지하철 교통 주유 기름 주차 톨비 통행료 하이패스 쏘카 따릉이 킥보드 정비 세차',
  생활: '마트 장보기 이마트 홈플러스 코스트코 쿠팡 다이소 휴지 세제 생필품 빨래 세탁 관리비 반찬',
  쇼핑: '옷 신발 가방 무신사 지그재그 올리브영 화장품 쇼핑 자라 유니클로 악세서리',
  문화: '영화 공연 전시 책 도서 게임 노래방 넷플릭스 뮤지컬 콘서트 볼링 방탈출 찜질방',
  건강: '병원 약국 약 치과 헬스 필라테스 요가 운동 영양제 안과 한의원 피부과',
  미용: '미용실 머리 네일 염색 파마 커트 왁싱',
  여행: '호텔 숙소 펜션 항공 비행기 기차 ktx srt 여행 렌트카 에어비앤비 모텔',
  선물: '선물 축의금 조의금 부의금 꽃 꽃다발 생일 용돈',
  배움: '강의 수업 학원 인강 클래스 자격증 시험',
  식비: '점심 저녁 아침 밥 식사 배달 배민 요기요 쿠팡이츠 치킨 피자 고기 삼겹살 국밥 김밥 라면 편의점 술 맥주 소주 회 초밥 떡볶이 햄버거 맥도날드 외식 식당 파스타 야식 브런치',
};
const PAIRS = Object.entries(WORDS).flatMap(([cat, s]) => s.split(' ').map((w) => [w, cat])).sort((a, b) => b[0].length - a[0].length);
export const learnKey = (name) => name.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 30);

export function categorize(name, learned = {}) {
  const key = learnKey(name);
  if (Object.hasOwn(learned, key)) return learned[key];
  const tokens = key.split(' ');
  // 한 글자 단어는 "약속", "회사" 같은 오인을 막으려고 단독으로 쓴 경우만 본다.
  return PAIRS.find(([w]) => (w.length === 1 ? tokens.includes(w) : key.includes(w)))?.[1] ?? '기타';
}
