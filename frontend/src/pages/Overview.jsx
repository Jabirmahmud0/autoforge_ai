import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api from '@/lib/api';
import { CountUp, scoreColor } from '@/components/Score';
import { ArrowRight, Lightning, Target, TrendUp } from '@phosphor-icons/react';

export default function Overview() {
    const [metrics, setMetrics] = useState(null);
    const [trends, setTrends] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const [m, t] = await Promise.all([api.metrics(), api.trends(30)]);
                setMetrics(m);
                setTrends(
                    t.map((x, i) => ({
                        i: i + 1,
                        overall: Number(x.overall) || 0,
                        prompt: x.prompt_version_name,
                    }))
                );
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const avg = metrics?.averages || {};
    const fb = metrics?.feedback || { up: 0, down: 0, none: 0 };

    return (
        <div data-testid="overview-page" className="space-y-10">
            {/* Hero */}
            <section className="relative overflow-hidden af-card af-scanlines p-10">
                <div className="relative z-10 max-w-3xl">
                    <div className="af-overline mb-3" style={{ color: 'var(--af-green)' }}>
                        &gt; AUTOFORGE.INIT()
                    </div>
                    <h1 className="font-heading text-4xl md:text-6xl font-black tracking-tighter leading-[0.95]">
                        Self-improving AI <br />
                        <span style={{ color: 'var(--af-green)' }}>that measures itself,</span>
                        <br />
                        <span className="af-caret">fixes itself</span>
                    </h1>
                    <p className="mt-5 text-zinc-400 max-w-xl">
                        A closed-loop LLMOps platform. Every query is generated, auto-evaluated by an
                        LLM-as-judge, stored, curated, and used to evolve your prompts. No more
                        prompt drift.
                    </p>
                    <div className="mt-6 flex gap-3 flex-wrap">
                        <Link to="/playground" className="af-btn" data-testid="overview-cta-playground">
                            Open Playground <ArrowRight size={14} weight="bold" />
                        </Link>
                        <Link to="/metrics" className="af-btn ghost" data-testid="overview-cta-metrics">
                            View Metrics
                        </Link>
                    </div>
                </div>
                <div
                    className="absolute -right-20 -top-20 w-[500px] h-[500px] rounded-full opacity-30"
                    style={{
                        background:
                            'radial-gradient(circle, rgba(0,255,65,0.35), transparent 60%)',
                    }}
                />
            </section>

            {/* Stat grid */}
            <section className="grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="overview-stats">
                <StatCard
                    label="INTERACTIONS"
                    value={loading || !metrics ? '—' : metrics.total_interactions}
                    sub="logged queries"
                    icon={<Lightning size={18} weight="bold" />}
                    testId="stat-interactions"
                />
                <StatCard
                    label="AVG · OVERALL"
                    value={loading ? '—' : (avg.avg_overall ?? 0).toFixed(2)}
                    sub="llm-judge score"
                    icon={<Target size={18} weight="bold" />}
                    accent={scoreColor(avg.avg_overall ?? 0)}
                    testId="stat-avg-overall"
                />
                <StatCard
                    label="PROMPT VERSIONS"
                    value={loading || !metrics ? '—' : metrics.prompt_versions}
                    sub={`${metrics?.ab_test_runs ?? 0} A/B runs`}
                    icon={<TrendUp size={18} weight="bold" />}
                    testId="stat-prompts"
                />
                <StatCard
                    label="DATASET SIZE"
                    value={loading || !metrics ? '—' : metrics.dataset_size}
                    sub="curated samples"
                    icon={<Database weight="bold" size={18} />}
                    testId="stat-dataset"
                />
            </section>

            {/* Trends */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="af-card p-6 lg:col-span-2">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <div className="af-overline">SCORE · TREND</div>
                            <div className="font-heading text-xl font-bold">
                                Recent overall scores
                            </div>
                        </div>
                        <div className="af-chip cyan">last {trends.length}</div>
                    </div>
                    <div style={{ width: '100%', height: 260 }}>
                        <ResponsiveContainer>
                            <LineChart data={trends} margin={{ top: 8, left: -16, right: 8, bottom: 0 }}>
                                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis
                                    dataKey="i"
                                    tick={{ fill: '#71717a', fontFamily: 'JetBrains Mono', fontSize: 11 }}
                                    stroke="rgba(255,255,255,0.08)"
                                />
                                <YAxis
                                    domain={[0, 1]}
                                    tick={{ fill: '#71717a', fontFamily: 'JetBrains Mono', fontSize: 11 }}
                                    stroke="rgba(255,255,255,0.08)"
                                />
                                <Tooltip
                                    contentStyle={{
                                        background: '#0a0a0a',
                                        border: '1px solid rgba(0,255,65,0.4)',
                                        fontFamily: 'JetBrains Mono',
                                        fontSize: 12,
                                        borderRadius: 2,
                                    }}
                                    labelStyle={{ color: '#00ff41' }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="overall"
                                    stroke="#00FF41"
                                    strokeWidth={2}
                                    dot={{ r: 2, fill: '#00FF41' }}
                                    activeDot={{ r: 4, fill: '#00FF41' }}
                                    isAnimationActive
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="af-card p-6">
                    <div className="af-overline mb-4">FEEDBACK · LIVE</div>
                    <FeedbackMini up={fb.up} down={fb.down} none={fb.none} />

                    <div className="mt-6 pt-6 border-t border-white/5 space-y-3 font-mono text-xs">
                        <KV k="avg relevance" v={(avg.avg_relevance ?? 0).toFixed(3)} />
                        <KV k="avg accuracy" v={(avg.avg_accuracy ?? 0).toFixed(3)} />
                        <KV k="avg coherence" v={(avg.avg_coherence ?? 0).toFixed(3)} />
                        <KV k="avg latency" v={`${Math.round(avg.avg_latency ?? 0)}ms`} />
                    </div>
                </div>
            </section>
        </div>
    );
}

function StatCard({ label, value, sub, icon, accent = 'var(--af-green)', testId }) {
    const num = typeof value === 'number' ? value : null;
    return (
        <div className="af-card p-5 af-fade-in" data-testid={testId}>
            <div className="flex items-center justify-between mb-3">
                <span className="af-overline">{label}</span>
                <span style={{ color: accent }}>{icon}</span>
            </div>
            <div className="font-mono text-3xl font-bold" style={{ color: accent }}>
                {num !== null ? <CountUp value={num} decimals={num < 10 && !Number.isInteger(num) ? 2 : 0} /> : value}
            </div>
            <div className="text-xs text-zinc-500 mt-1 font-mono">{sub}</div>
        </div>
    );
}

function KV({ k, v }) {
    return (
        <div className="flex items-center justify-between">
            <span className="text-zinc-500">{k}</span>
            <span style={{ color: 'var(--af-text)' }}>{v}</span>
        </div>
    );
}

function FeedbackMini({ up, down, none }) {
    const total = Math.max(1, up + down + none);
    const Row = ({ label, val, color }) => (
        <div className="flex items-center gap-3">
            <div className="w-16 af-overline">{label}</div>
            <div className="flex-1 af-score-bar">
                <span style={{ width: `${(val / total) * 100}%`, background: color }} />
            </div>
            <div className="w-10 text-right font-mono text-sm" style={{ color }}>
                {val}
            </div>
        </div>
    );
    return (
        <div className="space-y-3" data-testid="feedback-mini">
            <Row label="UP" val={up} color="var(--af-green)" />
            <Row label="DOWN" val={down} color="var(--af-danger)" />
            <Row label="NONE" val={none} color="rgba(255,255,255,0.4)" />
        </div>
    );
}

function Database({ size, weight }) {
    // small inline icon fallback
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight === 'bold' ? 2.5 : 1.8}>
            <ellipse cx="12" cy="5" rx="8" ry="3" />
            <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
            <path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
        </svg>
    );
}
