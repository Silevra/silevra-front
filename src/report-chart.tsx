import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronDown, Table2 } from "lucide-react";
import type { PlotPoint } from "./report-data";

type Props = {
  points: PlotPoint[];
  kind: "line" | "bars";
  title: string;
  primary: string;
  comparison?: string;
};

const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

function axisStep(maximum: number, minimum: number) {
  const rough = Math.max(maximum / 4, minimum);
  const scale = 10 ** Math.floor(Math.log10(rough));
  return ([1, 2, 2.5, 5, 10].find((value) => value * scale >= rough && value * scale >= minimum) ?? 10) * scale;
}

function layout(width: number, size: number, kind: Props["kind"]) {
  const left = kind === "line" ? (width < 420 ? 64 : 76) : 40;
  const right = 13;
  const span = Math.max(width - left - right, 1);
  const band = span / Math.max(size, 1);
  const x = (index: number) => kind === "bars" ? left + band * (index + 0.5)
    : size === 1 ? left + span / 2 : left + span * index / (size - 1);
  return { left, span, x, band };
}

function draw(canvas: HTMLCanvasElement, points: PlotPoint[], kind: Props["kind"], selected: number | null) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.scale(scale, scale);
  const style = getComputedStyle(canvas);
  const color = (name: string) => style.getPropertyValue(`--rp-${name}`).trim();
  const { left, span, x, band } = layout(width, points.length, kind);
  const top = 13;
  const bottom = height - 30;
  const maximum = points.reduce((max, point) => Math.max(max, point.value, point.second ?? 0), 0);
  const money = kind === "line";
  const roughStep = axisStep(maximum, money ? 25 : 1);
  const step = money ? roughStep : Math.ceil(roughStep);
  const ticks = Math.max(Math.ceil(maximum / step), maximum ? 2 : 4);
  const y = (value: number) => bottom - value * (bottom - top) / (step * ticks);
  const horizontal = (level: number) => {
    context.beginPath();
    context.moveTo(left, level);
    context.lineTo(left + span, level);
    context.stroke();
  };
  context.font = `11px ${style.fontFamily}`;
  context.textBaseline = "middle";
  context.textAlign = "right";
  context.lineWidth = 1;
  context.fillStyle = color("muted");
  context.strokeStyle = color("grid");
  for (let index = 0; index <= ticks; index++) {
    const value = index * step;
    horizontal(y(value));
    const label = money ? `R$ ${compact.format(value / 100)}` : compact.format(value);
    context.fillText(label, left - 9, y(value), left - 11);
  }
  context.textAlign = "center";
  const stride = Math.max(Math.ceil((points.length - 1) / Math.max(Math.floor(span / 70), 1)), 1);
  for (const [index, point] of points.entries()) {
    const last = index === points.length - 1;
    if (!last && (index % stride !== 0 || (index && x(points.length - 1) - x(index) < 58))) continue;
    const position = Math.max(left, Math.min(x(index), width - 28));
    context.fillText(point.axis, position, bottom + 17, Math.max(42, band));
  }
  if (selected !== null) {
    context.strokeStyle = color("guide");
    context.setLineDash([3, 4]);
    context.beginPath();
    context.moveTo(x(selected), top);
    context.lineTo(x(selected), bottom);
    context.stroke();
    context.setLineDash([]);
  }
  if (kind === "bars") {
    const barWidth = Math.min(band * 0.3, 23);
    const gap = Math.min(band * 0.07, 4);
    for (const [index, point] of points.entries()) {
      for (const [value, paint, position] of [
        [point.value, "bar-gold", x(index) - barWidth - gap / 2],
        [point.second ?? 0, "billed", x(index) + gap / 2],
      ] as const) {
        if (!value) continue;
        context.fillStyle = color(paint);
        context.beginPath();
        context.roundRect(position, y(value), barWidth, bottom - y(value), [2, 2, 0, 0]);
        context.fill();
      }
    }
    return;
  }
  const series = [
    { amounts: points.map(({ value }) => value), color: "gold", dashed: false },
    { amounts: points.map(({ second }) => second), color: "blue", dashed: true },
  ];
  for (const { amounts, color: paint, dashed } of series) {
    if (amounts[0] == null) continue;
    const trace = () => amounts.forEach((amount, index) => {
      if (amount === null) return;
      if (!index) context.moveTo(x(index), y(amount));
      else context.lineTo(x(index), y(amount));
    });
    if (!dashed && points.length > 1) {
      context.beginPath();
      trace();
      context.lineTo(x(points.length - 1), bottom);
      context.lineTo(x(0), bottom);
      context.closePath();
      context.fillStyle = color("area");
      context.fill();
    }
    context.lineWidth = dashed ? 2 : 2.5;
    context.lineJoin = "round";
    context.strokeStyle = color(paint);
    context.setLineDash(dashed ? [5, 5] : []);
    context.beginPath();
    trace();
    context.stroke();
    context.setLineDash([]);
    const dot = selected ?? (points.length === 1 ? 0 : null);
    if (dot !== null) {
      context.beginPath();
      context.arc(x(dot), y(amounts[dot] ?? 0), dashed ? 3.5 : 4.5, 0, Math.PI * 2);
      context.fillStyle = color(paint);
      context.fill();
      context.lineWidth = 2;
      context.strokeStyle = color("surface");
      context.stroke();
    }
  }
}

