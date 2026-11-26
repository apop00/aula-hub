import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  FileText,
  Network,
  ClipboardList,
  MessageSquare,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '../api';
import CountdownTimer from './CountdownTimer';
import ConceptMapEditor from './ConceptMapEditor';
import SubmissionPanel from './SubmissionPanel';
import CommentsSection from './CommentsSection';

const TYPE_META = {
  report: { label: 'Report', icon: FileText, badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  concept_map: { label: 'Mappa Concettuale', icon: Network, badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  exercise: { label: 'Esercizio', icon: ClipboardList, badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

function toLocalDatetimeInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function TopicDetail({
  topicId,
  user,
  initialTab = 'assignments',
  initialAssignmentId = null,
  onBack,
  onTopicDeleted,
  onRefreshSubjects,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [expandedAssignmentId, setExpandedAssignmentId] = useState(initialAssignmentId);

  // Edit notes
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');

  // Concept map saving
  const [savingMap, setSavingMap] = useState(false);
  const [mapSavedToast, setMapSavedToast] = useState(false);

  // New assignment modal
  const [showNewAssignment, setShowNewAssignment] = useState(false);
  const [asgType, setAsgType] = useState('report');
  const [asgTitle, setAsgTitle] = useState('');
  const [asgInstructions, setAsgInstructions] = useState('');
  const [asgHasDeadline, setAsgHasDeadline] = useState(true);
  const [asgDeadline, setAsgDeadline] = useState(() =>
    toLocalDatetimeInput(new Date(Date.now() + 24 * 3600 * 1000))
  );
  const [asgLock, setAsgLock] = useState(false);
  const [creatingAsg, setCreatingAsg] = useState(false);

  const isTeacher = user.role === 'teacher';

  const load = () => {
    api
      .getTopic(topicId)
      .then((res) => {
        setData(res);
        setNotesDraft(res.topic.summary_notes || '');
        if (!expandedAssignmentId && res.assignments.length > 0) {
          setExpandedAssignmentId(initialAssignmentId || res.assignments[0].id);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    setActiveTab(initialTab || 'assignments');
    setExpandedAssignmentId(initialAssignmentId || null);
    load();
  }, [topicId, user.id]);

  const handleSaveNotes = async () => {
    try {
      await api.updateTopic(topicId, { summary_notes: notesDraft });
      setEditingNotes(false);
      load();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteTopic = async () => {
    if (!window.confirm('Eliminare questo argomento e tutti i suoi incarichi e commenti?')) return;
    try {
      await api.deleteTopic(topicId);
      onTopicDeleted();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveMap = async (mapData) => {
    setSavingMap(true);
    try {
      await api.saveTopicMap(topicId, {
        title: `Mappa: ${data.topic.title}`,
        map_data: mapData,
      });
      setMapSavedToast(true);
      setTimeout(() => setMapSavedToast(false), 2500);
      load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingMap(false);
    }
  };

  const setPresetHours = (hours) => {
    setAsgHasDeadline(true);
    setAsgDeadline(toLocalDatetimeInput(new Date(Date.now() + hours * 3600 * 1000)));
  };

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    if (!asgTitle.trim()) return;
    setCreatingAsg(true);
    try {
      const created = await api.createAssignment(topicId, {
        type: asgType,
        title: asgTitle,
        instructions: asgInstructions,
        deadline_at: asgHasDeadline && asgDeadline ? new Date(asgDeadline).toISOString() : null,
        lock_after_deadline: asgLock,
      });
      setShowNewAssignment(false);
      setAsgTitle('');
      setAsgInstructions('');
      setExpandedAssignmentId(created.id);
      setActiveTab('assignments');
      load();
      onRefreshSubjects();
    } catch (err) {
      alert(err.message);
    } finally {
      setCreatingAsg(false);
    }
  };

  const handleDeleteAssignment = async (asgId) => {
    if (!window.confirm('Eliminare questo incarico e tutte le relative consegne?')) return;
    try {
      await api.deleteAssignment(asgId);
      load();
      onRefreshSubjects();
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading || !data) {
    return <div className="p-8 text-sm text-slate-500">Caricamento argomento...</div>;
  }

  const { topic, subject, topicMap, assignments, comments } = data;
  const openDoubtsCount = comments.filter((c) => c.is_unclear_flag && !c.is_resolved).length;

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Breadcrumb + actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onBack(subject.id)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-700 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Torna a {subject.name}
        </button>

        {isTeacher && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewAssignment(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Assegna Report / Esercizio / Mappa
            </button>
            <button
              type="button"
              onClick={handleDeleteTopic}
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:border-rose-200 transition cursor-pointer"
              title="Elimina argomento"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Topic Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full text-white"
              style={{ backgroundColor: subject.color || '#4F46E5' }}
            >
              {subject.name}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
              <Calendar className="w-3.5 h-3.5" />
              Lezione del {topic.lesson_date}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{topic.title}</h1>
          {topic.description && (
            <p className="text-sm text-slate-600 mt-1.5">{topic.description}</p>
          )}
        </div>

        {/* Summary Notes */}
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Sintesi e appunti della lezione
            </span>
            {isTeacher && !editingNotes && (
              <button
                type="button"
                onClick={() => setEditingNotes(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Modifica appunti
              </button>
            )}
          </div>

          {editingNotes ? (
            <div className="space-y-2">
              <textarea
                rows={5}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingNotes(false);
                    setNotesDraft(topic.summary_notes || '');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Salva
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
              {topic.summary_notes || 'Nessun appunto inserito per questa lezione.'}
            </p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('assignments')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
            activeTab === 'assignments'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Clock className="w-4 h-4" />
          Incarichi & Timer
          <span
            className={`text-xs px-1.5 py-0.5 rounded-full ${
              activeTab === 'assignments' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {assignments.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('map')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
            activeTab === 'map'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Network className="w-4 h-4" />
          Mappa Concettuale
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('comments')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
            activeTab === 'comments'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          Dubbi & Commenti
          {openDoubtsCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-900 font-bold">
              <AlertCircle className="w-3 h-3" />
              {openDoubtsCount}
            </span>
          ) : (
            <span
              className={`text-xs px-1.5 py-0.5 rounded-full ${
                activeTab === 'comments' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {comments.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          {assignments.map((a) => {
            const meta = TYPE_META[a.type] || TYPE_META.report;
            const Icon = meta.icon;
            const isOpen = expandedAssignmentId === a.id;

            return (
              <div
                key={a.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden"
              >
                <div
                  onClick={() => setExpandedAssignmentId(isOpen ? null : a.id)}
                  className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${meta.badge}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {meta.label}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">
                      {a.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <CountdownTimer
                      deadlineAt={a.deadline_at}
                      lockAfterDeadline={Boolean(a.lock_after_deadline)}
                      compact
                      submitted={!isTeacher && Boolean(a.my_submission)}
                    />
                    {isTeacher && (
                      <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
                        {a.submissions_count}/{a.total_students} consegne
                      </span>
                    )}
                    {isTeacher && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteAssignment(a.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Elimina incarico"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {isOpen && (
                  <div className="px-5 pb-5 pt-2 border-t border-slate-100">
                    <SubmissionPanel assignment={a} user={user} onUpdated={load} />
                  </div>
                )}
              </div>
            );
          })}

          {assignments.length === 0 && (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              <p className="text-sm font-semibold text-slate-600">
                Nessun report, mappa o esercizio assegnato per questo argomento.
              </p>
              {isTeacher && (
                <button
                  type="button"
                  onClick={() => setShowNewAssignment(true)}
                  className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Crea il primo incarico con timer
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TOPIC CONCEPT MAP */}
      {activeTab === 'map' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-slate-900 text-base">
                Mappa concettuale di riferimento
              </h2>
              <p className="text-xs text-slate-500">
                {isTeacher
                  ? 'Crea e modifica lo schema visivo di questo argomento per aiutare gli alunni nello studio.'
                  : 'Mappa concettuale preparata dal docente per riassumere i collegamenti chiave.'}
              </p>
            </div>
            {mapSavedToast && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                <Check className="w-3.5 h-3.5" />
                Mappa salvata!
              </span>
            )}
          </div>

          {!isTeacher && !topicMap ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-400">
              Il docente non ha ancora pubblicato una mappa concettuale per questo argomento.
            </div>
          ) : (
            <ConceptMapEditor
              initialData={topicMap?.map_data || null}
              readOnly={!isTeacher}
              onSave={isTeacher ? handleSaveMap : undefined}
              saving={savingMap}
              height={460}
            />
          )}
        </div>
      )}

      {/* TAB 3: COMMENTS / UNCLEAR DOUBTS */}
      {activeTab === 'comments' && (
        <CommentsSection
          topicId={topicId}
          user={user}
          comments={comments}
          onUpdated={() => {
            load();
            onRefreshSubjects();
          }}
        />
      )}

      {/* NEW ASSIGNMENT MODAL */}
      {showNewAssignment && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Assegna nuovo incarico con timer</h3>
              <button
                type="button"
                onClick={() => setShowNewAssignment(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tipo di consegna
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'report', label: 'Report', icon: FileText },
                    { id: 'concept_map', label: 'Mappa', icon: Network },
                    { id: 'exercise', label: 'Esercizio', icon: ClipboardList },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAsgType(opt.id)}
                        className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                          asgType === opt.id
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Titolo incarico *
                </label>
                <input
                  type="text"
                  required
                  value={asgTitle}
                  onChange={(e) => setAsgTitle(e.target.value)}
                  placeholder={
                    asgType === 'report'
                      ? 'Es. Report riassuntivo della lezione'
                      : asgType === 'concept_map'
                        ? 'Es. Mappa concettuale sui concetti chiave'
                        : 'Es. Esercizi di consolidamento'
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Istruzioni / Traccia
                </label>
                <textarea
                  rows={3}
                  value={asgInstructions}
                  onChange={(e) => setAsgInstructions(e.target.value)}
                  placeholder="Spiega cosa devono consegnare gli alunni..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Timer / Deadline settings */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/70 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={asgHasDeadline}
                      onChange={(e) => setAsgHasDeadline(e.target.checked)}
                      className="rounded accent-indigo-600"
                    />
                    <Clock className="w-4 h-4 text-indigo-600" />
                    Attiva Timer / Scadenza
                  </label>
                </div>

                {asgHasDeadline && (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '+1 ora', h: 1 },
                        { label: '+3 ore', h: 3 },
                        { label: '+24 ore', h: 24 },
                        { label: '+3 giorni', h: 72 },
                        { label: '+7 giorni', h: 168 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setPresetHours(p.h)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="datetime-local"
                      value={asgDeadline}
                      onChange={(e) => setAsgDeadline(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />

                    <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={asgLock}
                        onChange={(e) => setAsgLock(e.target.checked)}
                        className="mt-0.5 rounded accent-rose-600"
                      />
                      <span>
                        <strong>Blocca consegne allo scadere</strong> (se disattivato, le consegne
                        oltre il timer saranno comunque accettate ma segnate come "In ritardo")
                      </span>
                    </label>
                  </>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewAssignment(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={creatingAsg}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {creatingAsg ? 'Creazione...' : 'Assegna incarico'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
