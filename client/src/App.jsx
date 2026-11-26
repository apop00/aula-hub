import React, { useEffect, useState } from 'react';
import { X, ArrowLeftRight, HelpCircle, Menu, Smartphone } from 'lucide-react';
import { api, getToken, setToken } from './api';
import AuthScreen from './components/AuthScreen';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import SubjectView from './components/SubjectView';
import TopicDetail from './components/TopicDetail';
import TutorialModal from './components/TutorialModal';

const SUBJECT_COLORS = [
  '#4F46E5', // Indigo
  '#059669', // Emerald
  '#D97706', // Amber
  '#E11D48', // Rose
  '#7C3AED', // Violet
  '#0284C7', // Sky
  '#0F766E', // Teal
  '#334155', // Slate
];

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [demoUsers, setDemoUsers] = useState([]);

  const [subjects, setSubjects] = useState([]);
  const [activeView, setActiveView] = useState('dashboard'); // 'dashboard' | 'subject' | 'topic'
  const [activeSubjectId, setActiveSubjectId] = useState(null);
  const [activeTopicId, setActiveTopicId] = useState(null);
  const [topicInitialTab, setTopicInitialTab] = useState('assignments');
  const [topicInitialAsgId, setTopicInitialAsgId] = useState(null);

  // New subject modal
  const [showNewSubject, setShowNewSubject] = useState(false);
  const [subName, setSubName] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [subColor, setSubColor] = useState(SUBJECT_COLORS[0]);
  const [creatingSub, setCreatingSub] = useState(false);

  // Tutorial modal
  const [showTutorial, setShowTutorial] = useState(false);

  // Mobile sidebar drawer & Android PWA install prompt
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  useEffect(() => {
    api.getDemoUsers().then(setDemoUsers).catch(() => {});
    if (getToken()) {
      api
        .me()
        .then(setUser)
        .catch(() => setToken(null))
        .finally(() => setAuthChecked(true));
    } else {
      setAuthChecked(true);
    }
  }, []);

  const refreshSubjects = () => {
    api.getSubjects().then(setSubjects).catch(console.error);
  };

  useEffect(() => {
    if (user) {
      refreshSubjects();
      const seenKey = `aulahub_tutorial_seen_${user.role}`;
      if (!localStorage.getItem(seenKey)) {
        setShowTutorial(true);
      }
    }
  }, [user?.id]);

  const handleCloseTutorial = () => {
    if (user) {
      localStorage.setItem(`aulahub_tutorial_seen_${user.role}`, '1');
    }
    setShowTutorial(false);
  };

  const handleAuthSuccess = (token, loggedUser) => {
    setToken(token);
    setUser(loggedUser);
    setActiveView('dashboard');
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setSubjects([]);
    setActiveView('dashboard');
  };

  const handleQuickSwitch = async (userId) => {
    if (user && user.id === userId) return;
    try {
      const data = await api.demoLogin(userId);
      setToken(data.token);
      setUser(data.user);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    if (!subName.trim()) return;
    setCreatingSub(true);
    try {
      const created = await api.createSubject({
        name: subName,
        description: subDesc,
        color: subColor,
      });
      setSubName('');
      setSubDesc('');
      setShowNewSubject(false);
      refreshSubjects();
      setActiveSubjectId(created.id);
      setActiveView('subject');
    } catch (err) {
      alert(err.message);
    } finally {
      setCreatingSub(false);
    }
  };

  const openTopic = (subjectId, topicId, assignmentId = null, tab = 'assignments') => {
    if (subjectId) setActiveSubjectId(subjectId);
    setActiveTopicId(topicId);
    setTopicInitialAsgId(assignmentId);
    setTopicInitialTab(tab);
    setActiveView('topic');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">
        Avvio AulaHub...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen flex bg-[#F6F7FB]">
      <Sidebar
        user={user}
        subjects={subjects}
        activeView={activeView}
        activeSubjectId={activeSubjectId}
        onSelectDashboard={() => setActiveView('dashboard')}
        onSelectSubject={(id) => {
          setActiveSubjectId(id);
          setActiveView('subject');
        }}
        onOpenNewSubject={() => setShowNewSubject(true)}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar with Mobile Menu, PWA Install, Tutorial & Quick Role Switcher */}
        <header className="h-14 bg-white/90 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Apri menu materie"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span
              className={`px-2.5 py-1 rounded-full font-bold uppercase tracking-wider shrink-0 ${
                user.role === 'teacher'
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {user.role === 'teacher' ? 'Docente' : 'Alunno'}
            </span>
            <span className="text-slate-400 hidden sm:inline truncate">
              • Connesso come <strong className="text-slate-700">{user.name}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold transition shadow-xs cursor-pointer"
                title="Installa AulaHub come app sul dispositivo"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Installa App</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTutorial(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold transition cursor-pointer"
              title="Apri la guida rapida"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tutorial</span>
            </button>

            {demoUsers.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400 hidden md:inline-flex items-center gap-1 mr-1">
                  <ArrowLeftRight className="w-3 h-3" />
                  Switch rapido:
                </span>
                {demoUsers.slice(0, 3).map((du) => {
                  const active = du.id === user.id;
                  return (
                    <button
                      key={du.id}
                      type="button"
                      onClick={() => handleQuickSwitch(du.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                      title={`Passa a ${du.name} (${du.role === 'teacher' ? 'Docente' : 'Alunno'})`}
                    >
                      {du.role === 'teacher' ? '👨‍🏫 Docente' : `🎓 ${du.name.split(' ')[0]}`}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1">
          {activeView === 'dashboard' && (
            <Dashboard user={user} onOpenTopic={openTopic} />
          )}

          {activeView === 'subject' && activeSubjectId && (
            <SubjectView
              user={user}
              subjectId={activeSubjectId}
              onSelectTopic={(topicId) => openTopic(activeSubjectId, topicId)}
              onSubjectDeleted={() => {
                refreshSubjects();
                setActiveSubjectId(null);
                setActiveView('dashboard');
              }}
              onRefreshSubjects={refreshSubjects}
            />
          )}

          {activeView === 'topic' && activeTopicId && (
            <TopicDetail
              topicId={activeTopicId}
              user={user}
              initialTab={topicInitialTab}
              initialAssignmentId={topicInitialAsgId}
              onBack={(subjectId) => {
                setActiveSubjectId(subjectId);
                setActiveView('subject');
              }}
              onTopicDeleted={() => {
                refreshSubjects();
                setActiveView('subject');
              }}
              onRefreshSubjects={refreshSubjects}
            />
          )}
        </main>
      </div>

      {/* New Subject Modal */}
      {showNewSubject && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Aggiungi nuova materia</h3>
              <button
                type="button"
                onClick={() => setShowNewSubject(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSubject} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome della materia *
                </label>
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Es. Matematica, Letteratura, Fisica..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descrizione (opzionale)
                </label>
                <textarea
                  rows={2}
                  value={subDesc}
                  onChange={(e) => setSubDesc(e.target.value)}
                  placeholder="Programma o note sulla materia..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Colore identificativo
                </label>
                <div className="flex flex-wrap gap-2">
                  {SUBJECT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSubColor(c)}
                      className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                        subColor === c ? 'border-slate-900 scale-110' : 'border-white'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewSubject(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={creatingSub}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {creatingSub ? 'Creazione...' : 'Crea materia'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Tutorial Modal */}
      {showTutorial && (
        <TutorialModal role={user.role} onClose={handleCloseTutorial} />
      )}
    </div>
  );
}
