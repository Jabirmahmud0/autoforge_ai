import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '@/lib/api';
import { ScoreBar, CountUp, scoreColor } from '@/components/Score';
import {
    ArrowClockwise,
    PaperPlaneRight,
    ThumbsDown,
    ThumbsUp,
} from '@phosphor-icons/react';

export default function Playground() {
    const [query, setQuery] = useState('');
    const [prompts, setPrompts] = useState([]);
    const [activePromptId, setActivePromptId] = useState(null);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState('');

    useEffect(() => {
        (async () => {
            const p = await api.prompts();
            setPrompts(p);
            const active = p.find((x) => x.is_active) || p[0];
            if (active) setActivePromptId(active.id);
        })();
    }, []);

    const submit = async (regen = false) => {
        if (!regen && !query.trim()) return;
        setLoading(true);
        setErr('');
        try {
            const data = regen
                ? await api.regenerate(result.id)
                : await api.generate(query.trim(), activePromptId);
            setResult(data);
        } catch (e) {
            setErr(e?.response?.data?.detail || e.message);
        } finally {
            setLoading(false);
        }
    };

    const sendFeedback = async (rating) => {
        if (!result) return;
        await api.feedback(result.id, rating);
        setResult({ ...result, feedback: rating });
    };

    const samples = [
        'Explain how self-attention works in transformers in under 5 sentences.',
        'Write a haiku about gradient descent.',
        'What is RAG and when should I use it instead of fine-tuning?',
    ];

    return (
        <div data-testid="playground-page" className="space-y-6">
            <header>
                <div className="af-overline mb-1">PLAYGROUND</div>
                <h1 className="font-heading text-3xl md:text-4xl font-black tracking-tight">
                    Query the forge<span className="af-caret" />
                </h1>
                <p className="text-zinc-400 mt-2 max-w-2xl">
                    Every response is auto-evaluated by an LLM-as-judge. Scores, metadata, and
                    feedback feed the optimization loop.
                </p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                {/* Input panel */}
                <div className="af-card p-5 lg:col-span-2 h-fit">
                    <label className="af-overline block mb-2">PROMPT VERSION</label>
                    <select
                        data-testid="prompt-version-select"
                        value={activePromptId || ''}
                        onChange={(e) => setActivePromptId(e.target.value)}
                        className="af-input mb-4"
                    >
                        {prompts.map((p) => (
                            <option key={p.id} value={p.id} style={{ background: '#0d0d0d' }}>
                                {p.name} {p.is_active ? '· ACTIVE' : ''}
                            </option>
                        ))}
                    </select>

                    <label className="af-overline block mb-2">QUERY</label>
                    <textarea
                        data-testid="query-input"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Ask the forge..."
                        className="af-textarea mb-3"
                        rows={6}
                        disabled={loading}
                    />

                    <div className="flex items-center gap-2 mb-4">
                        <button
                            data-testid="generate-btn"
                            onClick={() => submit(false)}
                            disabled={loading || !query.trim()}
                            className="af-btn"
                        >
                            {loading ? <span className="af-loader" /> : <PaperPlaneRight size={14} weight="bold" />}
                            {loading ? 'FORGING...' : 'GENERATE'}
                        </button>
                        {result && (
                            <button
                                data-testid="regenerate-btn"
                                onClick={() => submit(true)}
                                disabled={loading}
                                className="af-btn ghost"
                            >
                                <ArrowClockwise size={14} weight="bold" /> REGEN
                            </button>
                        )}
                    </div>

                    {err && (
                        <div
                            data-testid="generate-error"
                            className="text-sm font-mono"
                            style={{ color: 'var(--af-danger)' }}
                        >
                            {err}
                        </div>
                    )}

                    <div className="mt-2">
                        <div className="af-overline mb-2">TRY</div>
                        <div className="flex flex-col gap-1.5">
                            {samples.map((s, idx) => (
                                <button
                                    key={idx}
                                    data-testid={`sample-${idx}`}
                                    onClick={() => setQuery(s)}
                                    className="text-left text-xs font-mono text-zinc-500 hover:text-[var(--af-green)] transition-colors"
                                >
                                    &gt; {s}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Result panel */}
                <div className="lg:col-span-3 space-y-4">
                    <AnimatePresence mode="wait">
                        {!result && !loading && (
                            <motion.div
                                key="empty"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="af-card af-scanlines p-10 text-center"
                                data-testid="playground-empty"
                            >
                                <div className="af-overline mb-3">AWAITING QUERY</div>
                                <div className="font-mono text-sm text-zinc-500">
                                    The forge is idle. Submit a query to see it generate, self-evaluate,
                                    and log to the dataset pipeline.
                                </div>
                            </motion.div>
                        )}

                        {loading && !result && (
                            <motion.div
                                key="loading"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="af-card p-8 flex items-center gap-3"
                                data-testid="playground-loading"
                            >
                                <span className="af-loader" />
                                <span className="font-mono text-sm text-zinc-400">
                                    Generating and evaluating via Gemini...
                                </span>
                            </motion.div>
                        )}

                        {result && (
                            <motion.div
                                key={result.id}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-4"
                            >
                                {/* Scores Glass Panel */}
                                <div className="af-glass af-scanlines p-6">
                                    <div className="flex items-start justify-between mb-5">
                                        <div>
                                            <div className="af-overline">OVERALL · SCORE</div>
                                            <div
                                                className="font-mono text-5xl font-black mt-1"
                                                style={{ color: scoreColor(result.scores.overall) }}
                                                data-testid="overall-score"
                                            >
                                                <CountUp value={result.scores.overall} decimals={3} />
                                            </div>
                                        </div>
                                        <div className="flex gap-2 flex-wrap justify-end">
                                            <span className="af-chip">{result.prompt_version_name}</span>
                                            <span className="af-chip cyan">{result.latency_ms}ms</span>
                                            <span className="af-chip muted">{result.response_chars} chars</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                        <ScoreBar
                                            testId="score-relevance"
                                            label="RELEVANCE"
                                            value={result.scores.relevance}
                                            color={scoreColor(result.scores.relevance)}
                                        />
                                        <ScoreBar
                                            testId="score-accuracy"
                                            label="ACCURACY"
                                            value={result.scores.accuracy}
                                            color={scoreColor(result.scores.accuracy)}
                                        />
                                        <ScoreBar
                                            testId="score-coherence"
                                            label="COHERENCE"
                                            value={result.scores.coherence}
                                            color={scoreColor(result.scores.coherence)}
                                        />
                                    </div>

                                    {result.scores.rationale && (
                                        <div className="mt-5 pt-5 border-t border-white/5">
                                            <div className="af-overline mb-2">JUDGE · RATIONALE</div>
                                            <div className="font-mono text-xs text-zinc-400 leading-relaxed">
                                                {result.scores.rationale}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Response */}
                                <div className="af-card p-6">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="af-overline">RESPONSE</div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                data-testid="feedback-up"
                                                onClick={() => sendFeedback('up')}
                                                className={`af-btn sm ghost ${result.feedback === 'up' ? '' : ''}`}
                                                style={
                                                    result.feedback === 'up'
                                                        ? { background: 'var(--af-green-muted)', color: 'var(--af-green)' }
                                                        : undefined
                                                }
                                            >
                                                <ThumbsUp size={14} weight={result.feedback === 'up' ? 'fill' : 'bold'} />
                                            </button>
                                            <button
                                                data-testid="feedback-down"
                                                onClick={() => sendFeedback('down')}
                                                className="af-btn sm danger"
                                                style={
                                                    result.feedback === 'down'
                                                        ? { background: 'rgba(255,59,48,0.15)' }
                                                        : undefined
                                                }
                                            >
                                                <ThumbsDown size={14} weight={result.feedback === 'down' ? 'fill' : 'bold'} />
                                            </button>
                                        </div>
                                    </div>
                                    <pre
                                        data-testid="response-text"
                                        className="font-mono text-sm text-zinc-200 whitespace-pre-wrap leading-relaxed"
                                    >
                                        {result.response}
                                    </pre>
                                </div>

                                {/* Query echo */}
                                <div className="af-card p-4">
                                    <div className="af-overline mb-2">QUERY</div>
                                    <div className="font-mono text-xs text-zinc-400">{result.query}</div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}
