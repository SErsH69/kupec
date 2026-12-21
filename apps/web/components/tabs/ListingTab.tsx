'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { groupInt, money } from '@kupec/core';
import { useStore } from '../../lib/store';
import { Card } from '../ui';

type Kind = 'sell' | 'buy' | 'trade';
const KIND_LABEL: Record<Kind, string> = { sell: 'ПРОДАЮ', buy: 'КУПЛЮ', trade: 'ОБМЕН' };

const ACCENTS = [
  { key: 'green', val: '#34d399' },
  { key: 'blue', val: '#4f8cff' },
  { key: 'amber', val: '#fbbf24' },
  { key: 'pink', val: '#f472b6' },
];

const W = 1000;
const H = 520;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Перенос текста по ширине; возвращает строки. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function ListingTab() {
  const { rows, server } = useStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [kind, setKind] = useState<Kind>('sell');
  const [item, setItem] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('');
  const [contact, setContact] = useState('');
  const [note, setNote] = useState('');
  const [accent, setAccent] = useState(ACCENTS[0]!.val);

  const itemNames = useMemo(
    () => Array.from(new Set(rows.filter((r) => r._path === 'items' && r.name).map((r) => r.name))).sort(),
    [rows],
  );

  // Рыночная средняя для подсказки автоподстановки цены.
  const marketAvg = useMemo(() => {
    const q = item.trim().toLowerCase();
    if (!q) return null;
    const r = rows.find((x) => x._path === 'items' && x.name.toLowerCase() === q);
    return r?.avg && r.avg > 0 ? r.avg : null;
  }, [rows, item]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    // фон
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0f1420');
    g.addColorStop(1, '#161c2b');
    ctx.fillStyle = g;
    roundRect(ctx, 0, 0, W, H, 28);
    ctx.fill();
    // рамка-акцент
    ctx.lineWidth = 3;
    ctx.strokeStyle = accent;
    roundRect(ctx, 6, 6, W - 12, H - 12, 24);
    ctx.stroke();

    const pad = 56;

    // бейдж типа
    ctx.font = '700 30px system-ui, sans-serif';
    const label = KIND_LABEL[kind];
    const bw = ctx.measureText(label).width + 36;
    ctx.fillStyle = accent;
    roundRect(ctx, pad, 46, bw, 48, 12);
    ctx.fill();
    ctx.fillStyle = '#0f1420';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pad + 18, 46 + 25);

    // сервер справа
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillStyle = '#8a93a6';
    ctx.textAlign = 'right';
    ctx.fillText(server, W - pad, 70);
    ctx.textAlign = 'left';

    // название товара
    ctx.fillStyle = '#eef2f8';
    ctx.font = '800 64px system-ui, sans-serif';
    const nameLines = wrap(ctx, item || 'Название товара', W - pad * 2).slice(0, 2);
    let y = 170;
    for (const ln of nameLines) {
      ctx.fillText(ln, pad, y);
      y += 72;
    }

    // цена
    y = Math.max(y + 10, 340);
    const priceNum = Number(price.replace(/[^\d]/g, '')) || 0;
    const qtyNum = Number(qty.replace(/[^\d]/g, '')) || 0;
    ctx.fillStyle = accent;
    ctx.font = '800 76px system-ui, sans-serif';
    const priceText = priceNum > 0 ? `$${groupInt(priceNum)}` : '$—';
    ctx.fillText(priceText, pad, y);
    const pw = ctx.measureText(priceText).width;
    ctx.fillStyle = '#8a93a6';
    ctx.font = '500 30px system-ui, sans-serif';
    ctx.fillText(qtyNum > 0 ? ` / шт · ${groupInt(qtyNum)} шт` : ' / шт', pad + pw + 14, y + 6);

    // контакт + заметка
    y += 70;
    ctx.fillStyle = '#c7cedb';
    ctx.font = '600 30px system-ui, sans-serif';
    if (contact.trim()) {
      ctx.fillText(`📞 ${contact.trim()}`, pad, y);
      y += 46;
    }
    if (note.trim()) {
      ctx.fillStyle = '#8a93a6';
      ctx.font = '400 26px system-ui, sans-serif';
      const noteLines = wrap(ctx, note.trim(), W - pad * 2).slice(0, 2);
      for (const ln of noteLines) {
        ctx.fillText(ln, pad, y);
        y += 36;
      }
    }

    // футер — наш бренд (нейтральный)
    ctx.fillStyle = '#5b6474';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('kupec · аналитика маркета', pad, H - 34);
  }, [kind, item, price, qty, contact, note, accent, server]);

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.download = `kupec-${kind}-${(item || 'tovar').replace(/\s+/g, '_').slice(0, 30)}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

  const field = 'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent';

  return (
    <div className="flex flex-col gap-4">
      <Card className="border-accent/30 bg-accent/5 p-3 text-xs leading-relaxed text-muted">
        Собери картинку-объявление для продажи/покупки и скинь её в игровой чат или Discord одним
        изображением. Заполни поля — превью обновляется сразу, кнопка «Скачать PNG» сохранит картинку.
        Если товар есть на рынке — предложим подставить среднюю цену.
      </Card>

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {/* Форма */}
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            {(['sell', 'buy', 'trade'] as Kind[]).map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-sm transition ${
                  k === kind ? 'bg-accent/15 font-semibold text-accent-2' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
                }`}
              >
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>

          <div>
            <input
              list="listing-items"
              value={item}
              onChange={(e) => setItem(e.target.value)}
              placeholder="Товар (название)"
              className={field}
            />
            <datalist id="listing-items">
              {itemNames.slice(0, 500).map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </div>

          <div>
            <input
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Цена за штуку, $"
              className={field}
            />
            {marketAvg != null && (
              <button
                onClick={() => setPrice(String(Math.round(marketAvg)))}
                className="mt-1 text-[11px] text-accent-2 hover:underline"
              >
                рынок ~{money(marketAvg)} — подставить
              </button>
            )}
          </div>

          <input
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="Количество (необязательно)"
            className={field}
          />
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Контакт (Discord / номер в игре)"
            className={field}
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Заметка (необязательно)"
            className={field}
          />

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">Цвет:</span>
            {ACCENTS.map((a) => (
              <button
                key={a.key}
                onClick={() => setAccent(a.val)}
                className={`h-6 w-6 rounded-full border-2 ${accent === a.val ? 'border-txt' : 'border-transparent'}`}
                style={{ backgroundColor: a.val }}
                aria-label={a.key}
              />
            ))}
          </div>

          <button
            onClick={download}
            className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            ⬇️ Скачать PNG
          </button>
        </div>

        {/* Превью */}
        <Card className="flex items-center justify-center overflow-hidden p-3">
          <canvas
            ref={canvasRef}
            style={{ width: '100%', maxWidth: W, height: 'auto', aspectRatio: `${W} / ${H}` }}
          />
        </Card>
      </div>
    </div>
  );
}
