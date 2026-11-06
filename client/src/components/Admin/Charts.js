// src/components/Admin/Charts.js
// Two small charts drawn with plain SVG (no chart library needed).

const MUTED = "#6B7280";
const GRID = "#E5E7EB";

// Rounds a number up to a tidy axis maximum: 1, 2, 5, 10, 20, 50, 100...
function niceMax(value) {
    if (value <= 0) return 1;
    const power = Math.pow(10, Math.floor(Math.log10(value)));
    const n = value / power;
    const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return step * power;
}

function shortNumber(n) {
    if (n >= 100000) return `${+(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `${+(n / 1000).toFixed(1)}k`;
    return String(Math.round(n));
}

// data: [{ label: "Oct", parts: [{ name, value, color }] }]
export function StackedBarChart({ data, height = 170, ariaLabel }) {
    const W = 560;
    const padL = 44, padR = 8, padT = 14, padB = 24;
    const innerW = W - padL - padR;
    const innerH = height - padT - padB;
    const totals = data.map((d) => d.parts.reduce((s, p) => s + p.value, 0));
    const max = niceMax(Math.max(...totals, 0));
    const slot = innerW / Math.max(data.length, 1);
    const barW = Math.min(40, slot * 0.55);
    const ticks = [0, 0.25, 0.5, 0.75, 1];

    return (
        <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label={ariaLabel} style={{ display: "block", width: "100%", height: "auto", maxHeight: "200px" }}>
            {ticks.map((t) => {
                const y = padT + innerH - t * innerH;
                return (
                    <g key={t}>
                        <line x1={padL} x2={W - padR} y1={y} y2={y} stroke={GRID} strokeWidth="1" />
                        <text x={padL - 8} y={y + 4} fontSize="12" fill={MUTED} textAnchor="end">{shortNumber(max * t)}</text>
                    </g>
                );
            })}
            {data.map((d, i) => {
                const x = padL + slot * i + (slot - barW) / 2;
                let y = padT + innerH;
                return (
                    <g key={d.label}>
                        {d.parts.map((p) => {
                            const h = (p.value / max) * innerH;
                            y -= h;
                            return h > 0 ? (
                                <rect key={p.name} x={x} y={y} width={barW} height={h} fill={p.color} rx="2">
                                    <title>{`${d.label} · ${p.name}: ₹${Math.round(p.value).toLocaleString("en-IN")}`}</title>
                                </rect>
                            ) : null;
                        })}
                        {totals[i] > 0 && (
                            <text x={x + barW / 2} y={y - 5} fontSize="11" fontWeight="600" fill="#374151" textAnchor="middle">
                                {shortNumber(totals[i])}
                            </text>
                        )}
                        <text x={x + barW / 2} y={height - 8} fontSize="13" fill={MUTED} textAnchor="middle">{d.label}</text>
                    </g>
                );
            })}
        </svg>
    );
}

// data: [{ label, value, color }]
export function DonutChart({ data, size = 112, centerValue, centerLabel, ariaLabel, format = (n) => n }) {
    const total = data.reduce((s, d) => s + d.value, 0);
    const r = 60, cx = 80, cy = 80, stroke = 22;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    return (
        <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
            <svg viewBox="0 0 160 160" width={size} height={size} role="img" aria-label={ariaLabel} style={{ flexShrink: 0 }}>
                <circle cx={cx} cy={cy} r={r} fill="none" stroke={GRID} strokeWidth={stroke} />
                {total > 0 &&
                    data.map((d) => {
                        const len = (d.value / total) * circumference;
                        const el = d.value > 0 ? (
                            <circle
                                key={d.label}
                                cx={cx}
                                cy={cy}
                                r={r}
                                fill="none"
                                stroke={d.color}
                                strokeWidth={stroke}
                                strokeDasharray={`${len} ${circumference - len}`}
                                strokeDashoffset={-offset}
                                transform={`rotate(-90 ${cx} ${cy})`}
                            >
                                <title>{`${d.label}: ${format(d.value)}`}</title>
                            </circle>
                        ) : null;
                        offset += len;
                        return el;
                    })}
                <text x={cx} y={cy + 2} textAnchor="middle" fontSize="22" fontWeight="700" fill="#1F2937">
                    {centerValue !== undefined ? centerValue : format(total)}
                </text>
                <text x={cx} y={cy + 20} textAnchor="middle" fontSize="11" fill={MUTED}>{centerLabel || "total"}</text>
            </svg>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "6px", minWidth: "140px", flex: 1 }}>
                {data.map((d) => (
                    <li key={d.label} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12.5px", color: "#374151" }}>
                        <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: d.color, flexShrink: 0 }} />
                        <span style={{ flex: 1 }}>{d.label}</span>
                        <strong>{format(d.value)}</strong>
                        <span style={{ color: MUTED, width: "40px", textAlign: "right" }}>
                            {total > 0 ? `${Math.round((d.value / total) * 100)}%` : "0%"}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}