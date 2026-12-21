import { recovery, parseLeverage, scene } from './calc.js';

// shortcut: 대표 종목 몇 개만 넣은 샘플 목록이다. 한·미 전체 목록은 데이터 출처가 정해지면 교체한다.
const ETFS = [
  ['TQQQ', 'ProShares UltraPro QQQ'], ['SQQQ', 'ProShares UltraPro Short QQQ'],
  ['QLD', 'ProShares Ultra QQQ'], ['QID', 'ProShares UltraShort QQQ'],
  ['SOXL', 'Direxion Daily Semiconductor Bull 3X Shares'], ['SOXS', 'Direxion Daily Semiconductor Bear 3X Shares'],
  ['UPRO', 'ProShares UltraPro S&P500'], ['SPXU', 'ProShares UltraPro Short S&P500'],
  ['122630', 'KODEX 레버리지'], ['114800', 'KODEX 인버스'], ['252670', 'KODEX 200선물인버스2X'],
].map(([ticker, name]) => ({ ticker, name }));

const $ = (id) => document.getElementById(id);
const store = (k, v) => (v === undefined ? JSON.parse(localStorage.getItem(k) || 'null') : localStorage.setItem(k, JSON.stringify(v)));

const COMFORT = [
  ['괜찮아요.', '같이 숫자부터 차근차근 확인해 봐요.'],
  ['많이 속상했죠.', '따뜻한 차 한 잔 건넬게요. 천천히 봐요.'],
  ['옆에 조용히 있을게요.', '오늘도 수고했어요.'],
  ['숫자가 무거운 날이에요.', '지금은 그냥 곁에 있을게요.'],
];
const CHEER = [['👏', '짝짝짝!'], ['💪', '영차영차!'], ['🔥', '불꽃 영차영차!'], ['🪨', '다 같이 영차영차!']];

if (!store('seen')) { $('intro').showModal(); $('ok').onclick = () => { store('seen', true); $('intro').close(); }; }

function search() {
  const q = $('q').value.trim().toLowerCase();
  const hits = q ? ETFS.filter((e) => (e.ticker + e.name).toLowerCase().includes(q)).slice(0, 6) : [];
  $('hits').replaceChildren(...hits.map((e) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `${e.ticker} <small></small>`;
    b.querySelector('small').textContent = e.name;
    b.onclick = () => { $('q').value = `${e.ticker} ${e.name}`; $('hits').replaceChildren(); setLeverage(e.name); };
    return b;
  }));
  setLeverage($('q').value);
}
function setLeverage(name) {
  const L = parseLeverage(name);
  $('L').value = L !== null && $('L').querySelector(`[value="${L}"]`) ? String(L) : '';
}
$('q').oninput = search;

function renderRecent() {
  const list = store('recent') || [];
  $('recent').replaceChildren(...list.map((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${p.name.split(' ')[0]} ${p.buy}→${p.cur}`;
    b.onclick = () => { $('q').value = p.name; $('L').value = p.L; $('buy').value = p.buy; $('cur').value = p.cur; $('form').requestSubmit(); };
    return b;
  }));
}

$('form').onsubmit = (e) => {
  e.preventDefault();
  const L = Number($('L').value), buy = Number($('buy').value), cur = Number($('cur').value);
  const r = recovery(buy, cur, L);
  $('result').hidden = false;
  if (!r) return;

  if (r.recovered) {
    $('ant').innerHTML = '<span class="who">🐜</span>';
    $('say').textContent = '이미 내 매수가 이상이에요.';
    $('big').textContent = '본전 이상';
    $('detail').textContent = '';
  } else {
    const { comfort, cheer } = scene(r.loss, r.under);
    const pct = (x) => (Math.abs(x) * 100).toFixed(1);
    const mode = cheer < 0 ? 'calm' : `c${cheer}`;
    $('ant').className = `ant ${mode}`;
    $('ant').innerHTML = `<span class="who">🐜</span>${cheer < 0 ? '' : `<span class="fx">${CHEER[cheer][0]}</span>`}`;
    $('say').innerHTML = '';
    $('say').append(COMFORT[comfort][0], Object.assign(document.createElement('span'), { textContent: cheer < 0 ? COMFORT[comfort][1] : `${COMFORT[comfort][1]} ${CHEER[cheer][1]}` }));
    $('big').textContent = L > 0 ? `본주가 +${pct(r.under)}% 오르면 본전` : `본주가 −${pct(r.under)}% 내리면 본전`;
    $('detail').textContent = `현재 손실 −${pct(r.loss)}% · ETF 자체는 +${pct(r.etf)}% 올라야 해요. 꾸준한 경로를 가정한 최소 기준이라, 변동성이 크면 더 필요할 수 있어요.`;
  }

  const rec = { name: $('q').value || '직접 입력', L: $('L').value, buy, cur };
  store('recent', [rec, ...(store('recent') || []).filter((p) => p.name !== rec.name || p.buy !== buy || p.cur !== cur)].slice(0, 5));
  renderRecent();
};
renderRecent();
