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
import { type ComponentProps, memo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Banner } from './Banner';
import { addMore, lossAfter, parseLeverage, recovery, scene, swing, swingKeep, timesLike } from './calc.js';
import { closeOf, knownLeverage, knownUnit, loadEtfs, searchEtfs } from './etfs.js';
import { MASCOT, pct, stage } from './scene.js';

const LEVERAGES = [
  ['-3', '−3배'],
  ['-2', '−2배'],
  ['-1', '−1배'],
  ['2', '2배'],
  ['3', '3배'],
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
const UP_TEXT = colors.red700; // 작은 글자는 진한 색이라야 잘 읽혀요(대비 4.5:1 이상)
const DOWN_TEXT = colors.blue700;
const NUM = { fontVariantNumeric: 'tabular-nums', textWrap: 'balance' } as const;

type Unit = '$' | '원';
type Calc = { name: string; L: number; buy: number; cur: number; today?: number; unit?: Unit; day?: string }; // unit이 없으면 단위를 고르기 전 버전에서 저장한 계산이에요. day는 지금 가격이 자동으로 넣은 종가일 때 그 날짜예요
// shortcut: 최근 계산은 이 기기 localStorage에만 저장해요. 기기를 바꾸면 사라져요. 로그인을 붙이면 서버 저장으로 바꿔요.
const loadRecent = (): Calc[] => {
  try {
    return JSON.parse(localStorage.getItem('recent') || '[]');
  } catch {
    return [];
  }
};

const signed = (x: number) => `${x >= 0 ? '+' : '−'}${pct(x, 2)}%`;
const price = (x: number, unit?: Unit) => {
  const n = x.toLocaleString('en-US', { maximumFractionDigits: x >= 10000 ? 0 : 2 });
  return unit === '$' ? `$${n}` : n + (unit ?? '');
};
const num = (s: string) => Number(s.replace(/,/g, '').replace('−', '-'));
// 비어 있으면 아직 입력 전이라 오류가 아니에요
const badPrice = (s: string) => s.trim() !== '' && !(num(s) > 0);
const blankPct = (s: string) => /^\s*[-−]?\s*$/.test(s); // 부호만 눌러 둔 것도 아직 입력 전이에요
const badPct = (s: string) => !blankPct(s) && !(num(s) > -100 && num(s) < Infinity);

const levLabel = (L: number) => LEVERAGES.find(([k]) => k === String(L))?.[1];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// 아래 컴포넌트들은 memo라서, 한 칸에 글자를 넣을 때 나머지 화면을 다시 그리지 않아요
const Field = memo(function Field({ onText, ...props }: { onText: (v: string) => void } & Omit<ComponentProps<typeof TextField>, 'variant' | 'onChange'>) {
  // TDS는 이름표 대신 예시 글자("예: 50")를 읽어 줘서, 화면 읽기 기능이 이름표를 읽게 해요
  return <TextField variant="box" labelOption="sustain" autoComplete="off" aria-label={props.label} onChange={(e) => onText(e.target.value)} {...props} />;
});

// 아이폰 숫자 키패드엔 '−'가 없어서, 버튼으로 부호를 바꿔요
const PctField = memo(function PctField({ value, onText, ...props }: { value: string } & Omit<ComponentProps<typeof Field>, 'value'>) {
  const flip = () => onText(/^\s*[-−]/.test(value) ? value.replace(/[-−]/, '') : `-${value}`);
  return (
    <Field
      inputMode="decimal"
      suffix="%"
      right={
        // 누를 때 입력칸의 키패드가 닫히지 않게 해요
        <Button size="small" variant="weak" color="dark" aria-label={`${props.label} 부호 바꾸기`} onMouseDown={(e) => e.preventDefault()} onClick={flip}>
          +/−
        </Button>
      }
      value={value}
      onText={onText}
      {...props}
    />
  );
});

const UnitPicker = memo(function UnitPicker({ value, onChange }: { value: Unit; onChange: (v: Unit) => void }) {
  return (
    <SegmentedControl aria-label="가격 단위" className="unit" value={value} onChange={(v) => onChange(v as Unit)}>
      <SegmentedControl.Item value="$">달러</SegmentedControl.Item>
      <SegmentedControl.Item value="원">원</SegmentedControl.Item>
    </SegmentedControl>
  );
});

const Leverage = memo(function Leverage({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <SegmentedControl aria-label="배수" className="leverage" alignment="fluid" value={value} onChange={onChange}>
      {LEVERAGES.map(([k, label]) => (
        <SegmentedControl.Item key={k} value={k}>
          {label}
        </SegmentedControl.Item>
      ))}
    </SegmentedControl>
  );
});

// 계산 결과를 화면 문구와 장면으로 바꿔요
function describe(calc: Calc, variant: number) {
  const r = recovery(calc.buy, calc.cur, calc.L);
  if (!r) return null;
  const up = calc.L > 0;
  const base = { up, buy: calc.buy, cur: calc.cur, L: calc.L, unit: calc.unit };
  if ('recovered' in r)
    return { r: null, n: null, up, todayLine: '', big: '이미 본전 이상이에요' as ReactNode, say: '수고했어요!', sub: '내 매수가보다 지금 가격이 높아요.', svg: stage(0, 0, 0, base) };
  const { comfort, cheer } = scene(r.loss, r.under);
  // 오늘 등락률을 넣었으면 '오늘처럼 몇 번 더' 문구를 만들어요
  const n = calc.today === undefined ? null : timesLike(calc.buy, calc.cur, calc.today);
  return {
    r,
    n,
    up,
    todayLine:
      calc.today === undefined
        ? ''
        : n
          ? `오늘 ${pct(calc.today)}% 올랐네요! 오늘처럼 ${n}번 더 오르면 본전이에요.`
          : `${calc.today < 0 ? `오늘 ${pct(calc.today)}% 내렸네요. ` : ''}오늘은 쉬어 가는 날이에요.`,
    big: (
      <>
        본주가 최소 <span style={{ color: up ? UP : DOWN }}>{`${up ? '▲' : '▼'} ${pct(r.under)}%`}</span> {up ? '올라야' : '내려야'} 본전이에요
      </>
    ) as ReactNode,
    say: COMFORT[comfort][0],
    sub: cheer < 0 || comfort >= 2 ? COMFORT[comfort][1] : `${COMFORT[comfort][1]} ${CHEER[Math.min(cheer, comfort)]}`,
    svg: stage(r.loss, cheer, comfort, { ...base, need: r.under, variant }),
  };
}
const SOURCE = '출처: 금융위원회·한국거래소(공공데이터포털)';
const MASCOT_HTML = { __html: MASCOT };
type View = NonNullable<ReturnType<typeof describe>>;

export function App() {
  const [q, setQ] = useState('');
  const [showHits, setShowHits] = useState(false);
  const [L, setL] = useState('');
  const autoL = useRef(false); // 배수를 이름에서 알아낸 건지(직접 고른 배수는 이름을 고쳐도 그대로 둬요)
  const [unit, setUnit] = useState<Unit>('$');
  const [buy, setBuy] = useState('');
  const [cur, setCur] = useState('');
  const [today, setToday] = useState('');
  const [recent, setRecent] = useState(loadRecent);
  const [calc, setCalc] = useState<Calc | null>(null);
  const [sheet, setSheet] = useState(false);
  const [runs, setRuns] = useState(0); // 계산할 때마다 장면을 새로 그려 애니메이션을 처음부터 재생해요
  const [variant, setVariant] = useState(() => Math.floor(Math.random() * 4)); // 연출 번호
  const resultRef = useRef<HTMLDivElement>(null);
  const view = useMemo(() => calc && describe(calc, variant), [calc, variant]);

  const [loaded, setLoaded] = useState(false); // 새 목록이 오면 검색 결과를 다시 그려요
  useEffect(() => void loadEtfs().then(setLoaded), []);

  // 고른 종목의 최근 종가를 '지금 가격'에 넣어요. 사용자가 적거나 고친 가격은 건드리지 않아요
  const autoCur = useRef('');
  const fillClose = useCallback((name: string) => {
    const prev = autoCur.current;
    const next = closeOf(name)?.price ?? '';
    autoCur.current = next;
    setCur((c) => (c === '' || c === prev ? next : c));
  }, []);
  useEffect(() => {
    if (loaded) fillClose(q); // 목록이 늦게 와도 먼저 고른 종목의 종가를 넣어요
  }, [loaded]);

  // 시트를 닫으면(버튼·바깥 누르기·뒤로가기 모두) 화면 아래에 생긴 결과 카드로 내려가요
  const closeSheet = useCallback(() => {
    setSheet(false);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }), 200);
  }, []);

  // 바텀시트가 열려 있을 때만 뒤로가기를 가로채서 시트를 닫아요. 닫혀 있으면 토스 기본 동작(첫 화면이면 종료)을 따라요.
  useEffect(() => {
    if (!sheet) return;
    try {
      return graniteEvent.addEventListener('backEvent', { onEvent: closeSheet });
    } catch {
      return undefined; // 토스 앱 밖(로컬 브라우저)에서는 이벤트가 없어요
    }
  }, [sheet, closeSheet]);

  const onName = useCallback((v: string) => {
    setQ(v);
    setShowHits(true);
    fillClose(v);
    setUnit((u) => knownUnit(v) ?? u);
    const l = knownLeverage(v) ?? parseLeverage(v);
    if (l !== null && levLabel(l)) {
      setL(String(l));
      autoL.current = true;
    } else if (autoL.current) {
      setL(''); // 다른 종목으로 바꿔 적는 중이면 이전 종목의 배수를 남기지 않아요
      autoL.current = false;
    }
  }, [fillClose]);
  const pickL = useCallback((v: string) => {
    setL(v);
    autoL.current = false;
  }, []);
  const hideHits = useCallback(() => void setTimeout(() => setShowHits(false), 150), []);

  const run = (c: Calc) => {
    if (!recovery(c.buy, c.cur, c.L)) return;
    setCalc(c);
    setRuns((n) => n + 1);
    setVariant((v) => (v + 1 + Math.floor(Math.random() * 3)) % 4); // 바로 전과 다른 연출이 나와요
    setSheet(true);
    const next = [c, ...recent.filter((p) => p.name !== c.name || p.buy !== c.buy || p.cur !== c.cur)].slice(0, 5);
    setRecent(next);
    localStorage.setItem('recent', JSON.stringify(next));
  };

  const close = closeOf(q);
  const day = close?.price === cur ? close.day : undefined;
  const form: Calc = { name: q.trim() || '직접 입력', L: Number(L), buy: num(buy), cur: num(cur), unit, ...(!blankPct(today) && { today: num(today) / 100 }), ...(day && { day }) };
  const valid = !!L && form.buy > 0 && form.cur > 0 && !badPct(today);
  const hits = showHits ? searchEtfs(q) : [];

  return (
    <div style={{ paddingBottom: 120 }}>
      <div style={{ position: 'relative' }}>
        <Top
          title={<Top.TitleParagraph size={22}>{'본주가 얼마나 움직여야\n본전일까요?'}</Top.TitleParagraph>}
          subtitleBottom={<Top.SubtitleParagraph>레버리지·인버스 ETF 매수가와 지금 가격을 넣어 주세요. 계산만 해 드려요. 투자 권유가 아니에요.</Top.SubtitleParagraph>}
        />
        <div className="mascot" dangerouslySetInnerHTML={MASCOT_HTML} />
      </div>

      <Field label="종목 이름 (선택)" placeholder="TQQQ, KODEX 레버리지" value={q} onText={onName} onBlur={hideHits} />
      {hits.length > 0 && (
        <List style={{ maxHeight: 330, overflowY: 'auto' }}>
          {hits.map((e) => (
            <ListRow
              key={e.ticker + e.name}
              onClick={() => {
                setQ(e.ticker ? `${e.ticker} ${e.name}` : e.name);
                fillClose(e.ticker);
                setUnit((u) => knownUnit(e.ticker || e.name) ?? u);
                setL(String(e.L));
                autoL.current = true;
                setShowHits(false);
              }}
              contents={<ListRow.Texts type="2RowTypeA" top={e.ticker || e.name} bottom={e.ticker ? e.name : '국내 상장'} />}
              right={<Text typography="t7" color={e.L > 0 ? UP_TEXT : DOWN_TEXT}>{levLabel(e.L)}</Text>}
            />
          ))}
        </List>
      )}

      <div style={{ paddingTop: 16 }}>
        <Text typography="t7" color={colors.grey700} style={{ padding: '0 24px 8px' }}>
          배수 (−는 본주가 내릴 때 오르는 인버스예요)
        </Text>
        <Leverage value={L} onChange={pickL} />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px 0' }}>
        <Text typography="t7" color={colors.grey700}>
          가격 단위
        </Text>
        {/* TDS가 양옆에 24px씩 여백을 넣어서, 오른쪽 끝을 배수 버튼과 맞춰요 */}
        <div style={{ flex: 'none', width: 208, marginRight: -24 }}>
          <UnitPicker value={unit} onChange={setUnit} />
        </div>
      </div>

      {/* 꼭 넣어야 하는 두 가격은 나란히 둬서 한눈에 비교돼요. TextField 바깥 여백(20)이 가운데서 겹치지 않게 당겨요 */}
      <div style={{ display: 'flex', paddingTop: 8 }}>
        <div style={{ flex: 1, minWidth: 0, marginRight: -14 }}>
          <Field
            label="내 매수가 (평단)"
            placeholder="예: 50"
            inputMode="decimal"
            suffix={unit === '$' ? '달러' : '원'}
            hasError={badPrice(buy)}
            help={badPrice(buy) ? '0보다 큰 숫자만 넣어 주세요.' : undefined}
            value={buy}
            onText={setBuy}
          />
        </div>
        <div style={{ flex: 1, minWidth: 0, marginLeft: -14 }}>
          <Field
            label="지금 가격"
            placeholder="예: 25"
            inputMode="decimal"
            suffix={unit === '$' ? '달러' : '원'}
            hasError={badPrice(cur)}
            help={badPrice(cur) ? '0보다 큰 숫자만 넣어 주세요.' : undefined}
            value={cur}
            onText={setCur}
          />
        </div>
      </div>
      {day && (
        <Text typography="t7" display="block" color={colors.grey700} style={{ padding: '0 24px 8px' }}>
          {`${day} 종가를 넣었어요. 실시간 가격이 아니니, 지금과 다르면 고쳐 주세요. ${SOURCE}`}
        </Text>
      )}
      <PctField
        label="오늘 ETF 등락률 (선택)"
        placeholder="예: 3.2"
        hasError={badPct(today)}
        help={badPct(today) ? '−100보다 큰 숫자만 넣어 주세요. 예: 3.2, −3.2' : '넣으면 오늘처럼 몇 번 더 오르면 본전인지 알려 드려요.'}
        value={today}
        onText={setToday}
      />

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
                  pickL(String(p.L));
                  setUnit((u) => p.unit ?? knownUnit(p.name) ?? u);
                  setBuy(String(p.buy));
                  setCur(String(p.cur));
                  setToday(p.today === undefined ? '' : String(+(p.today * 100).toFixed(2)));
                  run(p);
                }}
              >
                {`${p.name === '직접 입력' ? levLabel(p.L) : p.name.split(' ')[0]} ${price(p.buy, p.unit)}→${price(p.cur, p.unit)}`}
              </Button>
            ))}
          </div>
        </>
      )}

      {calc && view && (
        <div ref={resultRef}>
          {/* 레버리지↔인버스가 바뀌면 key가 달라져 '본주 변화' 칸도 +10/−10으로 새로 시작해요 */}
          <ResultCard key={Math.sign(calc.L)} calc={calc} view={view} />
        </div>
      )}

      <div style={{ padding: '0 24px' }}>
        <Text typography="t6" fontWeight="bold" display="block" color={colors.grey800} style={{ marginTop: 24 }}>
          투자 조언이나 매매 추천이 아니에요
        </Text>
        <Text typography="t7" color={colors.grey700} style={{ marginTop: 4 }}>
          이 앱은 넣은 숫자로 계산만 해요. 실제 ETF는 수수료, 환율, 괴리율, 매일 바뀌는 배수 때문에 계산과 다를 수 있어요. 투자 판단과 책임은
          본인에게 있어요.
        </Text>
        <Banner />
      </div>

      <FixedBottomCTA disabled={!valid} onClick={() => run(form)}>
        본전 계산하기
      </FixedBottomCTA>

      {view && <ResultSheet open={sheet} view={view} runs={runs} onClose={closeSheet} />}
    </div>
  );
}

