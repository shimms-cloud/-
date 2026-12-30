import { Device } from '@apps-in-toss/web-framework';
import { adaptive } from '@toss/tds-colors';
import {
  Badge, Border, BottomInfo, BottomSheet, Button, Chip, ChipItem, CTAButton, FixedBottomCTA, List, ListHeader, ListRow, Post,
  Result, SearchField, SegmentedControl, TableRow, TextField, Top, useToast,
} from '@toss/tds-mobile';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  daysLeft, donationFor, donations, FULL_CREDIT, gifts, homes, isHome, kinds, plain, pointsFor, regionCodes, regionUrl, selectGifts, updated, won,
  YEAR_LIMIT, type Gift, type Sort,
} from './gifts.ts';
import { agreeAlert, canAlert, shareGift, useSaved } from './toss.ts';

const amounts = [50_000, 100_000, 200_000, 300_000];
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isHomeName = (v: unknown): v is string => v === '' || homes.includes(v as string);

const regions = Object.keys(regionCodes);
const counts = new Map<string, number>();
for (const g of gifts) counts.set(g.region, (counts.get(g.region) ?? 0) + 1);
// 품절 여부가 일부만 채워졌을 때 거르면 멀쩡한 답례품이 사라져 보여요.
const hasAllStock = gifts.every((g) => g.soldOut !== null);

const sortHelp: Record<Sort, string> = {
  pick: '고른 기부금 안에서 포인트가 큰 답례품부터 보여줘요.',
  gift: '2025년 판매액이 발표된 답례품부터 보여줘요.',
  region: '2025년에 기부금이 많이 모인 지역부터 보여줘요.',
};

const DONATE_URL = 'https://ilovegohyang.go.kr/donation/donation-main.html';

function useOpen() {
  const { openToast } = useToast();
  return async (url: string) => {
    try { await Device.openURL(url); } catch { openToast('페이지를 열지 못했어요. 잠시 후 다시 시도해 주세요.'); }
  };
}

const points = (g: Gift) => (g.points === null ? '공식 사이트에서 확인' : `${g.points.toLocaleString()}P`);
const refund = (n: number) => (n > FULL_CREDIT ? `${won(FULL_CREDIT)}보다 많아요` : `최대 ${won(n)}`);
const day = (d: string) => d.replaceAll('-', '. ');

const onHash = (f: () => void) => {
  addEventListener('hashchange', f);
  return () => removeEventListener('hashchange', f);
};

export function App() {
  const hash = useSyncExternalStore(onHash, () => location.hash);
  const listScroll = useRef(0);
  const [liked, setLiked] = useSaved('liked', [], isIds);
  const [home, setHome] = useSaved('home', '', isHomeName);
  const id = hash.slice(1);
  const gift = gifts.find((g) => g.id === id);

  useLayoutEffect(() => { scrollTo(0, id ? 0 : listScroll.current); }, [id]);

  // 목록을 지우지 않고 가려 둬야 뒤로 왔을 때 고른 조건이 그대로 남아요.
  return (
    <>
      <div hidden={id !== ''}>
        <GiftList liked={liked} home={home} onHome={setHome} onOpen={(g) => { listScroll.current = scrollY; location.hash = g.id; }} />
      </div>
      {gift && (
        <GiftDetail
          key={id}
          gift={gift}
          home={home}
          liked={liked.includes(id)}
          onLike={() => setLiked(liked.includes(id) ? liked.filter((x) => x !== id) : [...liked, id])}
        />
      )}
      {id && !gift && (
        <Result
          title="답례품을 찾을 수 없어요"
          description="목록에서 다른 답례품을 골라 주세요."
          button={<Result.Button onClick={() => { location.hash = ''; }}>목록 보기</Result.Button>}
        />
      )}
    </>
  );
}

