import { NavLink } from 'react-router-dom';
import {
    TerminalWindow,
    ChartLineUp,
    Code,
    ListMagnifyingGlass,
    GitBranch,
    Database,
    ChartBar,
} from '@phosphor-icons/react';

const items = [
    { to: '/', label: 'OVERVIEW', icon: ChartLineUp, testId: 'nav-overview' },
    { to: '/playground', label: 'PLAYGROUND', icon: TerminalWindow, testId: 'nav-playground' },
    { to: '/interactions', label: 'INTERACTIONS', icon: ListMagnifyingGlass, testId: 'nav-interactions' },
    { to: '/prompts', label: 'PROMPTS', icon: Code, testId: 'nav-prompts' },
    { to: '/ab-test', label: 'A/B TEST', icon: GitBranch, testId: 'nav-ab-test' },
    { to: '/datasets', label: 'DATASET', icon: Database, testId: 'nav-datasets' },
    { to: '/metrics', label: 'METRICS', icon: ChartBar, testId: 'nav-metrics' },
];

export default function Sidebar() {
    return (
        <aside
            data-testid="sidebar"
            className="fixed left-0 top-0 h-screen w-64 af-glass border-r border-white/5 flex flex-col z-20"
        >
            <div className="p-6 border-b border-white/5">
                <div className="flex items-center gap-2">
                    <div
                        className="w-8 h-8 flex items-center justify-center"
                        style={{
                            background: 'var(--af-green)',
                            color: '#000',
                            fontFamily: 'JetBrains Mono, monospace',
                            fontWeight: 900,
                        }}
                    >
                        A
                    </div>
                    <div>
                        <div className="font-heading text-lg font-black tracking-tight">
                            AutoForge
                        </div>
                        <div className="af-overline text-[9px]" style={{ letterSpacing: '0.3em' }}>
                            SELF-IMPROVING · AI
                        </div>
                    </div>
                </div>
            </div>

            <nav className="flex-1 py-4" data-testid="sidebar-nav">
                {items.map(({ to, label, icon: Icon, testId }) => (
                    <NavLink
                        key={to}
                        to={to}
                        end={to === '/'}
                        data-testid={testId}
                        className={({ isActive }) =>
                            `af-nav-link ${isActive ? 'active' : ''}`
                        }
                    >
                        <Icon size={16} weight="bold" />
                        <span>{label}</span>
                    </NavLink>
                ))}
            </nav>

            <div className="p-4 border-t border-white/5 font-mono text-[10px] text-zinc-500 leading-relaxed">
                <div className="af-overline mb-2">SYSTEM</div>
                <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ background: 'var(--af-green)', boxShadow: '0 0 10px var(--af-green)' }} />
                    <span>online</span>
                </div>
                <div className="mt-1 opacity-60">v0.1.0 · gemini-2.5-flash</div>
            </div>
        </aside>
    );
}
