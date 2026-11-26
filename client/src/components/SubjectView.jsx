import React, { useEffect, useState } from 'react';
import {
  Plus,
  Calendar,
  FileText,
  Network,
  AlertCircle,
  Search,
  Trash2,
  ArrowRight,
  X,
} from 'lucide-react';
import { api } from '../api';

export default function SubjectView({
  user,
  subjectId,
  onSelectTopic,
  onSubjectDeleted,
  onRefreshSubjects,
}) {
  const [subject, setSubject] = useState(null);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showNewTopic, setShowNewTopic] = useState(false);

  // New topic form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [lessonDate, setLessonDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [summaryNotes, setSummaryNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isTeacher = user.role === 'teacher';

  const load = () => {
    setLoading(true);
    api
      .getSubjectTopics(subjectId)
      .then((res) => {
        setSubject(res.subject);
        setTopics(res.topics);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [subjectId]);

  const handleCreateTopic = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await api.createTopic(subjectId, {
        title,
        description,
        lesson_date: lessonDate,
        summary_notes: summaryNotes,
      });
      setTitle('');
      setDescription('');
      setSummaryNotes('');
      setShowNewTopic(false);
      load();
      onRefreshSubjects();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubject = async () => {
    if (!window.confirm(`Eliminare la materia "${subject.name}" e tutti i suoi argomenti?`)) return;
    try {
      await api.deleteSubject(subject.id);
      onSubjectDeleted();
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading || !subject) {
    return <div className="p-8 text-sm text-slate-500">Caricamento materia...</div>;
  }

  const filtered = topics.filter(
    (t) =>
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      (t.description || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Subject Header Banner */}
      <div
        className="rounded-2xl p-6 text-white shadow-sm relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${subject.color || '#4F46E5'} 0%, #0f172a 140%)`,
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 relative z-10">
          <div>
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-white/20 backdrop-blur-xs px-2.5 py-0.5 rounded-full mb-2">
              Materia
            </span>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">{subject.name}</h1>
            {subject.description && (
              <p className="text-white/85 text-sm mt-1.5 max-w-2xl">{subject.description}</p>
            )}
          </div>
          {isTeacher && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewTopic(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-slate-900 font-semibold text-sm hover:bg-slate-100 transition shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Nuovo argomento
              </button>
              <button
                type="button"
                onClick={handleDeleteSubject}
                className="p-2 rounded-xl bg-white/15 hover:bg-rose-500/80 text-white transition cursor-pointer"
                title="Elimina materia"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Search bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca un argomento di lezione..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="text-xs font-semibold text-slate-500">
          {filtered.length} {filtered.length === 1 ? 'argomento' : 'argomenti'}
        </div>
      </div>

      {/* Topics List */}
      <div className="grid gap-4">
        {filtered.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelectTopic(t.id)}
            className="w-full bg-white rounded-2xl p-5 border border-slate-200/80 hover:border-indigo-300 hover:shadow-md transition text-left group cursor-pointer"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs text-slate-400 font-medium mb-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Lezione del {t.lesson_date}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-700 transition">
                  {t.title}
                </h3>
                {t.description && (
                  <p className="text-sm text-slate-600 mt-1 line-clamp-2">{t.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 self-center">
                <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 mt-4 pt-3.5 border-t border-slate-100">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full">
                <FileText className="w-3.5 h-3.5" />
                {t.assignments_count} {t.assignments_count === 1 ? 'incarico' : 'incarichi'}
              </span>

              {t.has_map > 0 && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 bg-violet-50 px-2.5 py-1 rounded-full">
                  <Network className="w-3.5 h-3.5" />
                  Mappa concettuale
                </span>
              )}

              {t.open_doubts_count > 0 && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {t.open_doubts_count} {t.open_doubts_count === 1 ? 'dubbio aperto' : 'dubbi aperti'}
                </span>
              )}
            </div>
          </button>
        ))}

        {filtered.length === 0 && (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p className="text-sm font-semibold text-slate-600">
              Nessun argomento trovato in questa materia.
            </p>
            {isTeacher && (
              <button
                type="button"
                onClick={() => setShowNewTopic(true)}
                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Aggiungi il primo argomento
              </button>
            )}
          </div>
        )}
      </div>

      {/* New Topic Modal */}
      {showNewTopic && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Nuovo argomento di lezione</h3>
              <button
                type="button"
                onClick={() => setShowNewTopic(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTopic} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Titolo argomento *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Es. Le Equazioni di Secondo Grado"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Data della lezione
                </label>
                <input
                  type="date"
                  value={lessonDate}
                  onChange={(e) => setLessonDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Breve descrizione
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Sintesi in una riga di cosa è stato spiegato..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Appunti / Punti chiave della lezione
                </label>
                <textarea
                  rows={4}
                  value={summaryNotes}
                  onChange={(e) => setSummaryNotes(e.target.value)}
                  placeholder="Elenca i concetti principali affrontati a lezione..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewTopic(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Salvataggio...' : 'Crea argomento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
