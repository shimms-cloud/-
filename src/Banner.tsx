import { TossAds } from '@apps-in-toss/web-framework';
import { memo, useEffect, useRef, useState } from 'react';

// 실제 광고 ID는 콘솔에서 받아 빌드할 때 VITE_AD_BANNER_ID로 넣어요. 테스트 광고가 든 채로 출시되지 않게, ID 없이 빌드하면 광고 자리를 없애요.
const AD_ID: string = import.meta.env.VITE_AD_BANNER_ID || (import.meta.env.DEV ? 'ait-ad-test-banner-id' : '');

let initPromise: Promise<void> | null = null;
const initOnce = () =>
  (initPromise ??= new Promise<void>((resolve, reject) =>
    TossAds.initialize({ callbacks: { onInitialized: () => resolve(), onInitializationFailed: reject } }),
  ));

export const Banner = memo(function Banner() {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const supported = !!AD_ID && TossAds.initialize.isSupported() && TossAds.attachBanner.isSupported();

  useEffect(() => {
    if (!supported || !ref.current) return;
    const el = ref.current;
    let result: ReturnType<typeof TossAds.attachBanner> | undefined;
    initOnce()
      .then(() => { result = TossAds.attachBanner(AD_ID, el); })
      .catch(() => setFailed(true)); // 광고가 실패해도 계산 기능은 그대로 써요
    return () => result?.destroy();
  }, [supported]);

  if (!supported || failed) return null;
  return <div ref={ref} style={{ width: '100%', minHeight: 96, margin: '24px 0 8px' }} />;
});
