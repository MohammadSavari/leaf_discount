import { stepPath } from '@/lib/chart';
import * as deals from '@/lib/deals';
import { formatAgo, formatDateTime } from '@/lib/format';
import { isLowest, lastChange, type PriceChange } from '@/lib/price-changes';
import { text } from '@/lib/text';
import type { PricePoint } from '@/lib/watchlist';

const WIDTH = 96;
const HEIGHT = 28;

// A tiny price line. The words next to it say the same, so screen readers skip it.
function Sparkline({ history, seenAt }: { history: PricePoint[]; seenAt: number }) {
  const start = history[0]?.t ?? seenAt;
  const end = Math.max(seenAt, history.at(-1)?.t ?? seenAt);
  const prices = history.map(h => h.p);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  const x = (t: number) => 2 + ((t - start) / (end - start || 1)) * (WIDTH - 4);
  const y = (p: number) => 3 + ((high - p) / (high - low || 1)) * (HEIGHT - 6);
  return (
    <svg className="sparkline" width={WIDTH} height={HEIGHT} aria-hidden="true">
      <path d={stepPath(history, end, x, y)} />
    </svg>
  );
}

export function ChangeText({ change: c }: { change: PriceChange }) {
  const down = c.to < c.from;
  const amount = deals.money(Math.abs(c.to - c.from));
  const percent = Math.round((Math.abs(c.to - c.from) / c.from) * 100);
  return <span className={down ? 'down' : 'up'}>{down ? text.down(amount) : text.up(amount)} ({percent}%)</span>;
}

// The latest price change of an item. Shows nothing until its price has changed.
export function LatestChange({ item }: { item: { sale: number; history: PricePoint[]; seenAt: number } }) {
  const change = lastChange(item.history);
  if (!change) return null;
  return (
    <div className="change">
      <p>
        <ChangeText change={change} /> {text.from(deals.money(change.from))}
        {' · '}<time dateTime={new Date(change.at).toISOString()} title={formatDateTime(change.at)}>{formatAgo(change.at)}</time>
      </p>
      <Sparkline history={item.history} seenAt={item.seenAt} />
      {isLowest(item) && <span className="tag good">{text.filter.lowest}</span>}
    </div>
  );
}
