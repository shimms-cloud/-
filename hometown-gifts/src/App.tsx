import { Device } from '@apps-in-toss/web-framework';
import { adaptive } from '@toss/tds-colors';
import {
  Badge, Border, BottomInfo, BottomSheet, Checkbox, Chip, ChipItem, CTAButton, FixedBottomCTA, List, ListHeader, ListRow, Post,
  Result, SearchField, SegmentedControl, TableRow, Top, useToast,
} from '@toss/tds-mobile';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { donationFor, donations, gifts, kinds, plain, regionCodes, regionUrl, selectGifts, taxCredit, updated, won, type Gift, type Sort } from './gifts.ts';

const regions = Object.keys(regionCodes);
const counts = new Map<string, number>();
for (const g of gifts) counts.set(g.region, (counts.get(g.region) ?? 0) + 1);
// 품절 여부가 일부만 채워졌을 때 거르면 멀쩡한 답례품이 사라져 보여요.
const hasAllStock = gifts.every((g) => g.soldOut !== null);

const sortHelp: Record<Sort, string> = {
  pick: '10만원까지는 기부금을 전액 공제받아요. 그 안에서 포인트가 큰 답례품부터 보여줘요.',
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
const day = (d: string) => d.replaceAll('-', '. ');

const onHash = (f: () => void) => {
  addEventListener('hashchange', f);
  return () => removeEventListener('hashchange', f);
};

export function App() {
  const hash = useSyncExternalStore(onHash, () => location.hash);
  const listScroll = useRef(0);
  const id = hash.slice(1);
  const gift = gifts.find((g) => g.id === id);

  useLayoutEffect(() => { scrollTo(0, id ? 0 : listScroll.current); }, [id]);

  // 목록을 지우지 않고 가려 둬야 뒤로 왔을 때 고른 조건이 그대로 남아요.
  return (
    <>
      <div hidden={id !== ''}>
        <GiftList onOpen={(g) => { listScroll.current = scrollY; location.hash = g.id; }} />
      </div>
      {gift && <GiftDetail gift={gift} />}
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

function GiftList({ onOpen }: { onOpen: (g: Gift) => void }) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [region, setRegion] = useState('');
  const [sort, setSort] = useState<Sort>('pick');
  const [affordable, setAffordable] = useState(false);
  const [inStock, setInStock] = useState(false);
  const [picking, setPicking] = useState(false);
  const open = useOpen();
  // 목록에 아직 없는 지역도 공식 사이트의 그 지역 답례품으로 바로 갈 수 있게 해요.
  const near = query.trim() ? regions.filter((r) => plain(r).includes(plain(query))) : [];
  const place = region || (near.length === 1 ? near[0] : ''); // '남구'처럼 여러 곳이면 고르지 않아요
  const found = selectGifts(gifts, { query, kind, region, affordable, inStock, sort });
  const reset = () => { setQuery(''); setKind(''); setRegion(''); setAffordable(false); setInStock(false); };

  return (
    <>
      <Top
        title={<Top.TitleParagraph size={22}>고향사랑기부 답례품을{'\n'}찾아보세요</Top.TitleParagraph>}
        subtitleBottom={<Top.SubtitleParagraph size={15}>얼마를 기부하면 받을 수 있는지 알려드려요</Top.SubtitleParagraph>}
      />
      <SearchField
        value={query}
        placeholder="답례품이나 지역 검색"
        aria-label="답례품이나 지역 검색"
        onChange={(e) => {
          if (!query) { setKind(''); setRegion(''); } // 검색을 시작하면 종류와 지역을 가리지 않고 찾아요
          setQuery(e.target.value);
        }}
        onDeleteClick={() => setQuery('')}
      />
      <Chip wrap aria-label="답례품 종류">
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
      <CheckRow label="10만원 이하 기부로 받는 것만" checked={affordable} onChange={setAffordable} />
      {hasAllStock && <CheckRow label="품절 제외" checked={inStock} onChange={setInStock} />}
      <ListHeader
        title={
          <ListHeader.TitleSelector typography="t5" color={adaptive.grey800} fontWeight="bold" onClick={() => setPicking(true)}>
            {region || '전체 지역'}
          </ListHeader.TitleSelector>
        }
        description={<ListHeader.DescriptionParagraph>{sortHelp[sort]}</ListHeader.DescriptionParagraph>}
        descriptionPosition="bottom"
        right={<ListHeader.RightText typography="t6" color={adaptive.grey600}>{`${found.length}개`}</ListHeader.RightText>}
      />
      {place && (
        <ListRow
          withTouchEffect
          arrowType="right"
          onClick={() => open(regionUrl(place))}
          contents={<ListRow.Texts type="2RowTypeA" top={`${place} 답례품 모두 보기`} bottom="공식 사이트로 이동해요" />}
        />
      )}
      {found.length === 0 ? (
        <Result
          title={place && !counts.has(place) ? `${place} 답례품은 준비 중이에요` : '맞는 답례품이 없어요'}
          description={place ? '공식 사이트에서 바로 볼 수 있어요.' : '다른 조건으로 찾아보세요.'}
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
                  bottom={g.points === null ? '필요한 기부금 확인 중' : `${won(donationFor(g.points))} 기부하면 받아요`}
                />
              }
              right={g.soldOut === null ? undefined : <Stock gift={g} />}
            />
          ))}
        </List>
      )}
      <BottomInfo>
        <Post.Ul typography="t7">
          <Post.Li>필요한 기부금은 포인트를 기부금의 30%로 받을 때 기준이에요. 지역마다 비율이 더 낮을 수 있어요.</Post.Li>
          <Post.Li>지역 기부액은 2025년에 모인 금액이에요. 언론 보도를 모은 값이라 공식 집계와 다를 수 있어요.</Post.Li>
          <Post.Li>{`답례품 목록은 ${day(updated)}에 고쳤어요.`}</Post.Li>
          <Post.Li>기부와 답례품 신청은 고향사랑e음에서 해요.</Post.Li>
        </Post.Ul>
      </BottomInfo>
      <BottomSheet open={picking} onClose={() => setPicking(false)} header={<BottomSheet.Header>지역을 골라 주세요</BottomSheet.Header>}>
        <BottomSheet.Select
          value={region}
          onChange={(e) => { setRegion(e.target.value); setPicking(false); }}
          options={[{ name: '전체 지역', value: '' }, ...regions.map((r) => ({ name: counts.has(r) ? `${r} (${counts.get(r)})` : r, value: r }))]}
        />
      </BottomSheet>
    </>
  );
}

