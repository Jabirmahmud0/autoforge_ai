import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { CheckCircle, Plus, Trash } from '@phosphor-icons/react';
import { scoreColor } from '@/components/Score';

export default function Prompts() {
    const [prompts, setPrompts] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState({ name: '', content: '', set_active: false });
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);

    const load = async () => {
        setPrompts(await api.prompts());
    };

    useEffect(() => { load(); }, []);

    const submit = async () => {
        setErr('');
        setBusy(true);
        try {
            await api.createPrompt(form);
            setForm({ name: '', content: '', set_active: false });
            setShowForm(false);
            await load();
        } catch (e) {
            setErr(e?.response?.data?.detail || e.message);
        } finally {
            setBusy(false);
        }
    };

    const activate = async (id) => {
        await api.activatePrompt(id);
        await load();
    };

    const remove = async (id) => {
        if (!window.confirm('Delete this prompt version?')) return;
        try {
            await api.deletePrompt(id);
            await load();
        } catch (e) {
            alert(e?.response?.data?.detail || e.message);
        }
    };

    return (
        <div data-testid="prompts-page" className="space-y-6">
            <header className="flex items-start justify-between flex-wrap gap-3">
                <div>
                    <div className="af-overline mb-1">PROMPTS · VERSIONS</div>
                    <h1 className="font-heading text-3xl md:text-4xl font-black tracking-tight">
                        System prompt registry
                    </h1>
                    <p className="text-zinc-400 mt-2">
                        Track versions. Ship the best. Roll back instantly.
                    </p>
                </div>
                <button
                    data-testid="new-prompt-btn"
                    onClick={() => setShowForm((s) => !s)}
                    className="af-btn"
                >
                    <Plus size={14} weight="bold" /> NEW VERSION
                </button>
            </header>

            {showForm && (
                <div className="af-card p-5 space-y-3 af-fade-in">
                    <div>
                        <label className="af-overline block mb-1.5">NAME</label>
                        <input
                            data-testid="new-prompt-name"
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder="v4-experiment"
                            className="af-input"
                        />
                    </div>
                    <div>
                        <label className="af-overline block mb-1.5">SYSTEM PROMPT</label>
                        <textarea
                            data-testid="new-prompt-content"
                            value={form.content}
                            onChange={(e) => setForm({ ...form, content: e.target.value })}
                            placeholder="You are..."
                            className="af-textarea"
                            rows={6}
                        />
                    </div>
                    <label className="flex items-center gap-2 font-mono text-xs text-zinc-400 cursor-pointer">
                        <input
                            data-testid="new-prompt-set-active"
                            type="checkbox"
                            checked={form.set_active}
                            onChange={(e) => setForm({ ...form, set_active: e.target.checked })}
                        />{' '}
                        set as active immediately
                    </label>
                    {err && (
                        <div className="font-mono text-xs" style={{ color: 'var(--af-danger)' }}>
                            {err}
                        </div>
                    )}
                    <div className="flex gap-2">
                        <button
                            data-testid="create-prompt-submit"
                            onClick={submit}
                            disabled={busy || !form.name.trim() || !form.content.trim()}
                            className="af-btn"
                        >
                            {busy ? <span className="af-loader" /> : 'SAVE VERSION'}
                        </button>
                        <button
                            onClick={() => setShowForm(false)}
                            className="af-btn ghost"
                            data-testid="cancel-prompt"
                        >
                            CANCEL
                        </button>
                    </div>
                </div>
            )}

            <div className="space-y-3" data-testid="prompts-list">
                {prompts.map((p) => (
                    <div key={p.id} className="af-card p-5 af-fade-in" data-testid={`prompt-${p.id}`}>
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-heading font-bold text-lg">
                                        {p.name}
                                    </span>
                                    {p.is_active ? (
                                        <span className="af-chip">
                                            <CheckCircle size={11} weight="fill" /> ACTIVE
                                        </span>
                                    ) : (
                                        <span className="af-chip muted">DRAFT</span>
                                    )}
                                    <span className="af-chip cyan">
                                        score · {p.performance_score.toFixed(3)}
                                    </span>
                                    <span className="af-chip muted">
                                        {p.usage_count} uses
                                    </span>
                                </div>
                                <pre className="font-mono text-xs text-zinc-400 whitespace-pre-wrap mt-3 p-3 bg-black/30 border border-white/5">
                                    {p.content}
                                </pre>
                            </div>
                            <div className="flex flex-col gap-2 shrink-0">
                                {!p.is_active && (
                                    <button
                                        data-testid={`activate-${p.id}`}
                                        onClick={() => activate(p.id)}
                                        className="af-btn sm"
                                    >
                                        ACTIVATE
                                    </button>
                                )}
                                <button
                                    data-testid={`delete-${p.id}`}
                                    onClick={() => remove(p.id)}
                                    className="af-btn sm danger"
                                    disabled={p.is_active}
                                    title={p.is_active ? 'Activate another first' : 'Delete'}
                                >
                                    <Trash size={12} weight="bold" /> DEL
                                </button>
                            </div>
                        </div>

                        {/* score bar */}
                        <div className="mt-4">
                            <div className="af-score-bar">
                                <span
                                    style={{
                                        width: `${(p.performance_score || 0) * 100}%`,
                                        background: scoreColor(p.performance_score),
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
