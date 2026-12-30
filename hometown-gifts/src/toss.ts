import { Notification, Share, Storage } from '@apps-in-toss/web-framework';
import { useEffect, useRef, useState } from 'react';

/** 콘솔에 등록한 appName과 똑같아야 공유 링크가 열려요. */
const APP = 'hometown-gifts';
/** 콘솔 '푸시알림'에 등록한 기부 마감 알림의 발송 코드와 똑같아야 해요. */
const DEADLINE_ALERT = `${APP}-deadline`;

/** 휴대폰에만 저장하는 값. 토스 밖(개발용 브라우저)에서는 localStorage를 써요. */
export function useSaved<T>(key: string, first: T, valid: (v: unknown) => v is T) {
  const [value, setValue] = useState(first);
  const touched = useRef(false);
  useEffect(() => {
    // 토스 밖에서는 Storage가 바로 오류를 던져서 async로 감싸요
    (async () => Storage.getItem(key))().catch(() => localStorage.getItem(key)).then((s) => {
      const v = JSON.parse(s ?? 'null');
      if (!touched.current && valid(v)) setValue(v); // 읽는 사이에 바꾼 값은 덮어쓰지 않아요
    }).catch(() => {});
  }, []);
  const save = (v: T) => {
    touched.current = true;
    setValue(v);
    const s = JSON.stringify(v);
    (async () => Storage.setItem(key, s))().catch(() => localStorage.setItem(key, s)).catch(() => {});
  };
  return [value, save] as const;
}

export async function shareGift(id: string, message: string) {
  const link = await Share.createLink({ path: `intoss://${APP}?gift=${encodeURIComponent(id)}` });
  await Share.sendMessage({ message: `${message}\n${link}` });
}

export function canAlert() {
  try { return Notification.requestAgreement.isSupported(); } catch { return false; }
}

/** 기부 마감 알림 동의를 받아요. 거절하면 false예요. */
export function agreeAlert() {
  return new Promise<boolean>((resolve, reject) => {
    const stop = Notification.requestAgreement({
      options: { templateCode: DEADLINE_ALERT },
      onEvent: ({ type }) => { stop(); resolve(type !== 'agreementRejected'); },
      onError: (e) => { stop(); reject(e); },
    });
  });
}
