import React, { useEffect, useState } from 'react';
import {
  Upload,
  FileCheck2,
  Paperclip,
  CheckCircle2,
  Clock,
  Lock,
  AlertTriangle,
  Award,
  Send,
  ExternalLink,
} from 'lucide-react';
import { api } from '../api';
import CountdownTimer, { formatDeadline } from './CountdownTimer';
import ConceptMapEditor from './ConceptMapEditor';

export default function SubmissionPanel({ assignment, user, onUpdated }) {
  const isTeacher = user.role === 'teacher';

  if (isTeacher) {
    return <TeacherSubmissionsView assignment={assignment} onUpdated={onUpdated} />;
  }
  return <StudentSubmissionView assignment={assignment} onUpdated={onUpdated} />;
}

function StudentSubmissionView({ assignment, onUpdated }) {
  const existing = assignment.my_submission;
  const [content, setContent] = useState(existing?.content || '');
  const [mapData, setMapData] = useState(() => {
    if (existing?.concept_map_json) {
      try {
        return JSON.parse(existing.concept_map_json);
      } catch {
        return null;
      }
    }
    return null;
  });
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setContent(existing?.content || '');
    setFile(null);
    setError('');
    setSavedNotice('');
    if (existing?.concept_map_json) {
      try {
        setMapData(JSON.parse(existing.concept_map_json));
      } catch {
        setMapData(null);
      }
    } else {
      setMapData(null);
    }
  }, [assignment.id, existing?.updated_at]);

  const isExpired = assignment.deadline_at
    ? Date.now() > new Date(assignment.deadline_at).getTime()
    : false;
  const isLocked = isExpired && Boolean(assignment.lock_after_deadline);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSavedNotice('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('content', content);
      if (assignment.type === 'concept_map' && mapData) {
        fd.append('concept_map_json', JSON.stringify(mapData));
      }
      if (file) {
        fd.append('file', file);
      }
      await api.submitAssignment(assignment.id, fd);
      setSavedNotice('Consegna salvata con successo!');
      setFile(null);
      onUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header info */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="text-xs text-slate-500">
          Scadenza: <span className="font-semibold text-slate-700">{formatDeadline(assignment.deadline_at)}</span>
        </div>
        <CountdownTimer
          deadlineAt={assignment.deadline_at}
          lockAfterDeadline={Boolean(assignment.lock_after_deadline)}
          submitted={Boolean(existing)}
        />
      </div>

      {/* Instructions */}
      {assignment.instructions && (
        <div className="bg-slate-50 rounded-xl p-3.5 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed border border-slate-100">
          {assignment.instructions}
        </div>
      )}

      {/* Teacher grade & feedback if present */}
      {existing && (existing.grade || existing.teacher_feedback) && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
          <Award className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Valutazione Docente
              </span>
              {existing.grade && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold">
                  {existing.grade}
                </span>
              )}
            </div>
            {existing.teacher_feedback && (
              <p className="text-sm text-emerald-900 mt-1">{existing.teacher_feedback}</p>
            )}
          </div>
        </div>
      )}

      {isLocked && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-semibold text-rose-700 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          Il tempo è scaduto e il docente ha bloccato nuove consegne o modifiche per questo incarico.
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}
      {savedNotice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          {savedNotice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {assignment.type === 'concept_map' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Costruisci la tua mappa concettuale interattiva
            </label>
            <ConceptMapEditor
              initialData={mapData}
              onChange={setMapData}
              readOnly={isLocked}
              height={380}
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            {assignment.type === 'report'
              ? 'Testo del tuo Report'
              : assignment.type === 'exercise'
                ? 'Svolgimento degli esercizi'
                : 'Note di accompagnamento (opzionale)'}
          </label>
          <textarea
            rows={assignment.type === 'concept_map' ? 3 : 6}
            disabled={isLocked}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={
              assignment.type === 'report'
                ? 'Scrivi qui il tuo report sull\'argomento...'
                : assignment.type === 'exercise'
                  ? 'Scrivi qui le soluzioni agli esercizi...'
                  : 'Aggiungi eventuali spiegazioni alla tua mappa...'
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
          />
        </div>

        {/* File attachment */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <Paperclip className="w-4 h-4 text-slate-400 shrink-0" />
            <div className="text-xs min-w-0">
              {file ? (
                <span className="font-semibold text-indigo-700 truncate block">
                  Nuovo file selezionato: {file.name}
                </span>
              ) : existing?.file_name ? (
                <a
                  href={existing.file_path}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
                >
                  Allegato attuale: {existing.file_name}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <span className="text-slate-500">
                  Allega un file opzionale (PDF, immagine, documento, max 15MB)
                </span>
              )}
            </div>
          </div>

          {!isLocked && (
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              Scegli file
              <input
                type="file"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          )}
        </div>

        {!isLocked && (
          <div className="flex items-center justify-between pt-1">
            {existing ? (
              <span className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-emerald-600" />
                Consegnato il{' '}
                {new Date(existing.updated_at + 'Z').toLocaleString('it-IT', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                {existing.is_late ? (
                  <span className="text-amber-700 font-semibold">(In ritardo)</span>
                ) : null}
              </span>
            ) : (
              <span className="text-xs text-slate-400">Non ancora consegnato</span>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting
                ? 'Invio in corso...'
                : existing
                  ? 'Aggiorna consegna'
                  : 'Deposita consegna'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

function TeacherSubmissionsView({ assignment, onUpdated }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [grade, setGrade] = useState('');
  const [feedback, setFeedback] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  const load = () => {
    setLoading(true);
    api
      .getSubmissions(assignment.id)
      .then((res) => {
        setRows(res.rows);
        if (!selectedStudentId && res.rows.length > 0) {
          const firstWithSub = res.rows.find((r) => r.submission) || res.rows[0];
          setSelectedStudentId(firstWithSub.student.id);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setSelectedStudentId(null);
    load();
  }, [assignment.id]);

  const activeRow = rows.find((r) => r.student.id === selectedStudentId) || null;

  useEffect(() => {
    if (activeRow?.submission) {
      setGrade(activeRow.submission.grade || '');
      setFeedback(activeRow.submission.teacher_feedback || '');
    } else {
      setGrade('');
      setFeedback('');
    }
  }, [selectedStudentId, activeRow?.submission?.id]);

  const handleSaveGrade = async (e) => {
    e.preventDefault();
    if (!activeRow?.submission) return;
    setSavingGrade(true);
    try {
      await api.gradeSubmission(activeRow.submission.id, {
        grade,
        teacher_feedback: feedback,
      });
      load();
      onUpdated();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingGrade(false);
    }
  };

  if (loading) {
    return <div className="py-6 text-xs text-slate-400">Caricamento consegne degli alunni...</div>;
  }

  const submittedCount = rows.filter((r) => r.submission).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="text-xs text-slate-500">
          Scadenza:{' '}
          <span className="font-semibold text-slate-700">{formatDeadline(assignment.deadline_at)}</span>
          {' • '}
          <span className="font-semibold text-indigo-700">
            {submittedCount}/{rows.length} alunni hanno consegnato
          </span>
        </div>
        <CountdownTimer
          deadlineAt={assignment.deadline_at}
          lockAfterDeadline={Boolean(assignment.lock_after_deadline)}
          compact
        />
      </div>

      {assignment.instructions && (
        <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 whitespace-pre-wrap border border-slate-100">
          <span className="font-bold text-slate-700 block mb-1">Traccia assegnata:</span>
          {assignment.instructions}
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-4">
        {/* Students List */}
        <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 bg-white">
          <div className="px-3 py-2 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Alunni ({rows.length})
          </div>
          {rows.map(({ student, submission }) => {
            const isSelected = student.id === selectedStudentId;
            return (
              <button
                key={student.id}
                type="button"
                onClick={() => setSelectedStudentId(student.id)}
                className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                  isSelected ? 'bg-indigo-50/80' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: student.avatar_color }}
                  >
                    {student.name.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {student.name}
                    </div>
                    <div className="text-[10px]">
                      {submission ? (
                        submission.is_late ? (
                          <span className="text-amber-700 font-semibold">Consegnato in ritardo</span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">Consegnato</span>
                        )
                      ) : (
                        <span className="text-slate-400">Non consegnato</span>
                      )}
                    </div>
                  </div>
                </div>
                {submission?.grade && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0">
                    {submission.grade}
                  </span>
                )}
              </button>
            );
          })}
          {rows.length === 0 && (
            <div className="p-4 text-xs text-slate-400 text-center">
              Nessun alunno registrato.
            </div>
          )}
        </div>

        {/* Selected Student Submission Detail */}
        <div className="md:col-span-2 border border-slate-200 rounded-xl p-4 bg-white">
          {!activeRow ? (
            <div className="text-xs text-slate-400 py-8 text-center">
              Seleziona un alunno per visualizzare la consegna.
            </div>
          ) : !activeRow.submission ? (
            <div className="py-10 text-center space-y-1">
              <Clock className="w-7 h-7 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-slate-700">
                {activeRow.student.name} non ha ancora consegnato.
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div>
                  <div className="text-sm font-bold text-slate-900">{activeRow.student.name}</div>
                  <div className="text-[11px] text-slate-400">
                    Depositato il{' '}
                    {new Date(activeRow.submission.updated_at + 'Z').toLocaleString('it-IT')}
                  </div>
                </div>
                {activeRow.submission.is_late ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    In ritardo
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Puntuale
                  </span>
                )}
              </div>

              {activeRow.submission.concept_map_data && (
                <div>
                  <div className="text-xs font-semibold text-slate-600 mb-1.5">
                    Mappa concettuale consegnata:
                  </div>
                  <ConceptMapEditor
                    initialData={activeRow.submission.concept_map_data}
                    readOnly
                    height={320}
                  />
                </div>
              )}

              {activeRow.submission.content && (
                <div className="bg-slate-50 rounded-xl p-3.5 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed border border-slate-100">
                  {activeRow.submission.content}
                </div>
              )}

              {activeRow.submission.file_path && (
                <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-2">
                  <a
                    href={activeRow.submission.file_path}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    Apri allegato: {activeRow.submission.file_name}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  {/\.(png|jpe?g|gif|webp)$/i.test(activeRow.submission.file_path) && (
                    <img
                      src={activeRow.submission.file_path}
                      alt="Allegato alunno"
                      className="max-h-56 rounded-lg border border-slate-200"
                    />
                  )}
                </div>
              )}

              {/* Grading Form */}
              <form
                onSubmit={handleSaveGrade}
                className="pt-3 border-t border-slate-100 space-y-3"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Valutazione & Feedback
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Voto (es. 8.5/10)
                    </label>
                    <input
                      type="text"
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      placeholder={`es. 9/${assignment.max_score || 10}`}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Commento per l'alunno
                    </label>
                    <input
                      type="text"
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Ottimo lavoro, approfondisci il punto 2..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingGrade}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {savingGrade ? 'Salvataggio...' : 'Salva valutazione'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