const ResultCard = memo(function ResultCard({ calc, view }: { calc: Calc; view: View }) {
  const [move, setMove] = useState(calc.L > 0 ? '10' : '-10'); // 인버스는 본주가 내려야 회복해요
  const { r } = view;
  const x = blankPct(move) ? 0 : num(move) / 100;
  const after = lossAfter(calc.buy, calc.cur, calc.L, x);
  const now = calc.cur / calc.buy - 1;
  const up = calc.L > 0;
  return (
    <div style={{ margin: '24px 24px 0', padding: 20, borderRadius: 16, background: colors.grey50 }}>
      <Text typography="t7" display="block" color={colors.grey700}>
        {calc.name}
      </Text>
      {calc.day && (
        <Text typography="t7" display="block" color={colors.grey700}>
          {`${calc.day} 종가 기준이에요. 실시간 가격이 아니에요. ${SOURCE}`}
        </Text>
      )}
      {/* 인버스와 레버리지가 헷갈리지 않게, 본주가 어느 쪽으로 가야 하는지 색·삼각형으로 먼저 보여 줘요 */}
      <span
        style={{
          display: 'inline-block',
          marginTop: 6,
          padding: '3px 10px',
          borderRadius: 999,
          fontSize: 13,
          fontWeight: 600,
          color: calc.L > 0 ? UP_TEXT : DOWN_TEXT,
          background: calc.L > 0 ? colors.red50 : colors.blue50,
        }}
      >
        {calc.L > 0 ? '레버리지 · 본주가 ▲ 올라야 내 ETF가 올라요' : '인버스 · 본주가 ▼ 내려야 내 ETF가 올라요'}
      </span>
      <Text typography="t3" fontWeight="bold" color={colors.grey900} style={{ marginTop: 4, ...NUM }}>
        {view.big}
      </Text>
      {r && (
        <>
          <Text typography="t6" color={colors.grey700} style={{ marginTop: 8 }}>
            {`지금 손실은 −${pct(r.loss)}%예요. ETF는 +${pct(r.etf)}% 올라야 해요.`}
          </Text>
          {view.todayLine && (
            <Text typography="t6" fontWeight="bold" color={view.n ? UP_TEXT : colors.grey700} style={{ marginTop: 8, ...NUM }}>
              {view.todayLine}
            </Text>
          )}
          <Text typography="t6" color={colors.grey700} style={{ marginTop: 8 }}>
            {`한 방향으로 꾸준히 ${up ? '오를' : '내릴'} 때의 숫자예요. 올랐다 내렸다 하면 이만큼 ${up ? '올라도' : '내려도'} 아직 손해예요.`}
          </Text>
        </>
      )}

      <div style={{ marginTop: 20 }}>
        <Text typography="t5" fontWeight="bold" color={colors.grey900}>
          본주가 이만큼 움직이면 내 손익은?
        </Text>
        <div style={{ margin: '0 -20px' }}>
          <PctField label="본주 변화" value={move} onText={setMove} />
        </div>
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
            <Text typography="t5" fontWeight="bold" color={after >= now ? UP_TEXT : DOWN_TEXT} style={NUM}>
              {`내 손익 ${signed(now)} → ${signed(after)}`}
            </Text>
            <Text typography="t7" color={colors.grey700} style={{ marginTop: 4 }}>
              {`매수가 기준으로 ${after - now >= 0 ? '+' : '−'}${pct(after - now, 2)}%p 바뀌어요. ETF는 ${signed(
                (1 + x) ** calc.L - 1,
              )} 움직여요. 꾸준히 움직일 때의 숫자라, 오르내리면 이보다 낮아져요.`}
            </Text>
          </>
        )}
      </div>

      <Swing key={`${calc.L} ${calc.cur} ${calc.buy}`} calc={calc} />

      {r && <AddMore key={calc.name} calc={calc} />}
    </div>
  );
});

