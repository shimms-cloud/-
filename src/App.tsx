import { graniteEvent } from '@apps-in-toss/web-framework';
import { colors } from '@toss/tds-colors';
import {
  BottomSheet,
  Button,
  FixedBottomCTA,
  List,
  ListHeader,
  ListRow,
  SegmentedControl,
  Text,
  TextField,
  Top,
} from '@toss/tds-mobile';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Banner } from './Banner';
import { lossAfter, parseLeverage, recovery, scene, timesLike } from './calc.js';
import { searchEtfs } from './etfs.js';
import { stage } from './scene.js';

const LEVERAGES = [
  ['3', '3배'],
  ['2', '2배'],
  ['-1', '−1배'],
  ['-2', '−2배'],
  ['-3', '−3배'],
];
const COMFORT = [
  ['괜찮아요', '같이 숫자부터 차근차근 확인해 봐요.'],
  ['많이 속상했죠', '따뜻한 차 한 잔 건넬게요. 천천히 봐요.'],
  ['옆에 조용히 있을게요', '오늘도 수고했어요.'],
  ['숫자가 무거운 날이에요', '지금은 그냥 곁에 있을게요.'],
];
const CHEER = ['짝짝짝!', '영차영차!', '불꽃 영차영차!', '다 같이 영차영차!'];
const UP = colors.red500; // 국내 증시 관례: 오름은 빨강, 내림은 파랑
const DOWN = colors.blue500;
const NUM = { fontVariantNumeric: 'tabular-nums', textWrap: 'balance' } as const;

type Calc = { name: string; L: number; buy: number; cur: number; today?: number };
// shortcut: 최근 계산은 이 기기 localStorage에만 저장해요. 기기를 바꾸면 사라져요. 로그인을 붙이면 서버 저장으로 바꿔요.
const loadRecent = (): Calc[] => {
  try {
    return JSON.parse(localStorage.getItem('recent') || '[]');
  } catch {
    return [];
  }
};

const pct = (x: number, d = 1) => (Math.abs(x) * 100).toFixed(d);
const signed = (x: number) => `${x >= 0 ? '+' : '−'}${pct(x, 2)}%`;
const num = (s: string) => Number(s.replace(/,/g, ''));
// 비어 있으면 아직 입력 전이라 오류가 아니에요
const badPrice = (s: string) => s.trim() !== '' && !(num(s) > 0);
const badPct = (s: string) => s.trim() !== '' && !Number.isFinite(num(s));

