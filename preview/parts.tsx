// 웹 브라우저 미리보기용 화면 부품이에요. 토스 앱에는 들어가지 않아요.
// 토스 디자인 부품(TDS)과 SDK는 앱인토스 밖에서 쓸 수 없어서, App.tsx가 쓰는 만큼만 비슷하게 직접 만들었어요.
import { Children, cloneElement, type ComponentProps, type CSSProperties, type ReactElement, type ReactNode, useEffect, useId, useRef } from 'react';
import './parts.css';

type Box = { children?: ReactNode };

export const colors = {
  grey50: '#F9FAFB', grey600: '#6B7684', grey700: '#4E5968', grey800: '#333D4B', grey900: '#191F28',
  red50: '#FFEEEE', red500: '#F04452', blue50: '#E8F3FF', blue500: '#3182F6',
};

// 토스 앱에만 있는 기능: 뒤로가기 이벤트와 광고는 없는 것으로 알려 줘요
export const graniteEvent = { addEventListener: () => () => {} };
const unsupported = { isSupported: () => false };
export const TossAds = { initialize: unsupported, attachBanner: unsupported };
export const TDSMobileAITProvider = ({ children }: Box) => <>{children}</>;

const SIZE = { t3: 22, t5: 17, t6: 15, t7: 13 };
type TextProps = Box & { typography: keyof typeof SIZE; color?: string; fontWeight?: 'bold'; display?: 'block'; style?: CSSProperties };
export const Text = ({ typography, color, fontWeight, style, children }: TextProps) => (
  <span className="p-text" style={{ fontSize: SIZE[typography], color, fontWeight, ...style }}>{children}</span>
);

export const Top = ({ title, subtitleBottom }: { title: ReactNode; subtitleBottom: ReactNode }) => <header className="p-top">{title}{subtitleBottom}</header>;
Top.TitleParagraph = ({ children }: Box & { size?: number }) => <h1>{children}</h1>;
Top.SubtitleParagraph = ({ children }: Box) => <p>{children}</p>;

type FieldProps = Omit<ComponentProps<'input'>, 'suffix'> & { label?: string; help?: ReactNode; hasError?: boolean; suffix?: string; right?: ReactNode; variant?: string; labelOption?: string };
export function TextField({ label, help, hasError, suffix, right, variant: _v, labelOption: _l, ...input }: FieldProps) {
  const id = useId();
  return (
    <div className={hasError ? 'p-field error' : 'p-field'}>
      <label htmlFor={id}>{label}</label>
      <div className="box"><input id={id} aria-invalid={hasError} aria-describedby={help ? id + 'h' : undefined} {...input} />{suffix && <span>{suffix}</span>}{right}</div>
      {help && <p id={id + 'h'}>{help}</p>}
    </div>
  );
}

type ItemProps = Box & { value: string; name?: string; checked?: boolean; onPick?: (v: string) => void };
type SegmentProps = Box & { value: string; onChange: (v: string) => void; className?: string; alignment?: string; 'aria-label'?: string };
export function SegmentedControl({ value, onChange, children, className = '', 'aria-label': label }: SegmentProps) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={`p-segment ${className}`}>
      {Children.map(children, (c) => { const item = c as ReactElement<ItemProps>; return cloneElement(item, { name, checked: item.props.value === value, onPick: onChange }); })}
    </div>
  );
}
SegmentedControl.Item = ({ value, name, checked = false, onPick, children }: ItemProps) => (
  <label><input type="radio" name={name} value={value} checked={checked} onChange={() => onPick?.(value)} /><span>{children}</span></label>
);

type ButtonProps = ComponentProps<'button'> & { size?: string; variant?: string };
export const Button = ({ size, variant: _v, color, ...rest }: ButtonProps) => <button type="button" className={`p-button ${color} ${size}`} {...rest} />;
export const FixedBottomCTA = (props: ComponentProps<'button'>) => <div className="p-cta fixed"><button type="button" {...props} /></div>;

export const List = ({ children }: Box) => <ul className="p-list">{children}</ul>;
export const ListRow = ({ contents, right, onClick }: { contents: ReactNode; right?: ReactNode; onClick?: () => void }) => (
  <li><button type="button" onClick={onClick}>{contents}{right}</button></li>
);
ListRow.Texts = ({ top, bottom }: { type?: string; top: ReactNode; bottom: ReactNode }) => <span><b>{top}</b><small>{bottom}</small></span>;
export const ListHeader = ({ title }: { title: ReactNode }) => <div className="p-listheader">{title}</div>;
ListHeader.TitleParagraph = ({ children }: Box & { typography?: string; fontWeight?: string }) => <h2>{children}</h2>;

type SheetProps = Box & { open: boolean; onClose: () => void; maxHeight?: string; header: ReactNode; cta: ReactNode };
export function BottomSheet({ open, onClose, maxHeight, header, cta, children }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="p-dim" onClick={onClose}>
      <div className="p-sheet" role="dialog" aria-modal="true" tabIndex={-1} ref={ref} style={{ maxHeight }} onClick={(e) => e.stopPropagation()}>
        <i />{header}<div className="body">{children}</div>{cta}
      </div>
    </div>
  );
}
BottomSheet.Header = ({ children }: Box) => <h1>{children}</h1>;
BottomSheet.CTA = (props: ComponentProps<'button'>) => <div className="p-cta"><button type="button" {...props} /></div>;