function GiftList({ liked, home, onHome, onOpen }: {
  liked: string[]; home: string; onHome: (r: string) => void; onOpen: (g: Gift) => void;
}) {
  const [budget, setBudget] = useState(100_000);
  const [typed, setTyped] = useState<string | null>(null); // 직접 입력한 금액(만원). 버튼으로 고르면 null이에요
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [region, setRegion] = useState('');
  const [sort, setSort] = useState<Sort>('pick');
  const [within, setWithin] = useState(true);
  const [onlyLiked, setOnlyLiked] = useState(false);
  const [inStock, setInStock] = useState(false);
  const [picking, setPicking] = useState<'' | 'region' | 'home'>('');
  const sheet = useRef<'region' | 'home'>('region'); // 닫히는 동안에도 제목과 목록이 바뀌지 않게 해요
  if (picking) sheet.current = picking;
  const open = useOpen();
  // 목록에 아직 없는 지역도 공식 사이트의 그 지역 답례품으로 바로 갈 수 있게 해요.
  const near = query.trim() ? regions.filter((r) => plain(r).includes(plain(query))) : [];
  const place = region || (near.length === 1 ? near[0] : ''); // '남구'처럼 여러 곳이면 고르지 않아요
  const found = selectGifts(gifts, { query, kind, region, budget, within, only: onlyLiked ? liked : undefined, home, inStock, sort });
  const reset = () => { setQuery(''); setKind(''); setRegion(''); setWithin(false); setOnlyLiked(false); setInStock(false); };
  const homeRegion = home !== '' && place !== '' && isHome(place, home);

  return (
    <>
      <Top
        title={
          <Top.TitleParagraph size={22}>
            {`${won(budget)} 기부하면\n${budget > FULL_CREDIT ? `${won(FULL_CREDIT)} 넘게` : `최대 ${won(budget)}을`} 돌려받아요`}
          </Top.TitleParagraph>
        }
        subtitleBottom={<Top.SubtitleParagraph size={15}>{`답례품도 최대 ${pointsFor(budget).toLocaleString()}포인트까지 받아요`}</Top.SubtitleParagraph>}
      />
      <Chip style={{ overflowX: 'auto' }} aria-label="기부금">
        {amounts.map((a) => (
          <ChipItem key={a} selected={typed === null && budget === a} onClick={() => { setTyped(null); setBudget(a); setWithin(true); }}>{won(a)}</ChipItem>
        ))}
        <ChipItem selected={typed !== null} onClick={() => setTyped(typed ?? '')}>직접 입력</ChipItem>
      </Chip>
      {typed !== null && (
        <TextField
          variant="box"
          label="기부금"
          labelOption="sustain"
          suffix="만원"
          inputMode="numeric"
          autoFocus
          value={typed}
          help="1년에 2,000만원까지 기부할 수 있어요"
          onChange={(e) => {
            const man = Math.min(Number(e.target.value.replace(/\D/g, '')), YEAR_LIMIT / 10_000);
            setTyped(man ? String(man) : '');
            if (man) { setBudget(man * 10_000); setWithin(true); }
          }}
        />
      )}
      <Deadline />
      <SearchField
        value={query}
        placeholder="답례품이나 지역 검색"
        aria-label="답례품이나 지역 검색"
        onChange={(e) => {
          if (!query) { setKind(''); setRegion(''); setWithin(false); } // 검색을 시작하면 조건을 가리지 않고 찾아요
          setQuery(e.target.value);
        }}
        onDeleteClick={() => setQuery('')}
      />
      <Chip style={{ overflowX: 'auto' }} aria-label="답례품 종류">
        {['', ...kinds].map((k) => (
          <ChipItem key={k} selected={kind === k} onClick={() => setKind(k)}>{k || '전체'}</ChipItem>
        ))}
      </Chip>
      <div style={{ padding: '8px 0' }}>
        <SegmentedControl value={sort} onChange={(v) => setSort(v as Sort)} aria-label="정렬">
          <SegmentedControl.Item value="pick">추천순</SegmentedControl.Item>
          <SegmentedControl.Item value="gift">인기순</SegmentedControl.Item>
          <SegmentedControl.Item value="region">지역순</SegmentedControl.Item>
        </SegmentedControl>
      </div>
      <Chip style={{ overflowX: 'auto' }} aria-label="조건">
        <ChipItem selected={within} onClick={() => setWithin(!within)}>{`${won(budget)}으로 받는 것만`}</ChipItem>
        <ChipItem selected={onlyLiked} onClick={() => { setOnlyLiked(!onlyLiked); setWithin(onlyLiked); }}>{`찜한 것만 ${liked.length || ''}`.trim()}</ChipItem>
        <ChipItem selected={home !== ''} onClick={() => (home ? onHome('') : setPicking('home'))}>{home ? `${home} 빼는 중` : '사는 지역 빼기'}</ChipItem>
        {hasAllStock && <ChipItem selected={inStock} onClick={() => setInStock(!inStock)}>품절 제외</ChipItem>}
      </Chip>
      <ListHeader
        title={
          <ListHeader.TitleSelector typography="t5" color={adaptive.grey800} fontWeight="bold" onClick={() => setPicking('region')}>
            {region || '전체 지역'}
          </ListHeader.TitleSelector>
        }
        description={<ListHeader.DescriptionParagraph>{sortHelp[sort]}</ListHeader.DescriptionParagraph>}
        descriptionPosition="bottom"
        right={<ListHeader.RightText typography="t6" color={adaptive.grey600}>{`${found.length}개`}</ListHeader.RightText>}
      />
      {place && !homeRegion && (
        <ListRow
          withTouchEffect
          arrowType="right"
          onClick={() => open(regionUrl(place))}
          contents={<ListRow.Texts type="2RowTypeA" top={`${place} 답례품 모두 보기`} bottom="공식 사이트로 이동해요" />}
        />
      )}
      {found.length === 0 ? (
        <Result
          title={homeRegion ? '사는 지역에는 기부할 수 없어요' : onlyLiked && liked.length === 0 ? '찜한 답례품이 없어요' : '맞는 답례품이 없어요'}
          description={
            homeRegion ? '다른 지역을 골라 주세요.'
              : onlyLiked && liked.length === 0 ? '마음에 드는 답례품을 열고 찜해 보세요.'
                : place ? '위에서 공식 사이트의 전체 목록을 볼 수 있어요.' : '다른 조건으로 찾아보세요.'
          }
          button={<Result.Button onClick={reset}>조건 지우기</Result.Button>}
        />
      ) : (
        <List>
          {found.map((g) => (
            <ListRow
              key={g.id}
              withTouchEffect
              arrowType="right"
              onClick={() => onOpen(g)}
              left={<Emoji gift={g} />}
              contents={
                <ListRow.Texts
                  type="3RowTypeA"
                  top={g.name}
                  middle={sort === 'region' ? `${g.region} · ${donation(g.region)}` : `${g.region} · ${sales(g)}`}
                  bottom={g.points === null ? '포인트는 공식 사이트에서 확인' : `${won(donationFor(g.points))} 기부하면 받아요`}
                />
              }
              right={g.soldOut === null ? undefined : <Stock gift={g} />}
            />
          ))}
        </List>
      )}
      <BottomInfo>
        <Post.Ul typography="t7">
          <Post.Li>정부나 지자체가 운영하는 앱이 아니에요. 공개된 자료를 모아 보여줘요.</Post.Li>
          <Post.Li>돌려받는 세금은 낸 세금이 적으면 줄어들 수 있어요.</Post.Li>
          <Post.Li>필요한 기부금은 포인트를 기부금의 30%로 받을 때 기준이에요. 지역마다 비율이 더 낮을 수 있어요.</Post.Li>
          <Post.Li>지역 기부액은 2025년에 모인 금액이에요. 언론 보도를 모은 값이라 공식 집계와 다를 수 있어요.</Post.Li>
          <Post.Li>{`답례품 목록은 ${day(updated)}에 고쳤어요.`}</Post.Li>
          <Post.Li>기부와 답례품 신청은 고향사랑e음에서 해요.</Post.Li>
        </Post.Ul>
      </BottomInfo>
      <BottomSheet
        open={picking !== ''}
        onClose={() => setPicking('')}
        header={<BottomSheet.Header>{sheet.current === 'home' ? '사는 지역을 골라 주세요' : '지역을 골라 주세요'}</BottomSheet.Header>}
        headerDescription={
          sheet.current === 'home'
            ? <BottomSheet.HeaderDescription>주민등록상 사는 지역에는 기부할 수 없어요. 고른 지역은 휴대폰에만 저장돼요.</BottomSheet.HeaderDescription>
            : undefined
        }
      >
        <BottomSheet.Select
          value={sheet.current === 'home' ? home : region}
          onChange={(e) => {
            if (picking === 'home') onHome(e.target.value);
            else { setRegion(e.target.value); setWithin(false); }
            setPicking('');
          }}
          options={
            sheet.current === 'home'
              ? homes.map((r) => ({ name: r, value: r }))
              : [{ name: '전체 지역', value: '' }, ...regions.map((r) => ({ name: counts.has(r) ? `${r} (${counts.get(r)})` : r, value: r }))]
          }
        />
      </BottomSheet>
    </>
  );
}