function GiftDetail({ gift }: { gift: Gift }) {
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
          subtitleBottom={<Top.SubtitleParagraph size={15}>{gift.note || `${gift.region} 답례품이에요.`}</Top.SubtitleParagraph>}
        />
      </div>
      {need !== null && (
        <>
          <TableRow align="space-between" left="필요한 기부금" right={won(need)} />
          <TableRow align="space-between" left="돌려받는 세금" right={`최대 ${won(taxCredit(need))}`} />
          <TableRow align="space-between" left="실제로 내는 돈" right={won(need - taxCredit(need))} />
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
      <BottomInfo>
        <Post.Ul typography="t7">
          <Post.Li>두 버튼 모두 고향사랑기부제 공식 사이트인 고향사랑e음으로 이동해요.</Post.Li>
          <Post.Li>기부한 지역의 답례품만 고를 수 있어요.</Post.Li>
          <Post.Li>포인트는 기부금의 최대 30%까지 받아요. 필요한 기부금은 30%로 계산했고, 지역마다 비율이 더 낮을 수 있어요.</Post.Li>
          <Post.Li>세금은 2026년 기부분 기준으로 10만원까지 전액, 10만원 넘는 금액은 20만원까지 44%, 그 위는 16.5%를 돌려받아요.</Post.Li>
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
const CheckRow = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <ListRow
    as="label"
    border="none"
    verticalPadding="small"
    left={<Checkbox.Line size={24} checked={checked} onCheckedChange={onChange} />}
    contents={<ListRow.Texts type="1RowTypeC" top={label} />}
  />
);