// "본주가 올랐는데 왜 손해죠?"에 답해요. 하루씩 넣을 때마다 본주와 내 ETF가 얼마나 벌어지는지 바로 보여 줘요.
const VOL = 0.02;
const DAYS = 60;
function Swing({ calc: { L, buy, cur } }: { calc: Calc }) {
  const [steps, setSteps] = useState([10, -10]);
  const [day, setDay] = useState('10');
  const r = recovery(buy, cur, L);
  const up = L > 0;
  const s = steps.length ? swing(L, steps.map((d) => d / 100)) : null;
  const lost = s ? s.steady - s.etf : 0;
  const keep = swingKeep(L, VOL, DAYS);
  const bad = blankPct(day) || badPct(day);
  const rows = s && [
    ['본주', signed(s.under)],
    ['내 ETF', signed(s.etf)],
    ['내 손익', `${signed(cur / buy - 1)} → ${signed((cur * (1 + s.etf)) / buy - 1)}`],
  ];
  return (
    <div style={{ marginTop: 28 }}>
      <Text typography="t5" fontWeight="bold" color={colors.grey900}>
        {cur >= buy ? '오르내리면 왜 수익이 깎이죠?' : `본주가 ${up ? '올랐는데' : '내렸는데'} 왜 아직 손해죠?`}
      </Text>
      <Text typography="t6" color={colors.grey700} style={{ marginTop: 8 }}>
        {`이 ETF는 본주의 하루 움직임을 ${up ? '' : '거꾸로 '}${Math.abs(L)}배로 따라가요. 그래서 올랐다 내렸다 할 때마다 조금씩 깎여요.`}
      </Text>
      {r?.under !== undefined && (
        <Text typography="t6" color={colors.grey700} style={{ marginTop: 8, ...NUM }}>
          {`예를 들어 매일 ${VOL * 100}%쯤 출렁이며 석 달이 지나면, 본주가 ${pct(r.under)}% ${up ? '올라도' : '내려도'} 내 손익은 ${signed(keep - 1)}\u2060예요. 본전이 되려면 ${pct(
            (buy / cur / keep) ** (1 / L) - 1,
          )}% ${up ? '올라야' : '내려야'} 해요.`}
        </Text>
      )}

      <Text typography="t6" fontWeight="bold" display="block" color={colors.grey900} style={{ marginTop: 20 }}>
        하루씩 넣어서 확인해 보세요
      </Text>
      <div style={{ margin: '0 -20px' }}>
        <PctField label="본주의 하루 움직임" hasError={badPct(day)} help={badPct(day) ? '−100보다 큰 숫자만 넣어 주세요.' : undefined} value={day} onText={setDay} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '4px 0 12px' }}>
        <Button size="medium" variant="weak" disabled={bad || steps.length >= 60} onClick={() => setSteps([...steps, num(day)])}>
          하루 더하기
        </Button>
        <Button size="medium" variant="weak" color="dark" disabled={!steps.length} onClick={() => setSteps(steps.slice(0, -1))}>
          빼기
        </Button>
        <Button size="medium" variant="weak" color="dark" disabled={!steps.length} onClick={() => setSteps([])}>
          비우기
        </Button>
      </div>
      <div aria-live="polite">
        <Text typography="t7" display="block" color={colors.grey700} style={NUM}>
          {s ? `${steps.length}일: ${steps.map((d) => `${d < 0 ? '−' : '+'}${Math.abs(d)}%`).join(' → ')}` : '하루 움직임을 넣고 하루 더하기를 눌러 주세요.'}
        </Text>
        {rows?.map(([label, value]) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 8 }}>
            <Text typography="t6" color={colors.grey700}>
              {label}
            </Text>
            <Text typography="t6" fontWeight="bold" color={colors.grey900} style={NUM}>
              {value}
            </Text>
          </div>
        ))}
        {s && lost >= 0.00005 && (
          <Text typography="t6" fontWeight="bold" color={DOWN_TEXT} style={{ marginTop: 12, ...NUM }}>
            {`본주가 같은 곳까지 꾸준히 갔다면 ETF는 ${signed(s.steady)}\u2060예요. 오르내려서 ${pct(lost, 2)}%p 깎였어요.`}
          </Text>
        )}
      </div>
    </div>
  );
}

