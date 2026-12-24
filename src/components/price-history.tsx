import * as deals from '@/lib/deals';
import { formatDate } from '@/lib/format';
import { text } from '@/lib/text';
import type { PricePoint } from '@/lib/watchlist';
import { ChangeText } from './price-change';
import { PriceChart } from './price-chart';

export function PriceHistory({ history, seenAt, target }: { history: PricePoint[]; seenAt: number; target: number | null }) {
  const start = history[0];
  return (
    <section className="card">
      <h2>{text.history}</h2>
      {!start ? <p>{text.noHistory}</p> : (
        <>
          <PriceChart
            history={history}
            seenAt={seenAt}
            target={target}
            startLabel={formatDate(start.t)}
            endLabel={formatDate(Math.max(seenAt, history.at(-1)?.t ?? 0))}
          />
          <table>
            <caption>{text.changes}</caption>
            <thead>
              <tr><th scope="col">{text.date}</th><th scope="col">{text.price}</th><th scope="col">{text.change}</th></tr>
            </thead>
            <tbody>
              {history.map((h, i) => {
                const before = history[i - 1];
                return (
                  <tr key={i}>
                    <td>{formatDate(h.t)}</td>
                    <td>{deals.money(h.p)}</td>
                    <td>{before ? <ChangeText change={{ at: h.t, from: before.p, to: h.p }} /> : text.firstSeen}</td>
                  </tr>
                );
              }).reverse()}
            </tbody>
          </table>
          <p className="muted">{text.historyNote}</p>
        </>
      )}
    </section>
  );
}
