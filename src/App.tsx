import { useEffect, Suspense } from 'react';
import './i18n';
import './styles.css';
import TopBar, { doSave } from './components/TopBar';
import LeftPanel from './components/LeftPanel';
import Inspector from './components/Inspector';
import Viewport from './components/Viewport';
import { Toolbar, ShapeToolbar, StatusBar } from './components/Toolbar';
import ProjectListModal from './components/ProjectListModal';
import SketchEditor from './components/SketchEditor';
import { useStore } from './store';

export default function App() {
  const currentProject = useStore((s) => s.currentProject);
  const modelUrl = useStore((s) => s.modelUrl);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA';
      const s = useStore.getState();
      if (!s.currentProject || s.projectListOpen || s.sketch) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? s.redo() : s.undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); s.redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); doSave(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && s.selectedId) s.removeShape(s.selectedId);
      else if (!typing && !e.ctrlKey && !e.metaKey && s.selectedId && e.key.toLowerCase() === 'w') s.set({ gizmoMode: 'translate' });
      else if (!typing && !e.ctrlKey && !e.metaKey && s.selectedId && e.key.toLowerCase() === 'e') s.set({ gizmoMode: 'rotate' });
      else if (!typing && !e.ctrlKey && !e.metaKey && s.selectedId && e.key.toLowerCase() === 'r') s.set({ gizmoMode: 'scale' });
      else if (!typing && e.key === 'Escape' && s.placeMode) s.set({ placeMode: false });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <TopBar />
      <div className="main">
        {currentProject ? (
          <>
            <LeftPanel />
            <div className="viewport" key={currentProject.id + ':' + modelUrl}>
              <Suspense fallback={null}><Viewport /></Suspense>
              <Toolbar />
              <ShapeToolbar />
            </div>
            <Inspector />
          </>
        ) : (
          <div className="viewport empty-stage" />
        )}
      </div>
      <StatusBar />
      <ProjectListModal />
      <SketchEditor />
    </div>
  );
}
