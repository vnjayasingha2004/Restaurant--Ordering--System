// Ownership: Member 1 (project owner) — UI/UX.
//
// Manage > Sales: what finished orders brought in, day by day. Orders that are
// still open, rejected or cancelled don't count as sales.
import { useEffect, useState } from "react";

import { TYPE_LABEL } from "../../lib/orderStatus";
import { formatLkr } from "../../lib/price";
import { describeFailure } from "../../services/api";
import { getSales } from "../../services/adminService";
import type { SalesSummary, SalesTotal } from "../../types/admin";
import type { OrderType } from "../../types/order";
import { addDays, colomboDate } from "../reserve/booking";
import { previewSales } from "./teamPreview";

const RANGES = [
  { days: 1, label: "Today" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
] as const;

const PAYMENT_LABEL: Record<string, string> = { cash: "Cash", card: "Card", online: "Online" };

function shortDay(date: string, style: "narrow" | "full") {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    day: "numeric",
    month: "short",
    ...(style === "full" ? { weekday: "short" } : {}),
  }).format(new Date(`${date}T12:00:00+05:30`));
}

function DayChart({ days }: { days: SalesSummary["byDay"] }) {
  const most = Math.max(...days.map((day) => day.sales), 1);
  const labelEvery = Math.ceil(days.length / 7);
  return (
    <figure className="sales-days">
      <figcaption className="admin-group__title label">Sales by day</figcaption>
      <ol className="sales-days__bars" role="list">
        {days.map((day, index) => (
          <li key={day.date}>
            <button
              type="button"
              className="sales-days__day"
              aria-label={`${shortDay(day.date, "full")}: ${formatLkr(day.sales)}, ${day.orders} orders`}
            >
              <span className="sales-days__bar" style={{ height: `${(day.sales / most) * 100}%` }} />
              <span className="sales-days__tip" aria-hidden="true">
                {shortDay(day.date, "full")}
                <strong className="numerals">{formatLkr(day.sales)}</strong>
                {day.orders === 1 ? "1 order" : `${day.orders} orders`}
              </span>
            </button>
            <span className="sales-days__label" aria-hidden="true">
              {(days.length - 1 - index) % labelEvery === 0 ? shortDay(day.date, "narrow") : ""}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

function Split({ title, rows, labelOf }: { title: string; rows: SalesTotal[]; labelOf: (name: string) => string }) {
  return (
    <section>
      <h2 className="admin-group__title label">{title}</h2>
      <table className="sales-table">
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <th scope="row">{labelOf(row.name)}</th>
              <td className="numerals">{row.orders === 1 ? "1 order" : `${row.orders} orders`}</td>
              <td className="numerals">{formatLkr(row.sales)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

type Answer = { days: number; summary: SalesSummary | null; error: string | null };

export function SalesPanel({ mode }: { mode: "live" | "preview" }) {
  const [days, setDays] = useState<number>(7);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    let alive = true;
    const to = colomboDate(new Date());
    const from = addDays(to, 1 - days);
    const ask = mode === "preview" ? Promise.resolve(previewSales(from, days)) : getSales(from, to);
    ask
      .then((summary) => alive && setAnswer({ days, summary, error: null }))
      .catch((failure) => alive && setAnswer({ days, summary: null, error: describeFailure(failure).message }));
    return () => {
      alive = false;
    };
  }, [days, mode]);

  const summary = answer?.days === days ? answer.summary : null;
  const error = answer?.days === days ? answer.error : null;

  return (
    <div className="admin-panel">
      <div className="admin-panel__head">
        <p className="admin-panel__intro">Finished orders only. Cash and card count as paid when the order is handed over.</p>
        <div className="kitchen-board__filters" role="group" aria-label="Period">
          {RANGES.map((range) => (
            <button
              key={range.days}
              type="button"
              className="kitchen-board__filter"
              aria-pressed={days === range.days}
              onClick={() => setDays(range.days)}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="work-error" role="alert">
          {error}
        </p>
      )}
      {!summary && !error && <p className="work-empty">Adding it up…</p>}

      {summary && (
        <>
          <dl className="sales-totals">
            <div>
              <dt>Sales</dt>
              <dd className="numerals">{formatLkr(summary.totalSales)}</dd>
            </div>
            <div>
              <dt>Money received</dt>
              <dd className="numerals">{formatLkr(summary.moneyReceived)}</dd>
            </div>
            <div>
              <dt>Orders finished</dt>
              <dd className="numerals">{summary.orderCount}</dd>
            </div>
            <div>
              <dt>Average order</dt>
              <dd className="numerals">{formatLkr(summary.averageOrder)}</dd>
            </div>
            <div>
              <dt>Rejected or cancelled</dt>
              <dd className="numerals">{summary.stoppedOrders}</dd>
            </div>
          </dl>

          {summary.moneyReceived < summary.totalSales && (
            <p className="admin-panel__intro">
              {formatLkr(summary.totalSales - summary.moneyReceived)} is from orders that were never marked as paid.
            </p>
          )}

          {summary.orderCount === 0 ? (
            <p className="kitchen-board__empty">No finished orders in this period yet.</p>
          ) : (
            <>
              {summary.byDay.length > 1 && <DayChart days={summary.byDay} />}
              <div className="sales-splits">
                <Split title="How it was ordered" rows={summary.byType} labelOf={(name) => TYPE_LABEL[name as OrderType] ?? name} />
                <Split title="How it was paid" rows={summary.byPayment} labelOf={(name) => PAYMENT_LABEL[name] ?? name} />
                <section>
                  <h2 className="admin-group__title label">Best sellers</h2>
                  <table className="sales-table">
                    <tbody>
                      {summary.topDishes.map((dish) => (
                        <tr key={dish.name}>
                          <th scope="row">{dish.name}</th>
                          <td className="numerals">{dish.quantity} sold</td>
                          <td className="numerals">{formatLkr(dish.sales)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