export function ReportChart({ points, kind, title, primary, comparison }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [selection, setSelection] = useState<number | null>(null);
  const [tooltip, setTooltip] = useState(50);
  const [keyboard, setKeyboard] = useState(false);
  const current = selection === null ? null : points[selection];
  const index = current ? selection : null;
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const paint = () => draw(element, points, kind, index);
    paint();
    const resize = new ResizeObserver(paint);
    resize.observe(element);
    const theme = new MutationObserver(paint);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { resize.disconnect(); theme.disconnect(); };
  }, [points, kind, index]);

  const select = (next: number, width: number) => {
    setSelection(next);
    setTooltip(100 * layout(width, points.length, kind).x(next) / width);
  };
  const selectPointer = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const { left, span } = layout(bounds.width, points.length, kind);
    const ratio = (event.clientX - bounds.left - left) / span;
    const next = kind === "bars" ? Math.floor(ratio * points.length) : Math.round(ratio * (points.length - 1));
    setKeyboard(false);
    select(Math.max(0, Math.min(points.length - 1, next)), bounds.width);
  };
  const readout = current
    ? [`${current.label}. ${primary}: ${current.exact}.`,
      current.secondExact !== null ? `${current.comparisonLabel ?? comparison}: ${current.secondExact}.` : "",
    ].join(" ")
    : "";

  return (
    <>
      <div
        className="rp-plot"
        tabIndex={0}
        role="group"
        aria-label={`${title}. Use as setas para consultar os valores.`}
        onPointerMove={selectPointer}
        onPointerDown={selectPointer}
        onPointerLeave={(event) => { if (!keyboard && event.pointerType !== "touch") setSelection(null); }}
        onBlur={() => { setSelection(null); setKeyboard(false); }}
        onKeyDown={(event) => {
          const active = index ?? -1;
          const next = { ArrowRight: active + 1, ArrowLeft: active < 0 ? points.length - 1 : active - 1, Home: 0, End: points.length - 1 }[event.key];
          if (event.key === "Escape") setSelection(null);
          if (next === undefined) return;
          event.preventDefault();
          setKeyboard(true);
          select(Math.max(0, Math.min(points.length - 1, next)), event.currentTarget.clientWidth);
        }}
      >
        <canvas ref={canvas} aria-hidden="true" />
        <span className="rp-sr" aria-live="polite">{keyboard ? readout : ""}</span>
        {current && (
          <div className="rp-tooltip" style={{ left: `clamp(min(111px, 50%), ${tooltip}%, max(50%, calc(100% - 111px)))` }} aria-hidden="true">
            <strong>{current.label}</strong>
            <span>{primary}<b>{current.exact}</b></span>
            {current.secondExact !== null && (
              <>
                <span>{comparison}<b>{current.secondExact}</b></span>
                {current.comparisonLabel && <small>{current.comparisonLabel}</small>}
              </>
            )}
          </div>
        )}
      </div>
      <details className="rp-table-disclosure">
        <summary><Table2 size={14} aria-hidden="true" /> Ver dados do gráfico <ChevronDown size={14} aria-hidden="true" /></summary>
        <table aria-label={title}>
          <thead><tr><th scope="col">Intervalo</th><th scope="col">{primary}</th>{comparison && <th scope="col">{comparison}</th>}</tr></thead>
          <tbody>{points.map((point) => (
            <tr key={point.label}>
              <th scope="row">{point.label}</th>
              <td>{point.exact}</td>
              {comparison && <td>{point.comparisonLabel && <small>{point.comparisonLabel} </small>}{point.secondExact}</td>}
            </tr>
          ))}</tbody>
        </table>
      </details>
    </>
  );
}
