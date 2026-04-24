import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { scoreColor } from '@/components/Score';
import { Crown, GitBranch, Minus, Plus, Trophy } from '@phosphor-icons/react';

export default function ABTest() {
    const [prompts, setPrompts] = useState([]);
    const [a, setA] = useState('');
    const [b, setB] = useState('');
    const [queries, setQueries] = useState([
        'Explain RLHF in simple terms.',
        'What is the difference between LoRA and full fine-tuning?',
        'How does a vector database work?',
    ]);
    const [running, setRunning] = useState(false);
    const [result, setResult] = useState(null);
    const [err, setErr] = useState('');

    useEffect(() => {
        (async () => {
            const p = await api.prompts();
            setPrompts(p);
            if (p.length >= 2) {
                setA(p[0].id);
                setB(p[1].id);
            }
        })();
    }, []);

    const updateQ = (idx, val) => {
        const next = [...queries];
        next[idx] = val;
        setQueries(next);
    };
    const addQ = () => setQueries([...queries, '']);
    const rmQ = (idx) => setQueries(queries.filter((_, i) => i !== idx));

    const run = async () => {
        setErr('');
        const cleaned = queries.map((q) => q.trim()).filter(Boolean);
        if (!a || !b || a === b) {
            setErr('Pick two different prompt versions.');
            return;
        }
        if (cleaned.length === 0) {
            setErr('Add at least one query.');
            return;
        }
        if (cleaned.length > 10) {
            setErr('Max 10 queries per run.');
            return;
        }
        setRunning(true);
        setResult(null);
        try {
            const data = await api.runAbTest(a, b, cleaned);
            setResult(data);
        } catch (e) {
            setErr(e?.response?.data?.detail || e.message);
        } finally {
            setRunning(false);
        }
    };

    const s = result?.summary;
    const aWins = s?.a_wins ?? 0;
    const bWins = s?.b_wins ?? 0;
    const total = Math.max(1, s?.total ?? 1);
    const aPct = (aWins / total) * 100;
    const bPct = (bWins / total) * 100;
    const winner = !s ? null : aWins > bWins ? 'A' : bWins > aWins ? 'B' : 'TIE';

    return (
        <div data-testid="ab-test-page" className="space-y-6">
            <header>
                <div className="af-overline mb-1">A/B · EVALUATION</div>
                <h1 className="font-heading text-3xl md:text-4xl font-black tracking-tight">
                    <GitBranch size={30} weight="bold" className="inline -mt-2 mr-2" style={{ color: 'var(--af-green)' }} />
                    Head-to-head arena
                </h1>
                <p className="text-zinc-400 mt-2 max-w-2xl">
                    Run the same queries through two prompt versions. The LLM judge decides.
                </p>
            </header>

            {/* Configuration */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <VersionPicker
                    label="VERSION · A"
                    value={a}
                    onChange={setA}
                    prompts={prompts}
                    testId="ab-select-a"
                />
                <VersionPicker
                    label="VERSION · B"
                    value={b}
                    onChange={setB}
                    prompts={prompts}
                    testId="ab-select-b"
                />
            </div>

            <div className="af-card p-5">
                <div className="flex items-center justify-between mb-3">
                    <label className="af-overline">QUERIES · {queries.length}/10</label>
                    <button
                        data-testid="ab-add-query"
                        onClick={addQ}
                        disabled={queries.length >= 10}
                        className="af-btn ghost sm"
                    >
                        <Plus size={12} weight="bold" /> ADD
                    </button>
                </div>
                <div className="space-y-2">
                    {queries.map((q, i) => (
                        <div key={i} className="flex gap-2 items-center">
                            <span className="font-mono text-xs text-zinc-600 w-6 shrink-0">
                                {String(i + 1).padStart(2, '0')}
                            </span>
                            <input
                                data-testid={`ab-query-${i}`}
                                value={q}
                                onChange={(e) => updateQ(i, e.target.value)}
                                className="af-input"
                                placeholder="Query"
                            />
                            {queries.length > 1 && (
                                <button
                                    data-testid={`ab-rm-query-${i}`}
                                    onClick={() => rmQ(i)}
                                    className="af-btn ghost sm"
                                >
                                    <Minus size={12} weight="bold" />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
                {err && (
                    <div
                        data-testid="ab-error"
                        className="mt-3 font-mono text-xs"
                        style={{ color: 'var(--af-danger)' }}
                    >
                        {err}
                    </div>
                )}
                <div className="mt-4">
                    <button
                        data-testid="ab-run-btn"
                        onClick={run}
                        disabled={running}
                        className="af-btn"
                    >
                        {running ? <span className="af-loader" /> : <GitBranch size={14} weight="bold" />}
                        {running ? 'RUNNING…' : 'RUN A/B TEST'}
                    </button>
                </div>
            </div>

            {/* Results */}
            {result && (
                <div className="space-y-4 af-fade-in" data-testid="ab-result">
                    <div className="af-card p-6">
                        <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
                            <div>
                                <div className="af-overline">RESULT</div>
                                <div className="font-heading text-2xl font-bold mt-1">
                                    {winner === 'TIE' ? (
                                        <span>It's a tie</span>
                                    ) : (
                                        <span>
                                            <Trophy size={22} weight="fill" className="inline -mt-1 mr-1.5" style={{ color: 'var(--af-green)' }} />
                                            Version {winner} wins
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <span className="af-chip">A · {aWins} wins</span>
                                <span className="af-chip cyan">B · {bWins} wins</span>
                                <span className="af-chip muted">{s.ties} ties</span>
                            </div>
                        </div>

                        {/* win-rate bar */}
                        <div className="space-y-2">
                            <div className="flex items-center gap-3">
                                <div className="af-overline w-6">A</div>
                                <div className="flex-1 af-score-bar">
                                    <span style={{ width: `${aPct}%`, background: 'var(--af-green)' }} />
                                </div>
                                <div className="font-mono text-sm w-14 text-right" style={{ color: 'var(--af-green)' }}>
                                    {aPct.toFixed(0)}%
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="af-overline w-6">B</div>
                                <div className="flex-1 af-score-bar">
                                    <span style={{ width: `${bPct}%`, background: 'var(--af-cyan)' }} />
                                </div>
                                <div className="font-mono text-sm w-14 text-right" style={{ color: 'var(--af-cyan)' }}>
                                    {bPct.toFixed(0)}%
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Rounds */}
                    <div className="space-y-3">
                        {result.rounds.map((r, i) => (
                            <div key={i} className="af-card p-5" data-testid={`ab-round-${i}`}>
                                <div className="font-mono text-xs text-zinc-500 mb-3">
                                    &gt; {r.query}
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <RoundSide
                                        side="A"
                                        data={r.a}
                                        winner={r.winner === 'A'}
                                        testId={`ab-round-${i}-a`}
                                    />
                                    <RoundSide
                                        side="B"
                                        data={r.b}
                                        winner={r.winner === 'B'}
                                        testId={`ab-round-${i}-b`}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function VersionPicker({ label, value, onChange, prompts, testId }) {
    const selected = prompts.find((p) => p.id === value);
    return (
        <div className="af-card p-5">
            <label className="af-overline block mb-2">{label}</label>
            <select
                data-testid={testId}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="af-input mb-3"
            >
                <option value="">— pick —</option>
                {prompts.map((p) => (
                    <option key={p.id} value={p.id}>
                        {p.name} {p.is_active ? '· ACTIVE' : ''}
                    </option>
                ))}
            </select>
            {selected && (
                <pre className="font-mono text-[11px] text-zinc-400 whitespace-pre-wrap max-h-32 overflow-auto p-2 bg-black/40 border border-white/5">
                    {selected.content}
                </pre>
            )}
        </div>
    );
}

function RoundSide({ side, data, winner, testId }) {
    return (
        <div
            className="p-4"
            data-testid={testId}
            style={{
                border: winner ? '1px solid var(--af-green)' : '1px solid rgba(255,255,255,0.06)',
                background: winner ? 'rgba(0,255,65,0.04)' : 'transparent',
                boxShadow: winner ? '0 0 20px rgba(0,255,65,0.1)' : 'none',
                borderRadius: 2,
                opacity: winner ? 1 : 0.8,
            }}
        >
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    <span className="af-overline">{side}</span>
                    <span className="af-chip muted">{data.prompt_version_name}</span>
                </div>
                {winner && (
                    <Crown size={14} weight="fill" style={{ color: 'var(--af-green)' }} />
                )}
            </div>
            <div
                className="font-mono text-2xl font-bold mb-2"
                style={{ color: scoreColor(data.scores.overall) }}
            >
                {data.scores.overall.toFixed(3)}
            </div>
            <pre className="font-mono text-[11px] text-zinc-300 whitespace-pre-wrap max-h-40 overflow-auto">
                {data.response}
            </pre>
        </div>
    );
}