// 물타기 계산. 심사 원칙: 추천·응원 문구 없이, 줄어드는 숫자와 커지는 손실을 같은 크기로 나란히 보여 줘요.
function AddMore({ calc }: { calc: Calc }) {
  const [have, setHave] = useState('');
  const [add, setAdd] = useState('');
  const m = addMore(calc.buy, calc.cur, calc.L, num(have), num(add));
  const up = calc.L > 0;
  const need = (v: number) => `${up ? '▲' : '▼'} ${pct(v)}%`;
  const rows = m && [
    ['평단', price(calc.buy, calc.unit), price(m.avg, calc.unit)],
    ['본전까지 본주가', need(m.before), need(m.after)],
    [`본주가 10% 더 ${up ? '내리면' : '오르면'} 손실 금액`, price(m.riskBefore, calc.unit), price(m.riskAfter, calc.unit)],
  ];
  const field = (label: string, value: string, onText: (v: string) => void) => (
    <Field
      label={label}
      placeholder="예: 10"
      inputMode="decimal"
      suffix="주"
      hasError={badPrice(value)}
      help={badPrice(value) ? '0보다 큰 숫자만 넣어 주세요.' : undefined}
      value={value}
      onText={onText}
    />
  );
  return (
    <div style={{ marginTop: 28 }}>
      <Text typography="t5" fontWeight="bold" color={colors.grey900}>
        더 샀을 때 평단은?
      </Text>
      <div style={{ display: 'flex', margin: '0 -20px' }}>
        <div style={{ flex: 1, minWidth: 0, marginRight: -14 }}>{field('가진 수량', have, setHave)}</div>
        <div style={{ flex: 1, minWidth: 0, marginLeft: -14 }}>{field('더 살 수량', add, setAdd)}</div>
      </div>
      {rows && (
        <>
          {rows.map(([label, a, b]) => (
            <div key={label} style={{ marginTop: 12 }}>
              <Text typography="t7" display="block" color={colors.grey700}>
                {label}
              </Text>
              <Text typography="t5" fontWeight="bold" color={colors.grey900} style={NUM}>
                {`${a} → ${b}`}
              </Text>
            </div>
          ))}
          <Text typography="t7" color={colors.grey700} style={{ marginTop: 12 }}>
            더 사면 본전은 가까워지지만, 가격이 더 떨어질 때 잃는 돈도 커져요. 수수료와 세금은 뺀 계산이고, 매수를 권하는 게 아니에요.
          </Text>
        </>
      )}
    </div>
  );
}

