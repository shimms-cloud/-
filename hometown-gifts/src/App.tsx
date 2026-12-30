import { Device } from '@apps-in-toss/web-framework';
import { adaptive } from '@toss/tds-colors';
import {
  Badge, BottomInfo, BottomSheet, Chip, ChipItem, FixedBottomCTA, List, ListHeader, ListRow, Post,
  Result, SegmentedControl, TableRow, Top, useToast,
} from '@toss/tds-mobile';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { donations, gifts, selectGifts, type Gift, type Sort } from './gifts.ts';

const kinds = [...new Set(gifts.map((g) => g.kind))];
const regions = [...new Set(gifts.map((g) => g.region))].sort((a, b) => (donations[b] ?? -1) - (donations[a] ?? -1));
// 일부만 채워진 자료로 거르면 멀쩡한 답례품이 사라져 보여요. 전부 채워졌을 때만 필터를 보여줘요.
const hasAllPoints = gifts.every((g) => g.points !== null);
const hasAllStock = gifts.every((g) => g.soldOut !== null);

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
  const [kind, setKind] = useState('');
  const [region, setRegion] = useState('');
  const [sort, setSort] = useState<Sort>('gift');
  const [affordable, setAffordable] = useState(false);
  const [inStock, setInStock] = useState(false);
  const [picking, setPicking] = useState(false);
  const found = selectGifts(gifts, { kind, region, affordable, inStock, sort });
  const reset = () => { setKind(''); setRegion(''); setAffordable(false); setInStock(false); };

  return (
    <>
      <Top
        title={<Top.TitleParagraph size={22}>고향사랑기부 답례품을{'\n'}찾아보세요</Top.TitleParagraph>}
        subtitleBottom={<Top.SubtitleParagraph size={15}>2025년에 인기 많았던 답례품을 모았어요</Top.SubtitleParagraph>}
      />
      <Chip aria-label="답례품 종류">
        {['', ...kinds].map((k) => (
          <ChipItem key={k} selected={kind === k} onClick={() => setKind(k)}>{k || '전체'}</ChipItem>
        ))}
      </Chip>
      <div style={{ padding: '8px 0' }}>
        <SegmentedControl value={sort} onChange={(v) => setSort(v as Sort)} aria-label="정렬">
          <SegmentedControl.Item value="gift">답례품 인기순</SegmentedControl.Item>
          <SegmentedControl.Item value="region">지역 기부액순</SegmentedControl.Item>
        </SegmentedControl>
      </div>
      {(hasAllPoints || hasAllStock) && (
        <Chip kind="action" aria-label="조건">
          {hasAllPoints && <ChipItem selected={affordable} onClick={() => setAffordable(!affordable)}>3만P 이하</ChipItem>}
          {hasAllStock && <ChipItem selected={inStock} onClick={() => setInStock(!inStock)}>품절 제외</ChipItem>}
        </Chip>
      )}
      <ListHeader
        title={
          <ListHeader.TitleSelector typography="t5" color={adaptive.grey800} fontWeight="bold" onClick={() => setPicking(true)}>
            {region || '전체 지역'}
          </ListHeader.TitleSelector>
        }
        right={<ListHeader.RightText typography="t6" color={adaptive.grey600}>{`${found.length}개`}</ListHeader.RightText>}
      />
      {found.length === 0 ? (
        <Result
          title="맞는 답례품이 없어요"
          description="다른 조건으로 찾아보세요."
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
                  type="2RowTypeA"
                  top={g.name}
                  bottom={sort === 'region' ? `${g.region} · ${donation(g.region)}` : `${g.region} · ${sales(g)}`}
                />
              }
              right={g.soldOut === null ? undefined : <Stock gift={g} />}
            />
          ))}
        </List>
      )}
      <BottomInfo>
        <Post.Ul typography="t7">
          <Post.Li>인기순은 2025년 판매액이 발표된 답례품부터 보여줘요.</Post.Li>
          <Post.Li>지역 기부액은 2025년에 모인 금액이에요. 언론 보도를 모은 값이라 공식 집계와 다를 수 있어요.</Post.Li>
          <Post.Li>기부와 답례품 신청은 고향사랑e음에서 해요.</Post.Li>
        </Post.Ul>
      </BottomInfo>
      <BottomSheet open={picking} onClose={() => setPicking(false)} header={<BottomSheet.Header>지역을 골라 주세요</BottomSheet.Header>}>
        <BottomSheet.Select
          value={region}
          onChange={(e) => { setRegion(e.target.value); setPicking(false); }}
          options={[{ name: '전체 지역', value: '' }, ...regions.map((r) => ({ name: r, value: r }))]}
        />
      </BottomSheet>
    </>
  );
}

function GiftDetail({ gift }: { gift: Gift }) {
  const { openToast } = useToast();
  const title = useRef<HTMLDivElement>(null);
  useEffect(() => title.current?.focus(), []);

  return (
    <>
      <div ref={title} tabIndex={-1} style={{ outline: 'none' }}>
        <Top
          upper={<Top.UpperAssetContent content={<Emoji gift={gift} />} />}
          title={<Top.TitleParagraph size={22}>{gift.name}</Top.TitleParagraph>}
          subtitleBottom={<Top.SubtitleParagraph size={15}>{gift.note}</Top.SubtitleParagraph>}
        />
      </div>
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
          <Post.Li>기부한 지역의 답례품만 고를 수 있어요.</Post.Li>
          <Post.Li>포인트는 기부금의 최대 30%까지 받아요. 10만원을 기부하면 최대 3만P예요.</Post.Li>
          <Post.Li>구성과 포인트는 바뀔 수 있어요. 신청하기 전에 공식 사이트에서 확인해 주세요.</Post.Li>
        </Post.Ul>
      </BottomInfo>
      <FixedBottomCTA
        onClick={async () => {
          try { await Device.openURL(gift.url); } catch { openToast('페이지를 열지 못했어요. 잠시 후 다시 시도해 주세요.'); }
        }}
      >
        고향사랑e음에서 보기
      </FixedBottomCTA>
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
