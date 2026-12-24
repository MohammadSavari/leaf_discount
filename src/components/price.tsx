import * as deals from '@/lib/deals';
import { formatAgo, formatDateTime } from '@/lib/format';
import { text } from '@/lib/text';
import type { Watch } from '@/lib/watchlist';

type Priced = Pick<Watch, 'sale' | 'list' | 'discount' | 'type'>;

export function Price({ watch: w, large = false }: { watch: Priced; large?: boolean }) {
  return (
    <p className={large ? 'price large' : 'price'}>
      <span className="visually-hidden">{text.now} </span>
      <strong>{deals.money(w.sale)}</strong>
      {w.list !== null && (
        <>
          <span className="visually-hidden"> {text.was} </span>
          <s>{deals.money(w.list)}</s>
          <span>{text.off(w.discount)}</span>
        </>
      )}
      {w.type && <span className="tag">{text.types[w.type]}</span>}
    </p>
  );
}

export function AlertBadge({ watch: w }: { watch: Watch }) {
  const alert = deals.watchAlert(w);
  if (!alert) return null;
  return (
    <p className="alert">
      {alert === 'target' ? `✓ ${text.targetReached}` : `▼ ${text.dropped(deals.money(w.addedSale - w.sale))}`}
    </p>
  );
}

export function LastSeen({ at }: { at: number }) {
  return (
    <p className="muted">
      {text.lastSeen} <time dateTime={new Date(at).toISOString()} title={formatDateTime(at)}>{formatAgo(at)}</time>
    </p>
  );
}
