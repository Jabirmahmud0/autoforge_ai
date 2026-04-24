import { useEffect, useState } from 'react';
import api, { API } from '@/lib/api';
import { DownloadSimple } from '@phosphor-icons/react';

export default function Dataset() {
    const [data, setData] = useState(null);
    const [minScore, setMinScore] = useState(0.75);
    const [loading, setLoading] = useState(true);

    const load = async (score) => {
        setLoading(true);
        const d = await api.datasetPreview(score, 100);
        setData(d);
        setLoading(false);
    };

    useEffect(() => { load(minScore); /* eslint-disable-next-line */ }, [minScore]);

    return (
        <div data-testid="dataset-page" className="space-y-6">
            <header className="flex items-start justify-between flex-wrap gap-3">
                <div>
                    <div className="af-overline mb-1">DATASET · BUILDER</div>
                    <h1 className="font-heading text-3xl md:text-4xl font-black tracking-tight">
                        Auto-curated training data
                    </h1>
                    <p className="text-zinc-400 mt-2 max-w-xl">
                        High-quality interactions (score ≥ threshold or user-upvoted, deduped)
                        converted to instruction/input/output format. Export as JSONL for fine-tuning.
                    </p>
                </div>
                <a
                    data-testid="export-jsonl-btn"
                    className="af-btn"
                    href={`${API}/datasets/export?min_score=${minScore}`}
                    target="_blank"
                    rel="noreferrer"
                >
                    <DownloadSimple size={14} weight="bold" /> EXPORT JSONL
                </a>
            </header>

            <div className="af-card p-4 flex items-center gap-4 flex-wrap">
                <div className="af-overline">MIN SCORE</div>
                <input
                    data-testid="min-score-slider"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={minScore}
                    onChange={(e) => setMinScore(Number(e.target.value))}
                    style={{ accentColor: 'var(--af-green)' }}
                    className="flex-1 max-w-md"
                />
                <div className="font-mono text-xl" style={{ color: 'var(--af-green)' }}>
                    {minScore.toFixed(2)}
                </div>
                {data && (
                    <div className="af-chip ml-auto">
                        {data.count} SAMPLES
                    </div>
                )}
            </div>

            <div className="af-card">
                <div className="px-5 py-3 border-b border-white/5 flex items-center justify-between">
                    <div className="af-overline">JSONL · PREVIEW</div>
                    <div className="flex items-center gap-2 text-zinc-500">
                        <span className="w-2 h-2 rounded-full" style={{ background: 'var(--af-green)' }} />
                        <span className="font-mono text-xs">ready</span>
                    </div>
                </div>
                <pre
                    data-testid="dataset-preview"
                    className="font-mono text-[11px] text-zinc-300 p-4 overflow-auto max-h-[60vh] leading-relaxed"
                >
                    {loading && '// loading…'}
                    {!loading && data?.entries?.length === 0 && (
                        '// no samples yet. Lower the threshold or generate more in the Playground.'
                    )}
                    {!loading &&
                        data?.entries
                            ?.map((e) => JSON.stringify(e))
                            .join('\n')}
                </pre>
            </div>
        </div>
    );
}
