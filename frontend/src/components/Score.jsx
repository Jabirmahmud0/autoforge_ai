import { useEffect, useState } from 'react';

export function CountUp({ value = 0, decimals = 2, duration = 700, className = '' }) {
    const [n, setN] = useState(0);
    useEffect(() => {
        const start = performance.now();
        const from = 0;
        const to = Number(value) || 0;
        let raf;
        const tick = (t) => {
            const p = Math.min(1, (t - start) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            setN(from + (to - from) * eased);
            if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [value, duration]);
    return <span className={className}>{n.toFixed(decimals)}</span>;
}

export function ScoreBar({ value = 0, label, color = 'var(--af-green)', testId }) {
    const pct = Math.max(0, Math.min(100, (Number(value) || 0) * 100));
    return (
        <div data-testid={testId}>
            <div className="flex items-baseline justify-between mb-1.5">
                <span className="af-overline" style={{ color: 'var(--af-text-secondary)' }}>
                    {label}
                </span>
                <span
                    className="font-mono text-sm"
                    style={{ color }}
                >
                    <CountUp value={value} />
                </span>
            </div>
            <div className="af-score-bar">
                <span style={{ width: `${pct}%`, background: color }} />
            </div>
        </div>
    );
}

export function scoreColor(v) {
    const x = Number(v) || 0;
    if (x >= 0.75) return 'var(--af-green)';
    if (x >= 0.5) return 'var(--af-cyan)';
    if (x >= 0.3) return 'var(--af-amber)';
    return 'var(--af-danger)';
}
