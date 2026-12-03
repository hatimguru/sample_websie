import type { Dictionary } from '@/i18n';

/**
 * The sign-in pages' one illustrative element: a shipping label with its tracking
 * history, showing in a glance what the product keeps track of.
 */
export function Waybill({ t }: { t: Dictionary }) {
  const w = t.waybill;
  return (
    <figure aria-hidden="true" className="w-full max-w-sm -rotate-2 rounded-sm bg-surface text-ink shadow-[0_24px_60px_-20px_rgba(8,40,30,0.55)]">
      <div className="flex items-center justify-between border-b-2 border-ink px-5 py-3">
        <span className="text-xl font-bold">{t.brand}</span>
        <span className="tabular rounded-sm bg-ink px-2 py-0.5 text-lg font-bold text-surface" dir="ltr">
          RUH-04
        </span>
      </div>
      <div className="grid grid-cols-2 border-b border-dashed border-ink/40">
        <div className="border-e border-dashed border-ink/40 px-5 py-3">
          <div className="text-sm text-ink-soft">{w.from}</div>
          <div className="text-lg font-semibold">{w.riyadh}</div>
        </div>
        <div className="px-5 py-3">
          <div className="text-sm text-ink-soft">{w.to}</div>
          <div className="text-lg font-semibold">{w.jeddah}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 border-b border-dashed border-ink/40">
        <div className="border-e border-dashed border-ink/40 px-5 py-3">
          <div className="text-sm text-ink-soft">{w.pieces}</div>
          <div className="tabular text-lg font-semibold">1 / 2</div>
        </div>
        <div className="bg-hivis-tint px-5 py-3">
          <div className="text-sm text-ink-soft">{w.cod}</div>
          <div className="tabular text-lg font-semibold">
            345.00 <span className="text-sm font-normal">{w.currency}</span>
          </div>
        </div>
      </div>
      <div className="px-5 pt-4" dir="ltr">
        <div className="barcode" />
        <div className="tabular pt-1 text-center tracking-[0.3em]">7204 1189 3356</div>
      </div>
      <ol className="px-5 py-4">
        {w.events.map((event, i) => {
          const last = i === w.events.length - 1;
          return (
            <li key={event} className="flex items-center gap-3 py-1">
              <span className={`size-2.5 shrink-0 rounded-full ${last ? 'bg-signal' : 'border-2 border-ink/40'}`} />
              <span className={last ? 'font-semibold text-signal-deep' : 'text-ink-soft'}>{event}</span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