function Deadline() {
  const { openToast } = useToast();
  const left = daysLeft();
  const alertable = canAlert();
  if (left === null && !alertable) return null;
  const title = left === null ? '기부 마감 알림 받기' : left === 0 ? '오늘까지 기부하면 올해 공제받아요' : `올해 공제까지 ${left}일 남았어요`;
  const text = (
    <ListRow.Texts type="2RowTypeA" top={title} bottom={alertable ? (left === null ? '12월에 한 번 알려드려요' : '마감 알림 받기') : '12월 31일까지 기부해 주세요'} />
  );
  if (!alertable) return <ListRow contents={text} />;
  return (
    <ListRow
      withTouchEffect
      arrowType="right"
      contents={text}
      onClick={async () => {
        try { if (await agreeAlert()) openToast('기부 마감 전에 알려드릴게요.'); }
        catch { openToast('알림을 신청하지 못했어요. 잠시 후 다시 시도해 주세요.'); }
      }}
    />
  );
}

function GiftDetail({ gift, home, liked, onLike }: { gift: Gift; home: string; liked: boolean; onLike: () => void }) {
  const { openToast } = useToast();
  const open = useOpen();
  const title = useRef<HTMLDivElement>(null);
  const need = gift.points === null ? null : donationFor(gift.points);
  useEffect(() => title.current?.focus(), []);

  return (
    <>
      <div ref={title} tabIndex={-1} style={{ outline: 'none' }}>
        <Top
          upper={<Top.UpperAssetContent content={<Emoji gift={gift} />} />}
          title={<Top.TitleParagraph size={22}>{gift.name}</Top.TitleParagraph>}
          subtitleBottom={<Top.SubtitleParagraph size={15}>{isHome(gift.region, home) ? '사는 지역이라 기부할 수 없어요.' : gift.note || `${gift.region} 답례품이에요.`}</Top.SubtitleParagraph>}
        />
      </div>
      <div style={{ display: 'flex', gap: 8, padding: '0 24px 16px' }}>
        <Button size="medium" variant="weak" color={liked ? 'primary' : 'dark'} aria-pressed={liked} onClick={onLike}>{liked ? '찜했어요' : '찜하기'}</Button>
        <Button
          size="medium"
          variant="weak"
          color="dark"
          onClick={async () => {
            try {
              await shareGift(gift.id, `${gift.region} 답례품 '${gift.name}'${need === null ? '' : `, ${won(need)} 기부하면 받아요`}`);
            } catch { openToast('공유하지 못했어요. 잠시 후 다시 시도해 주세요.'); }
          }}
        >
          공유하기
        </Button>
      </div>
      {need !== null && (
        <>
          <TableRow align="space-between" left="필요한 기부금" right={won(need)} />
          <TableRow align="space-between" left="돌려받는 세금" right={refund(need)} />
          <Border variant="height16" />
        </>
      )}
      <TableRow align="space-between" left="지역" right={gift.region} />
      <TableRow align="space-between" left="종류" right={gift.kind} />
      <TableRow align="space-between" left="필요한 포인트" right={points(gift)} />
      <TableRow
        align="space-between"
        left="선택 가능 여부"
        right={gift.soldOut === null ? '공식 사이트에서 확인' : `${gift.soldOut ? '품절' : '선택 가능'} (${day(gift.checkedOn!)} 확인)`}
      />
      <TableRow align="space-between" left="2025년 지역 기부액" right={donation(gift.region, '확인 중')} />
      <Border variant="height16" />
      <ListHeader title={<ListHeader.TitleParagraph typography="t5" fontWeight="bold">이렇게 받아요</ListHeader.TitleParagraph>} />
      <div style={{ padding: '0 24px 16px' }}>
        <Post.Ol typography="t6">
          <Post.Li>{`고향사랑e음에 로그인하고 ${gift.region}에 기부해요.`}</Post.Li>
          <Post.Li>기부금의 최대 30%를 포인트로 받아요.</Post.Li>
          <Post.Li>답례품몰에서 포인트로 답례품을 신청해요.</Post.Li>
        </Post.Ol>
      </div>
      <BottomInfo>
        <Post.Ul typography="t7">
          <Post.Li>두 버튼 모두 고향사랑기부제 공식 사이트인 고향사랑e음으로 이동해요.</Post.Li>
          <Post.Li>기부한 지역의 답례품만 고를 수 있어요.</Post.Li>
          <Post.Li>포인트는 기부금의 최대 30%까지 받아요. 필요한 기부금은 30%로 계산했고, 지역마다 비율이 더 낮을 수 있어요.</Post.Li>
          <Post.Li>세금은 10만원까지 전액, 넘는 금액은 일부를 돌려받아요. 일부 비율은 기부한 해와 지역에 따라 달라요.</Post.Li>
          <Post.Li>낸 세금이 적으면 돌려받는 금액도 줄어들 수 있어요.</Post.Li>
          <Post.Li>구성과 포인트는 바뀔 수 있어요. 신청하기 전에 공식 사이트에서 확인해 주세요.</Post.Li>
        </Post.Ul>
      </BottomInfo>
      <FixedBottomCTA.Double
        leftButton={<CTAButton color="dark" variant="weak" onClick={() => open(gift.url ?? regionUrl(gift.region))}>답례품 보기</CTAButton>}
        rightButton={<CTAButton onClick={() => open(DONATE_URL)}>기부하러 가기</CTAButton>}
      />
    </>
  );
}

const donation = (region: string, unknown = '기부액 확인 중') => (region in donations ? `약 ${donations[region]}억원` : unknown);
const sales = (g: Gift) => (g.sales === null ? g.kind : `${g.sales}억원 판매`);

const Emoji = ({ gift }: { gift: Gift }) => (
  <ListRow.AssetText shape="squircle" size="medium" backgroundColor={adaptive.grey100} aria-hidden>{gift.emoji}</ListRow.AssetText>
);
const Stock = ({ gift }: { gift: Gift }) => (
  <Badge size="small" variant="weak" color={gift.soldOut ? 'elephant' : 'blue'}>{gift.soldOut ? '품절' : '선택 가능'}</Badge>
);
