import React from 'react';
import {
  GraduationCap,
  LayoutDashboard,
  Plus,
  LogOut,
  AlertCircle,
  BookOpen,
  X,
} from 'lucide-react';

export default function Sidebar({
  user,
  subjects,
  activeView,
  activeSubjectId,
  onSelectDashboard,
  onSelectSubject,
  onOpenNewSubject,
  onLogout,
  mobileOpen = false,
  onCloseMobile,
}) {
  const isTeacher = user.role === 'teacher';

  const handleNav = (fn) => {
    fn();
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-auto w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 h-screen transition-transform duration-200 ease-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-xs">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-extrabold text-slate-900 leading-none tracking-tight">AulaHub</div>
              <div className="text-[11px] font-medium text-slate-400 mt-0.5">
                {isTeacher ? 'Area Docente' : 'Area Alunno'}
              </div>
            </div>
          </div>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Chiudi menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto p-3 space-y-6">
          <div>
            <button
              type="button"
              onClick={() => handleNav(onSelectDashboard)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                activeView === 'dashboard'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </button>
          </div>

          {/* Subjects */}
          <div>
            <div className="flex items-center justify-between px-3 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Materie ({subjects.length})
              </span>
              {isTeacher && (
                <button
                  type="button"
                  onClick={() => handleNav(onOpenNewSubject)}
                  className="p-1 rounded-md text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
                  title="Aggiungi materia"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="space-y-1">
              {subjects.map((sub) => {
                const isSelected = activeView !== 'dashboard' && activeSubjectId === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleNav(() => onSelectSubject(sub.id))}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: sub.color || '#4F46E5' }}
                      />
                      <span className="truncate">{sub.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {sub.open_doubts_count > 0 && (
                        <span
                          className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-amber-400 text-slate-900'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                          title={`${sub.open_doubts_count} dubbi aperti`}
                        >
                          <AlertCircle className="w-2.5 h-2.5" />
                          {sub.open_doubts_count}
                        </span>
                      )}
                      <span
                        className={`text-[11px] font-semibold ${
                          isSelected ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {sub.topics_count}
                      </span>
                    </div>
                  </button>
                );
              })}

              {subjects.length === 0 && (
                <div className="px-3 py-4 text-xs text-slate-400 text-center border border-dashed border-slate-200 rounded-xl">
                  <BookOpen className="w-5 h-5 mx-auto mb-1 text-slate-300" />
                  Nessuna materia ancora.
                </div>
              )}

              {isTeacher && (
                <button
                  type="button"
                  onClick={() => handleNav(onOpenNewSubject)}
                  className="w-full mt-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50/40 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nuova materia
                </button>
              )}
            </div>
          </div>
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/60">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-full text-white text-sm font-bold flex items-center justify-center shrink-0"
              style={{ backgroundColor: user.avatar_color || '#4F46E5' }}
            >
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-800 truncate">{user.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              title="Esci"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
