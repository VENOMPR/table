
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ElementType, TableShape, CanvasElement, CanvasConfig, ToastMessage, ViewType, UserProfile } from './types';
import { INITIAL_CANVAS_CONFIG } from './constants';
import { Language, translations } from './translations';
import Sidebar from './components/Sidebar';
import Canvas from './components/Canvas';
import RightPanel from './components/RightPanel';
import Dashboard from './components/Dashboard';
import Settings from './components/Settings';
import TasksView from './components/TasksView';
import { GuestModal, LoginModal } from './components/Modals';
import ToastContainer from './components/Toast';
import PrintableList from './components/PrintableList';

const API_URL = 'http://localhost:3001/api';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [canvasConfig, setCanvasConfig] = useState<CanvasConfig>(INITIAL_CANVAS_CONFIG);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placementMode, setPlacementMode] = useState<{ type: ElementType, config: any } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isPrintPreview, setIsPrintPreview] = useState(false);
  const [language, setLanguage] = useState<Language>('ro');
  const [isDirty, setIsDirty] = useState(false);
  const [guestModal, setGuestModal] = useState<{ elementId: string, index: number, currentName: string | null } | null>(null);

  const isInitialLoading = useRef(false);
  const t = translations[language];

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [currentView]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (isInitialLoading.current) return;
    if (isAuthenticated && currentView === 'tables') setIsDirty(true);
  }, [elements, isAuthenticated, currentView]);

  const loadProject = async (userId: string) => {
    isInitialLoading.current = true;
    try {
      const res = await fetch(`${API_URL}/project/${userId}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setElements(data.elements || []);
    } catch (e) { 
      const saved = localStorage.getItem(`project_backup_${userId}`);
      if (saved) setElements(JSON.parse(saved));
    } finally {
      setTimeout(() => { isInitialLoading.current = false; setIsDirty(false); }, 100);
    }
  };

  useEffect(() => {
    const authStatus = localStorage.getItem('isLoggedIn') === 'true';
    const userId = localStorage.getItem('currentUserId');
    const user = localStorage.getItem('currentUser');
    const profile = localStorage.getItem('userProfile');
    if (authStatus && userId) {
      setIsAuthenticated(true);
      setCurrentUserId(userId);
      setCurrentUser(user);
      if (profile) setUserProfile(JSON.parse(profile));
      loadProject(userId);
    }
  }, []);

  const saveLayout = async () => {
    if (!currentUserId) return;
    localStorage.setItem(`project_backup_${currentUserId}`, JSON.stringify(elements));
    try {
      const res = await fetch(`${API_URL}/project`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId, elements: elements })
      });
      if (res.ok) { setIsDirty(false); addToast(t.save + ' OK', 'success'); }
    } catch (e) { addToast('Error saving to server', 'error'); }
  };

  const updateProfile = async (newProfile: UserProfile) => {
    if (!currentUserId) return;
    setUserProfile(newProfile);
    localStorage.setItem('userProfile', JSON.stringify(newProfile));
    try {
      await fetch(`${API_URL}/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId, profile: newProfile })
      });
    } catch (e) { addToast('Eroare actualizare profil', 'error'); }
  };

  const addToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, text, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  };

  const handleLogout = () => {
    if (isDirty && !window.confirm('Modificări nesalvate! Ieși?')) return;
    setIsAuthenticated(false);
    localStorage.clear();
    setIsDirty(false);
  };

  const onDelete = (id: string) => {
    setElements(prev => prev.filter(el => el.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const handleAuthAction = async (user: string, pass: string, isRegister: boolean) => {
    try {
      const res = await fetch(`${API_URL}/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user, pass })
      });
      const data = await res.json();
      if (data.success) {
        if (isRegister) addToast('Cont creat!', 'success');
        else {
          setIsAuthenticated(true);
          setCurrentUserId(data.userId);
          setCurrentUser(data.user);
          setUserProfile(data.profile);
          localStorage.setItem('isLoggedIn', 'true');
          localStorage.setItem('currentUser', data.user);
          localStorage.setItem('currentUserId', data.userId);
          localStorage.setItem('userProfile', JSON.stringify(data.profile));
          loadProject(data.userId);
        }
      } else addToast(data.error, 'error');
    } catch (e) { addToast('Server Offline', 'error'); }
  };

  if (!isAuthenticated) return <><LoginModal onAuth={handleAuthAction} lang={language} /><ToastContainer messages={toasts} /></>;

  return (
    <div className="h-screen w-screen flex flex-col md:flex-row overflow-hidden">
      {/* PERSISTENT MOBILE HEADER */}
      <div className="md:hidden flex items-center justify-between h-16 px-5 bg-white border-b border-gray-100 z-[200] shrink-0 sticky top-0">
        <div className="flex items-center gap-4">
          {currentView !== 'dashboard' ? (
            <button 
              onClick={() => setCurrentView('dashboard')}
              className="w-10 h-10 flex items-center justify-center bg-gray-50 rounded-full active:scale-90 transition-transform"
            >
              <span className="text-xl font-bold">←</span>
            </button>
          ) : (
            <div className="w-10 h-10 flex items-center justify-center bg-black rounded-xl shadow-lg">
              <span className="text-white text-lg font-bold">W</span>
            </div>
          )}
          <h1 className="text-lg font-black tracking-tighter uppercase">{currentView}</h1>
        </div>
        
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="w-10 h-10 flex items-center justify-center bg-black text-white rounded-xl active:scale-95 transition-all shadow-lg"
        >
          {isSidebarOpen ? '✕' : '☰'}
        </button>
      </div>

      <Sidebar 
        isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)}
        currentView={currentView} onViewChange={setCurrentView}
        language={language} setLanguage={setLanguage}
        isDirty={isDirty} onAddElement={(t, c) => { setPlacementMode({ type: t, config: c }); setSelectedId(null); setIsSidebarOpen(false); }} 
        onSave={saveLayout} onLogout={handleLogout} onExportPdf={() => setIsPrintPreview(true)}
      />
      
      <main className="flex-1 relative flex flex-col md:flex-row overflow-hidden">
        {currentView === 'dashboard' ? (
          <Dashboard user={currentUser} profile={userProfile} onUpdateProfile={updateProfile} elements={elements} lang={language} />
        ) : currentView === 'tasks' ? (
          <TasksView profile={userProfile} onUpdateProfile={updateProfile} lang={language} />
        ) : currentView === 'tables' ? (
          <div className="flex-1 flex flex-col md:flex-row relative overflow-hidden h-full">
            <div className="flex-1 relative order-1 md:order-1 h-full min-h-[400px]">
                <Canvas 
                  elements={elements} setElements={setElements} config={canvasConfig} setConfig={setCanvasConfig}
                  selectedId={selectedId} setSelectedId={setSelectedId}
                  placementMode={placementMode} onPlace={(x,y) => {
                    const newEl: CanvasElement = {
                        id: Date.now().toString(), type: placementMode!.type, shape: placementMode!.config.shape || TableShape.ROUND,
                        x: x - 90, y: y - 90, width: 180, height: 180, rotation: 0,
                        name: placementMode!.config.name || `Element ${elements.length + 1}`,
                        capacity: placementMode!.config.capacity || 0,
                        guests: Array(placementMode!.config.capacity || 0).fill(null),
                    };
                    setElements(prev => [...prev, newEl]); setPlacementMode(null);
                  }} 
                  onCancelPlacement={() => setPlacementMode(null)} onDelete={onDelete}
                  onOpenGuestModal={(elId, idx, name) => setGuestModal({ elementId: elId, index: idx, currentName: name })}
                  onMoveGuest={(f, i, t) => {
                    setElements(prev => {
                        const s = prev.find(e => e.id === f); const ta = prev.find(e => e.id === t);
                        if(!s?.guests || !ta?.guests) return prev;
                        const n = s.guests[i]; const tIdx = ta.guests.findIndex(g => g === null);
                        if(tIdx === -1) return prev;
                        return prev.map(el => {
                            if(el.id === f) { const ng = [...el.guests!]; ng[i] = null; return {...el, guests: ng}; }
                            if(el.id === t) { const ng = [...el.guests!]; ng[tIdx] = n; return {...el, guests: ng}; }
                            return el;
                        });
                    });
                  }}
                  onUpdateCapacity={(id, d) => setElements(prev => prev.map(el => el.id === id ? {...el, capacity: Math.max(1, (el.capacity||0)+d), guests: d > 0 ? [...el.guests!, null] : el.guests?.slice(0, -1)} : el))}
                  lang={language}
                />
            </div>
            <div className="w-full md:w-[320px] order-2 md:order-2 shrink-0 md:h-full bg-white border-t md:border-t-0 md:border-l border-gray-100 overflow-y-auto">
              <RightPanel elements={elements} onSelect={setSelectedId} selectedId={selectedId} onOpenGuestModal={(elId, idx, name) => setGuestModal({ elementId: elId, index: idx, currentName: name })} lang={language} />
            </div>
          </div>
        ) : currentView === 'settings' ? (
          <Settings profile={userProfile} onUpdateProfile={updateProfile} lang={language} />
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-400 font-bold uppercase tracking-widest p-10 text-center">In lucru...</div>
        )}
      </main>

      {isPrintPreview && (
        <div className="fixed inset-0 z-[500] bg-white overflow-auto p-4 md:p-10">
          <PrintableList elements={elements} lang={language} onBack={() => setIsPrintPreview(false)} />
        </div>
      )}

      {guestModal && <GuestModal lang={language} initialName={guestModal.currentName} onClose={() => setGuestModal(null)} onSave={name => {
        setElements(prev => prev.map(el => el.id === guestModal.elementId ? { ...el, guests: el.guests?.map((g, i) => i === guestModal.index ? name : g) } : el));
        setGuestModal(null);
      }} />}
      
      <ToastContainer messages={toasts} />
    </div>
  );
};

export default App;