export function App() {
  const [q, setQ] = useState('');
  const [showHits, setShowHits] = useState(false);
  const [L, setL] = useState('');
  const [buy, setBuy] = useState('');
  const [cur, setCur] = useState('');
  const [today, setToday] = useState('');
  const [recent, setRecent] = useState(loadRecent);
  const [calc, setCalc] = useState<Calc | null>(null);
  const [sheet, setSheet] = useState(false);
  const [runs, setRuns] = useState(0); // 계산할 때마다 장면을 새로 그려 애니메이션을 처음부터 재생해요
  const sceneRef = useRef<HTMLDivElement>(null);
  const [variant, setVariant] = useState(() => Math.floor(Math.random() * 4)); // 올라가는 연출 번호
  const [move, setMove] = useState('10');
  const resultRef = useRef<HTMLDivElement>(null);

  // 바텀시트가 열려 있을 때만 뒤로가기를 가로채서 시트를 닫아요. 닫혀 있으면 토스 기본 동작(첫 화면이면 종료)을 따라요.
  useEffect(() => {
    if (!sheet) return;
    try {
      return graniteEvent.addEventListener('backEvent', { onEvent: closeSheet });
    } catch {
      return undefined; // 토스 앱 밖(로컬 브라우저)에서는 이벤트가 없어요
    }
  }, [sheet]);

  // 움직임 줄이기를 켠 사용자는 애니메이션을 끝난 장면으로 바로 보여 줘요
  useEffect(() => {
    const el = sceneRef.current?.querySelector('svg');
    if (!sheet || !el || !matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.pauseAnimations();
    el.setCurrentTime(8); // 한 칸씩 오르는 연출이 6초쯤 끝나요
  }, [sheet, runs]);

  // 시트를 닫으면(버튼·바깥 누르기·뒤로가기 모두) 화면 아래에 생긴 결과 카드로 내려가요
  const closeSheet = () => {
    setSheet(false);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 200);
  };

  const onName = (v: string) => {
    setQ(v);
    setShowHits(true);
    const l = parseLeverage(v);
    if (l !== null && LEVERAGES.some(([k]) => k === String(l))) setL(String(l));
  };

  const run = (c: Calc) => {
    if (!recovery(c.buy, c.cur, c.L)) return;
    if (!calc || Math.sign(calc.L) !== Math.sign(c.L)) setMove(c.L > 0 ? '10' : '-10'); // 인버스는 본주가 내려야 회복해요
    setCalc(c);
    setRuns((n) => n + 1);
    setVariant((v) => (v + 1 + Math.floor(Math.random() * 3)) % 4); // 바로 전과 다른 연출이 나와요
    setSheet(true);
    const next = [c, ...recent.filter((p) => p.name !== c.name || p.buy !== c.buy || p.cur !== c.cur)].slice(0, 5);
    setRecent(next);
    localStorage.setItem('recent', JSON.stringify(next));
  };

  const form: Calc = { name: q.trim() || '직접 입력', L: Number(L), buy: num(buy), cur: num(cur), ...(today.trim() && { today: num(today) / 100 }) };
  const valid = !!L && form.buy > 0 && form.cur > 0 && !badPct(today);
  const hits = showHits ? searchEtfs(q) : [];

  const r = calc && recovery(calc.buy, calc.cur, calc.L);
  let big: ReactNode = '';
  let say = '';
  let sub = '';
  let svg = '';
  if (calc && r) {
    if ('recovered' in r) {
      big = '이미 본전 이상이에요';
      say = '수고했어요!';
      sub = '내 매수가보다 지금 가격이 높아요.';
      svg = stage(0, 0, 0, { buy: calc.buy, cur: calc.cur, L: calc.L, up: calc.L > 0 });
    } else {
      const { comfort, cheer } = scene(r.loss, r.under);
      const up = calc.L > 0;
      big = (
        <>
          본주가 <span style={{ color: up ? UP : DOWN }}>{`${up ? '▲' : '▼'} ${pct(r.under)}%`}</span> {up ? '오르면' : '내리면'} 본전이에요
        </>
      );
      say = COMFORT[comfort][0];
      sub = cheer < 0 || comfort >= 2 ? COMFORT[comfort][1] : `${COMFORT[comfort][1]} ${CHEER[Math.min(cheer, comfort)]}`;
      svg = stage(r.loss, cheer, comfort, { need: r.under, up: calc.L > 0, buy: calc.buy, cur: calc.cur, L: calc.L, variant });
    }
  }

  // 오늘 등락률을 넣었으면 '오늘처럼 몇 번 더' 문구를 만들어요
  const n = calc && r && !('recovered' in r) && calc.today !== undefined ? timesLike(calc.buy, calc.cur, calc.today) : null;
  const todayLine =
    calc?.today === undefined || !r || 'recovered' in r
      ? ''
      : n
        ? `오늘 ${pct(calc.today)}% 올랐네요! 오늘처럼 ${n}번만 더 오르면 본전이에요.`
        : '오늘은 쉬어 가는 날이에요. 내일 다시 영차 해 봐요.';

  const x = Number(move) / 100;
  const after = calc ? lossAfter(calc.buy, calc.cur, calc.L, x) : null;
  const now = calc ? calc.cur / calc.buy - 1 : 0;

  return (
    <div style={{ paddingBottom: 120 }}>
      <Top
        title={<Top.TitleParagraph size={22}>{'본주가 얼마나 움직여야\n본전일까요?'}</Top.TitleParagraph>}
        subtitleBottom={<Top.SubtitleParagraph>레버리지·인버스 ETF 매수가와 지금 가격을 넣어 주세요.</Top.SubtitleParagraph>}
      />

      <TextField
          variant="box"
          label="종목 이름 (선택)"
          labelOption="sustain"
          placeholder="TQQQ, KODEX 레버리지"
          autoComplete="off"
          value={q}
          onChange={(e) => onName(e.target.value)}
          onBlur={() => setTimeout(() => setShowHits(false), 150)}
        />
      {hits.length > 0 && (
        <List>
          {hits.map((e) => (
            <ListRow
              key={e.ticker + e.name}
              onClick={() => {
                setQ(e.ticker ? `${e.ticker} ${e.name}` : e.name);
                setL(String(e.L));
                setShowHits(false);
              }}
              contents={<ListRow.Texts type="2RowTypeA" top={e.ticker || e.name} bottom={e.ticker ? e.name : '국내 상장'} />}
              right={<Text typography="t7" color={e.L > 0 ? UP : DOWN}>{LEVERAGES.find(([k]) => k === String(e.L))?.[1]}</Text>}
            />
          ))}
        </List>
      )}

      <div style={{ paddingTop: 16 }}>
        <Text typography="t7" color={colors.grey600} style={{ padding: '0 24px 8px' }}>
          배수 (음수는 인버스예요)
        </Text>
        <SegmentedControl alignment="fluid" value={L} onChange={setL}>
          {LEVERAGES.map(([k, label]) => (
            <SegmentedControl.Item key={k} value={k}>
              {label}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl>
      </div>

      <div style={{ paddingTop: 8 }}>
        <TextField
          variant="box"
          label="내 매수가 (평단)"
          labelOption="sustain"
          placeholder="예: 50"
          inputMode="decimal"
          autoComplete="off"
          hasError={badPrice(buy)}
          help={badPrice(buy) ? '0보다 큰 숫자만 넣어 주세요.' : undefined}
          value={buy}
          onChange={(e) => setBuy(e.target.value)}
        />
        <TextField
          variant="box"
          label="지금 가격"
          labelOption="sustain"
          placeholder="예: 25"
          inputMode="decimal"
          autoComplete="off"
          hasError={badPrice(cur)}
          help={badPrice(cur) ? '0보다 큰 숫자만 넣어 주세요.' : '증권 앱에서 지금 가격을 확인해 넣어 주세요.'}
          value={cur}
          onChange={(e) => setCur(e.target.value)}
        />
        <TextField
          variant="box"
          label="오늘 ETF 등락률 (선택)"
          labelOption="sustain"
          placeholder="예: 3.2"
          inputMode="decimal"
          suffix="%"
          autoComplete="off"
          hasError={badPct(today)}
          help={badPct(today) ? '숫자만 넣어 주세요. 예: 3.2' : '넣으면 오늘처럼 몇 번 더 오르면 본전인지 알려 드려요.'}
          value={today}
          onChange={(e) => setToday(e.target.value)}
        />
      </div>

      {recent.length > 0 && (
        <>
          <ListHeader title={<ListHeader.TitleParagraph typography="t5" fontWeight="bold">최근 계산</ListHeader.TitleParagraph>} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '0 24px' }}>
            {recent.map((p) => (
              <Button
                key={`${p.name}${p.buy}${p.cur}`}
                size="medium"
                variant="weak"
                color="dark"
                onClick={() => {
                  setQ(p.name === '직접 입력' ? '' : p.name);
                  setL(String(p.L));
                  setBuy(String(p.buy));
                  setCur(String(p.cur));
                  setToday(p.today === undefined ? '' : String(+(p.today * 100).toFixed(2)));
                  run(p);
                }}
              >
                {`${p.name.split(' ')[0]} ${p.buy}→${p.cur}`}
              </Button>
            ))}
          </div>
        </>
      )}

      {calc && r && (
        <div ref={resultRef} style={{ margin: '24px 24px 0', padding: 20, borderRadius: 16, background: colors.grey50 }}>
          <Text typography="t7" color={colors.grey600}>
            {calc.name}
          </Text>
          {/* 인버스와 레버리지가 헷갈리지 않게, 본주가 어느 쪽으로 가야 하는지 색·삼각형으로 먼저 보여 줘요 */}
          <span
            style={{
              display: 'inline-block',
              marginTop: 6,
              padding: '3px 10px',
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 600,
              color: calc.L > 0 ? UP : DOWN,
              background: calc.L > 0 ? colors.red50 : colors.blue50,
            }}
          >
            {calc.L > 0 ? '레버리지 · 본주가 ▲ 올라야 내 ETF가 올라요' : '인버스 · 본주가 ▼ 내려야 내 ETF가 올라요'}
          </span>
          <Text typography="t3" fontWeight="bold" color={colors.grey900} style={{ marginTop: 4, ...NUM }}>
            {big}
          </Text>
          {!('recovered' in r) && (
            <>
              <Text typography="t6" color={colors.grey700} style={{ marginTop: 8 }}>
                {`지금 손실은 −${pct(r.loss)}%예요. ETF는 +${pct(r.etf)}% 올라야 해요.`}
              </Text>
              {todayLine && (
                <Text typography="t6" fontWeight="bold" color={n ? UP : colors.grey700} style={{ marginTop: 8, ...NUM }}>
                  {todayLine}
                </Text>
              )}
              <Text typography="t7" color={colors.grey600} style={{ marginTop: 8 }}>
                본주가 매일 고르게 움직일 때의 최소 기준이에요. 오르내림이 크면 이보다 더 움직여야 할 때가 많아요. 예를 들어 2배 ETF가
                −50%일 때 계산은 +41%지만, 하루 2%씩 흔들리는 장에서는 +51% 넘게 필요할 수 있어요.
              </Text>
            </>
          )}

          <div style={{ marginTop: 20 }}>
            <Text typography="t5" fontWeight="bold" color={colors.grey900}>
              본주가 이만큼 움직이면 내 손익은?
            </Text>
            <div style={{ margin: '0 -20px' }}>
            <TextField
              variant="box"
              label="본주 변화"
              labelOption="sustain"
              inputMode="decimal"
              suffix="%"
              autoComplete="off"
              value={move}
              onChange={(e) => setMove(e.target.value)}
            />
            </div>
            {/* 아이폰 숫자 키패드엔 '−'가 없어서, 인버스용 음수는 버튼으로도 넣을 수 있게 해요 */}
            <div style={{ display: 'flex', gap: 8, margin: '4px 0 12px' }}>
              {['-10', '-5', '5', '10'].map((v) => (
                <Button key={v} size="medium" variant="weak" color={v === move ? 'primary' : 'dark'} onClick={() => setMove(v)}>
                  {`${Number(v) > 0 ? '+' : '−'}${Math.abs(Number(v))}%`}
                </Button>
              ))}
            </div>
            {after === null ? (
              <Text typography="t6" color={colors.grey700}>
                본주 변화는 −100%보다 커야 해요.
              </Text>
            ) : (
              <>
                <Text typography="t5" fontWeight="bold" color={after >= now ? UP : DOWN} style={NUM}>
                  {`내 손익 ${signed(now)} → ${signed(after)}`}
                </Text>
                <Text typography="t7" color={colors.grey600} style={{ marginTop: 4 }}>
                  {`매수가 기준으로 ${after - now >= 0 ? '+' : '−'}${pct(after - now, 2)}%p 바뀌어요. ETF는 ${signed(
                    (1 + x) ** calc.L - 1,
                  )} 움직여요.`}
                </Text>
              </>
            )}
          </div>
        </div>
      )}

      <div style={{ padding: '0 24px' }}>
        <Banner />
        <Text typography="t7" color={colors.grey600} style={{ marginTop: 16 }}>
          영차개미는 수학 계산만 보여 줘요. 투자 조언이나 매매 추천이 아니에요. 실제 ETF는 수수료, 환율, 괴리율, 매일 바뀌는 배수 때문에 계산과
          다를 수 있어요. 투자 판단과 책임은 본인에게 있어요.
        </Text>
      </div>

      <FixedBottomCTA disabled={!valid} onClick={() => run(form)}>
        본전 계산하기
      </FixedBottomCTA>

      <BottomSheet
        open={sheet}
        onClose={closeSheet}
        header={<BottomSheet.Header>{say}</BottomSheet.Header>}
        cta={
          <BottomSheet.CTA onClick={closeSheet}>
            자세히 볼게요
          </BottomSheet.CTA>
        }
      >
        <div style={{ padding: '0 24px' }}>
          <Text typography="t6" color={colors.grey700}>
            {sub}
          </Text>
          {todayLine && (
            <Text typography="t6" fontWeight="bold" color={n ? UP : colors.grey800} style={{ marginTop: 6, ...NUM }}>
              {todayLine}
            </Text>
          )}
          <div key={runs} ref={sceneRef} style={{ marginTop: 12 }} dangerouslySetInnerHTML={{ __html: svg }} />
          {/* 본전 문장은 장면 맨 위에 이미 있어요. 이미 본전이면 장면에 문장이 없어서 아래에 보여 줘요 */}
          {r && 'recovered' in r && (
            <Text typography="t5" fontWeight="bold" color={colors.grey800} style={{ marginTop: 8, ...NUM }}>
              {big}
            </Text>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
