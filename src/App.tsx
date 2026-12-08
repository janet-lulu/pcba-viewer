import { useEffect, Suspense } from 'react';
import './i18n';
import './styles.css';
import TopBar, { doSave } from './components/TopBar';
import LeftPanel from './components/LeftPanel';
import Inspector from './components/Inspector';
import Viewport from './components/Viewport';
import { Toolbar, StatusBar } from './components/Toolbar';
import { useStore } from './store';
import { loadShapes } from './api';

export default function App() {
  const modelUrl = useStore((s) => s.modelUrl);
  const modelId = useStore((s) => s.modelId);

  // 載入模型後，從後端取回已儲存的形狀參數並重建
  useEffect(() => {
    let alive = true;
    loadShapes(modelId).then((r) => {
      if (!alive) return;
      useStore.getState().loadShapes(r.shapes);
      useStore.getState().set({ saveStatus: r.shapes.length ? (r.source === 'server' ? 'saved' : 'local') : 'idle' });
    });
    return () => { alive = false; };
  }, [modelId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA';
      const s = useStore.getState();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? s.redo() : s.undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); s.redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); doSave(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && s.selectedId) s.removeShape(s.selectedId);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <TopBar />
      <div className="main">
        <LeftPanel />
        <div className="viewport" key={modelUrl}>
          <Suspense fallback={null}><Viewport /></Suspense>
          <Toolbar />
        </div>
        <Inspector />
      </div>
      <StatusBar />
    </div>
  );
}
