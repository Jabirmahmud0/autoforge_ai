import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { scoreColor } from '@/components/Score';
import { CaretDown, CaretRight, ThumbsDown, ThumbsUp } from '@phosphor-icons/react';

export default function Interactions() {
    const [items, setItems] = useState([]);
    const [prompts, setPrompts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expanded, setExpanded] = useState({});
    const [filters, setFilters] = useState({
        min_score: '',
        prompt_version_id: '',
        feedback: '',
        limit: 50,
    });

    const load = async () => {
        setLoading(true);
        const params = {};
        if (filters.min_score) params.min_score = Number(filters.min_score);
        if (filters.prompt_version_id) params.prompt_version_id = filters.prompt_version_id;
        if (filters.feedback) params.feedback = filters.feedback;
        params.limit = filters.limit;
        const data = await api.interactions(params);
        setItems(data);
        setLoading(false);
    };

    useEffect(() => {
        (async () => {
            const p = await api.prompts();
            setPrompts(p);
        })();
    }, []);

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { load(); }, [filters]);

    return (
        <div data-testid="interactions-page" className="space-y-6">
            <header>
                <div className="af-overline mb-1">INTERACTIONS · LOG</div>
                <h1 className="font-heading text-3xl md:text-4xl font-black tracking-tight">
                    Every query, every score
                </h1>
                <p className="text-zinc-400 mt-2">
                    Filter by score, prompt version, or feedback to find patterns.
                </p>
            </header>

            {/* Filters */}
            <div className="af-card p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                    <label className="af-overline block mb-1.5">MIN SCORE</label>
                    <input
                        data-testid="filter-min-score"
                        type="number"
                        min="0"
                        max="1"
                        step="0.05"
                        value={filters.min_score}
                        onChange={(e) => setFilters({ ...filters, min_score: e.target.value })}
                        placeholder="0.00 – 1.00"
                        className="af-input"
                    />
                </div>
                <div>
                    <label className="af-overline block mb-1.5">PROMPT</label>
                    <select
                        data-testid="filter-prompt"
                        value={filters.prompt_version_id}
                        onChange={(e) => setFilters({ ...filters, prompt_version_id: e.target.value })}
                        className="af-input"
                    >
                        <option value="">all versions</option>
                        {prompts.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="af-overline block mb-1.5">FEEDBACK</label>
                    <select
                        data-testid="filter-feedback"
                        value={filters.feedback}
                        onChange={(e) => setFilters({ ...filters, feedback: e.target.value })}
                        className="af-input"
                    >
                        <option value="">all</option>
                        <option value="up">thumbs up</option>
                        <option value="down">thumbs down</option>
                    </select>
                </div>
                <div>
                    <label className="af-overline block mb-1.5">LIMIT</label>
                    <select
                        data-testid="filter-limit"
                        value={filters.limit}
                        onChange={(e) => setFilters({ ...filters, limit: Number(e.target.value) })}
                        className="af-input"
                    >
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                        <option value={200}>200</option>
                    </select>
                </div>
            </div>

            {/* List */}
            <div className="af-card divide-y divide-white/5" data-testid="interactions-list">
                {loading && (
                    <div className="p-6 flex items-center gap-3 text-zinc-400 font-mono text-sm">
                        <span className="af-loader" /> Loading…
                    </div>
                )}
                {!loading && items.length === 0 && (
                    <div className="p-10 text-center text-zinc-500 font-mono text-sm">
                        No interactions yet. Head to the Playground.
                    </div>
                )}

                {items.map((it) => (
                    <div key={it.id} className="af-fade-in" data-testid={`interaction-${it.id}`}>
                        <button
                            onClick={() => setExpanded({ ...expanded, [it.id]: !expanded[it.id] })}
                            className="w-full p-5 flex items-center gap-4 text-left hover:bg-white/[0.02] transition-colors"
                        >
                            <div style={{ color: 'var(--af-text-muted)' }}>
                                {expanded[it.id] ? <CaretDown size={16} weight="bold" /> : <CaretRight size={16} weight="bold" />}
                            </div>
                            <div
                                className="font-mono text-xl w-20 tabular-nums"
                                style={{ color: scoreColor(it.scores.overall) }}
                            >
                                {it.scores.overall.toFixed(2)}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="font-mono text-sm text-zinc-200 truncate">
                                    {it.query}
                                </div>
                                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                    <span className="af-chip muted">{it.prompt_version_name}</span>
                                    <span className="af-chip muted">{it.latency_ms}ms</span>
                                    <span className="af-chip muted">
                                        r:{it.scores.relevance.toFixed(2)} · a:{it.scores.accuracy.toFixed(2)} · c:{it.scores.coherence.toFixed(2)}
                                    </span>
                                    {it.feedback === 'up' && (
                                        <span className="af-chip">
                                            <ThumbsUp size={10} weight="fill" /> UP
                                        </span>
                                    )}
                                    {it.feedback === 'down' && (
                                        <span className="af-chip danger">
                                            <ThumbsDown size={10} weight="fill" /> DOWN
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div className="font-mono text-[10px] text-zinc-600 hidden md:block">
                                {new Date(it.created_at).toLocaleTimeString()}
                            </div>
                        </button>

                        {expanded[it.id] && (
                            <div className="px-5 pb-5 pl-14 space-y-3">
                                <div>
                                    <div className="af-overline mb-1">RESPONSE</div>
                                    <pre className="font-mono text-xs text-zinc-300 whitespace-pre-wrap p-3 bg-black/40 border border-white/5">
                                        {it.response}
                                    </pre>
                                </div>
                                {it.scores.rationale && (
                                    <div>
                                        <div className="af-overline mb-1">JUDGE · RATIONALE</div>
                                        <div className="font-mono text-xs text-zinc-400">
                                            {it.scores.rationale}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
