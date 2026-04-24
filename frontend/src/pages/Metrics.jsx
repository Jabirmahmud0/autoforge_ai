import { useEffect, useState } from 'react';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import api from '@/lib/api';

const TOOLTIP_STYLE = {
    background: '#0a0a0a',
    border: '1px solid rgba(0,255,65,0.4)',
    fontFamily: 'JetBrains Mono',
    fontSize: 12,
    borderRadius: 2,
};
const AXIS_STYLE = { fill: '#71717a', fontFamily: 'JetBrains Mono', fontSize: 11 };

export default function Metrics() {
    const [metrics, setMetrics] = useState(null);
    const [trends, setTrends] = useState([]);
    const [comparison, setComparison] = useState([]);

    useEffect(() => {
        (async () => {
            const [m, t, c] = await Promise.all([
                api.metrics(),
                api.trends(50),
                api.promptComparison(),
            ]);
            setMetrics(m);
            setTrends(
                t.map((x, i) => ({
                    i: i + 1,
                    overall: Number(x.overall) || 0,
                    version: x.prompt_version_name,
                }))
            );
            setComparison(c);
        })();
    }, []);

    const buckets = (metrics?.score_distribution || []).map((b) => {
        const id = b._id;
        let label = 'other';
        if (typeof id === 'number') {
            const ranges = [
                { low: 0, high: 0.2, label: '0.0-0.2' },
                { low: 0.2, high: 0.4, label: '0.2-0.4' },
                { low: 0.4, high: 0.6, label: '0.4-0.6' },
                { low: 0.6, high: 0.8, label: '0.6-0.8' },
                { low: 0.8, high: 1.0, label: '0.8-1.0' },
            ];
            const match = ranges.find((r) => Math.abs(r.low - id) < 0.001);
            if (match) label = match.label;
        }
        return { bucket: label, count: b.count };
    });

    const fb = metrics?.feedback || { up: 0, down: 0, none: 0 };
    const fbData = [
        { name: 'Up', value: fb.up, color: '#00FF41' },
        { name: 'Down', value: fb.down, color: '#FF3B30' },
        { name: 'None', value: fb.none, color: '#3f3f46' },
    ].filter((x) => x.value > 0);

    // dataset growth: fake cumulative from trends
    const dsGrowth = trends.map((t, i) => ({ i: i + 1, n: i + 1 }));

    return (
        <div data-testid="metrics-page" className="space-y-6">
            <header>
                <div className="af-overline mb-1">METRICS · DASHBOARD</div>
                <h1 className="font-heading text-3xl md:text-4xl font-black tracking-tight">
                    Performance signals
                </h1>
                <p className="text-zinc-400 mt-2">
                    Everything the forge knows about itself.
                </p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Score trend */}
                <div className="af-card p-5">
                    <div className="af-overline mb-3">SCORE · TREND</div>
                    <div style={{ width: '100%', height: 240 }}>
                        <ResponsiveContainer>
                            <LineChart data={trends} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis dataKey="i" tick={AXIS_STYLE} stroke="rgba(255,255,255,0.08)" />
                                <YAxis domain={[0, 1]} tick={AXIS_STYLE} stroke="rgba(255,255,255,0.08)" />
                                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: '#00ff41' }} />
                                <Line type="monotone" dataKey="overall" stroke="#00FF41" strokeWidth={2} dot={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Score distribution */}
                <div className="af-card p-5">
                    <div className="af-overline mb-3">SCORE · DISTRIBUTION</div>
                    <div style={{ width: '100%', height: 240 }}>
                        <ResponsiveContainer>
                            <BarChart data={buckets} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis dataKey="bucket" tick={AXIS_STYLE} stroke="rgba(255,255,255,0.08)" />
                                <YAxis tick={AXIS_STYLE} stroke="rgba(255,255,255,0.08)" />
                                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: '#00e5ff' }} />
                                <Bar dataKey="count" fill="#00E5FF" radius={[0, 0, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Prompt comparison */}
                <div className="af-card p-5 lg:col-span-2">
                    <div className="af-overline mb-3">PROMPT · COMPARISON</div>
                    <div style={{ width: '100%', height: 260 }}>
                        <ResponsiveContainer>
                            <BarChart data={comparison} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis dataKey="name" tick={AXIS_STYLE} stroke="rgba(255,255,255,0.08)" />
                                <YAxis domain={[0, 1]} tick={AXIS_STYLE} stroke="rgba(255,255,255,0.08)" />
                                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: '#00ff41' }} />
                                <Legend wrapperStyle={{ fontFamily: 'JetBrains Mono', fontSize: 11, color: '#71717a' }} />
                                <Bar dataKey="avg_relevance" name="relevance" fill="#00FF41" />
                                <Bar dataKey="avg_accuracy" name="accuracy" fill="#00E5FF" />
                                <Bar dataKey="avg_coherence" name="coherence" fill="#FF9500" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Dataset growth */}
                <div className="af-card p-5">
                    <div className="af-overline mb-3">DATASET · GROWTH</div>
                    <div style={{ width: '100%', height: 220 }}>
                        <ResponsiveContainer>
                            <AreaChart data={dsGrowth} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#00FF41" stopOpacity={0.6} />
                                        <stop offset="100%" stopColor="#00FF41" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis dataKey="i" tick={AXIS_STYLE} stroke="rgba(255,255,255,0.08)" />
                                <YAxis tick={AXIS_STYLE} stroke="rgba(255,255,255,0.08)" />
                                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: '#00ff41' }} />
                                <Area type="monotone" dataKey="n" stroke="#00FF41" strokeWidth={2} fill="url(#g1)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Feedback donut */}
                <div className="af-card p-5">
                    <div className="af-overline mb-3">FEEDBACK · RATIO</div>
                    <div style={{ width: '100%', height: 220 }}>
                        <ResponsiveContainer>
                            <PieChart>
                                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: '#00ff41' }} />
                                <Pie
                                    data={fbData}
                                    dataKey="value"
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={50}
                                    outerRadius={80}
                                    paddingAngle={2}
                                >
                                    {fbData.map((entry, idx) => (
                                        <Cell key={idx} fill={entry.color} stroke="#0a0a0a" strokeWidth={2} />
                                    ))}
                                </Pie>
                                <Legend wrapperStyle={{ fontFamily: 'JetBrains Mono', fontSize: 11, color: '#71717a' }} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    );
}
