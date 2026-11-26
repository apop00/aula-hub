import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  FileText,
  Clock,
  AlertCircle,
  Network,
  ClipboardList,
  ArrowRight,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { api } from '../api';
import CountdownTimer from './CountdownTimer';

const TYPE_META = {
  report: { label: 'Report', icon: FileText, color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
  concept_map: { label: 'Mappa', icon: Network, color: 'text-violet-700 bg-violet-50 border-violet-200' },
  exercise: { label: 'Esercizio', icon: ClipboardList, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
};

export default function Dashboard({ user, onOpenTopic }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getDashboard()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user.id]);

  if (loading || !data) {
    return (
      <div className="p-8 text-sm text-slate-500">Caricamento dashboard...</div>
    );
  }

  const isTeacher = user.role === 'teacher';
  const { stats, assignments, openDoubts, recentTopics } = data;

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Ciao, {user.name.split(' ')[0]} 👋
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isTeacher
              ? 'Monitora le consegne dei report, le mappe concettuali e i dubbi segnalati dagli alunni.'
              : 'Controlla le prossime scadenze, deposita i tuoi report e rivedi gli argomenti di lezione.'}
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Materie</span>
            <BookOpen className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{stats.subjectsCount}</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Argomenti</span>
            <Calendar className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{stats.topicsCount}</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Incarichi</span>
            <Clock className="w-4 h-4 text-violet-500" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{stats.assignmentsCount}</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Dubbi aperti</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{stats.openDoubtsCount}</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Assignments with live timers */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <h2 className="font-bold text-slate-900 text-sm">
                Scadenze & Incarichi (Report, Mappe, Esercizi)
              </h2>
            </div>
            <span className="text-xs text-slate-400 font-medium">{assignments.length} totali</span>
          </div>

          <div className="divide-y divide-slate-100">
            {assignments.map((a) => {
              const meta = TYPE_META[a.type] || TYPE_META.report;
              const Icon = meta.icon;
              const submitted = Boolean(a.my_submission);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onOpenTopic(a.subject_id, a.topic_id, a.id)}
                  className="w-full px-5 py-4 hover:bg-slate-50/80 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.color}`}
                      >
                        <Icon className="w-3 h-3" />
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: a.subject_color }}
                        />
                        {a.subject_name}
                      </span>
                      <span className="text-xs text-slate-400">• {a.topic_title}</span>
                    </div>
                    <div className="font-semibold text-slate-900 text-sm truncate">{a.title}</div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <CountdownTimer
                      deadlineAt={a.deadline_at}
                      lockAfterDeadline={Boolean(a.lock_after_deadline)}
                      compact
                      submitted={!isTeacher && submitted}
                    />
                    {isTeacher ? (
                      <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
                        {a.submissions_count}/{stats.studentsCount} consegne
                      </span>
                    ) : submitted ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        {a.my_submission.grade ? a.my_submission.grade : 'Inviato'}
                      </span>
                    ) : (
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>
              );
            })}

            {assignments.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-400">
                Nessun incarico assegnato al momento.
              </div>
            )}
          </div>
        </div>

        {/* Right column: Open Doubts + Recent Topics */}
        <div className="space-y-6">
          {/* Open Doubts */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                <h2 className="font-bold text-slate-900 text-sm">Argomenti non chiari</h2>
              </div>
              {openDoubts.length > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  {openDoubts.length} aperti
                </span>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {openDoubts.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onOpenTopic(null, d.topic_id, null, 'comments')}
                  className="w-full px-4 py-3.5 hover:bg-amber-50/40 transition text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mb-1">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: d.subject_color }}
                    />
                    <span>{d.subject_name}</span>
                    <span>•</span>
                    <span className="truncate text-slate-700">{d.topic_title}</span>
                  </div>
                  <p className="text-xs text-slate-800 line-clamp-2 leading-relaxed">
                    “{d.content}”
                  </p>
                  <div className="text-[11px] text-slate-400 mt-1.5">— {d.author_name}</div>
                </button>
              ))}

              {openDoubts.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400">
                  Nessun dubbio aperto. Tutto chiaro! 🎉
                </div>
              )}
            </div>
          </div>

          {/* Recent Topics */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <h2 className="font-bold text-slate-900 text-sm">Ultime lezioni</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {recentTopics.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpenTopic(t.subject_id, t.id)}
                  className="w-full px-4 py-3 hover:bg-slate-50 transition flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">{t.title}</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: t.subject_color }}
                      />
                      <span>{t.subject_name}</span>
                      <span>• {t.lesson_date}</span>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