const ResultSheet = memo(function ResultSheet({ open, view, runs, onClose }: { open: boolean; view: View; runs: number; onClose: () => void }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const html = useMemo(() => ({ __html: view.svg }), [view]);

  // 연출은 7초쯤 끝나요. 시트를 오래 열어 두면 15초 뒤 그림을 멈춰 배터리를 아껴요.
  // 움직임 줄이기를 켠 사용자에게는 끝난 장면을 바로 보여 줘요.
  useEffect(() => {
    const el = sceneRef.current?.querySelector('svg');
    if (!open || !el) return;
    if (!calm()) {
      const t = setTimeout(() => el.pauseAnimations(), 15000);
      return () => clearTimeout(t);
    }
    el.pauseAnimations();
    el.setCurrentTime(8);
  }, [open, runs]);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      maxHeight="90vh"
      header={<BottomSheet.Header>{view.say}</BottomSheet.Header>}
      cta={<BottomSheet.CTA onClick={onClose}>자세히 볼게요</BottomSheet.CTA>}
    >
      <div style={{ padding: '0 24px' }}>
        <Text typography="t6" color={colors.grey700}>
          {view.sub}
        </Text>
        {view.r && (
          <Text typography="t7" color={colors.grey700} style={{ marginTop: 6 }}>
            {view.up ? '올랐다 내렸다 하면 아래 숫자보다 더 올라야 본전이에요.' : '올랐다 내렸다 하면 아래 숫자보다 더 내려야 본전이에요.'} 참고용 계산이고 투자 권유가 아니에요.
          </Text>
        )}
        {view.todayLine && (
          <div className="sheet-today">
            <Text typography="t6" fontWeight="bold" color={view.n ? UP_TEXT : colors.grey800} style={{ marginTop: 6, ...NUM }}>
              {view.todayLine}
            </Text>
          </div>
        )}
        <div key={runs} ref={sceneRef} className="scene" style={{ marginTop: 12 }} dangerouslySetInnerHTML={html} />
        {/* 본전 문장은 장면 맨 위에 이미 있어요. 이미 본전이면 장면에 문장이 없어서 아래에 보여 줘요 */}
        {!view.r && (
          <Text typography="t5" fontWeight="bold" color={colors.grey800} style={{ marginTop: 8, ...NUM }}>
            {view.big}
          </Text>
        )}
      </div>
    </BottomSheet>
  );
});
