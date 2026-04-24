import '@/App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar from '@/components/Sidebar';
import Overview from '@/pages/Overview';
import Playground from '@/pages/Playground';
import Interactions from '@/pages/Interactions';
import Prompts from '@/pages/Prompts';
import ABTest from '@/pages/ABTest';
import Dataset from '@/pages/Dataset';
import Metrics from '@/pages/Metrics';

function Shell({ children }) {
    return (
        <div className="min-h-screen">
            <Sidebar />
            <main className="ml-64 p-8 md:p-12 max-w-[1400px]" data-testid="main-content">
                {children}
            </main>
        </div>
    );
}

function App() {
    return (
        <div className="App">
            <BrowserRouter>
                <Shell>
                    <Routes>
                        <Route path="/" element={<Overview />} />
                        <Route path="/playground" element={<Playground />} />
                        <Route path="/interactions" element={<Interactions />} />
                        <Route path="/prompts" element={<Prompts />} />
                        <Route path="/ab-test" element={<ABTest />} />
                        <Route path="/datasets" element={<Dataset />} />
                        <Route path="/metrics" element={<Metrics />} />
                    </Routes>
                </Shell>
            </BrowserRouter>
        </div>
    );
}

export default App;
