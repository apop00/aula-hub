import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  Reply,
  Send,
  Trash2,
  Paperclip,
  X,
  ExternalLink,
} from 'lucide-react';
import { api } from '../api';

function AttachmentPreview({ filePath, fileName }) {
  if (!filePath) return null;
  const isImage = /\.(png|jpe?g|gif|webp)$/i.test(filePath);
  return (
    <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 inline-flex flex-col gap-2 max-w-md">
      <a
        href={filePath}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline break-all"
      >
        <Paperclip className="w-3.5 h-3.5 shrink-0" />
        <span>{fileName || 'Allegato'}</span>
        <ExternalLink className="w-3 h-3 shrink-0" />
      </a>
      {isImage && (
        <a href={filePath} target="_blank" rel="noreferrer">
          <img
            src={filePath}
            alt={fileName || 'Immagine allegata'}
            className="max-h-52 rounded-lg border border-slate-200 object-contain bg-white"
          />
        </a>
      )}
    </div>
  );
}

export default function CommentsSection({ topicId, user, comments, onUpdated }) {
  const [content, setContent] = useState('');
  const [file, setFile] = useState(null);
  const [isUnclear, setIsUnclear] = useState(user.role === 'student');
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyFile, setReplyFile] = useState(null);
  const [sending, setSending] = useState(false);

  const isTeacher = user.role === 'teacher';

  const topLevel = comments.filter((c) => !c.parent_id);
  const repliesByParent = comments.reduce((acc, c) => {
    if (c.parent_id) {
      acc[c.parent_id] = acc[c.parent_id] || [];
      acc[c.parent_id].push(c);
    }
    return acc;
  }, {});

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim() && !file) return;
    setSending(true);
    try {
      const fd = new FormData();
      fd.append('content', content.trim());
      fd.append('is_unclear_flag', isTeacher ? 'false' : String(isUnclear));
      if (file) fd.append('file', file);
      await api.addComment(topicId, fd);
      setContent('');
      setFile(null);
      onUpdated();
    } catch (err) {
      alert(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleReply = async (e, parentId) => {
    e.preventDefault();
    if (!replyText.trim() && !replyFile) return;
    setSending(true);
    try {
      const fd = new FormData();
      fd.append('content', replyText.trim());
      fd.append('is_unclear_flag', 'false');
      fd.append('parent_id', String(parentId));
      if (replyFile) fd.append('file', replyFile);
      await api.addComment(topicId, fd);
      setReplyText('');
      setReplyFile(null);
      setReplyingTo(null);
      onUpdated();
    } catch (err) {
      alert(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleToggleResolve = async (commentId) => {
    try {
      await api.toggleResolveComment(commentId);
      onUpdated();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (commentId) => {
    if (!window.confirm('Eliminare questo commento?')) return;
    try {
      await api.deleteComment(commentId);
      onUpdated();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      {/* New Comment Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
      >
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            isTeacher
              ? 'Scrivi un chiarimento o una nota per la classe (puoi anche allegare uno schema o PDF)...'
              : 'Hai un dubbio su questo argomento? Scrivi qui cosa non ti è chiaro o allega una foto dell’esercizio...'
          }
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
        />

        {file && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700">
            <Paperclip className="w-3.5 h-3.5" />
            <span className="truncate max-w-xs">{file.name}</span>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="p-0.5 rounded hover:bg-indigo-100 text-indigo-500 hover:text-indigo-800 cursor-pointer"
              title="Rimuovi allegato"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {!isTeacher && (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isUnclear}
                  onChange={(e) => setIsUnclear(e.target.checked)}
                  className="rounded accent-amber-600"
                />
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                Segnala come argomento non chiaro
              </label>
            )}

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer">
              <Paperclip className="w-3.5 h-3.5 text-slate-500" />
              Allega file
              <input
                type="file"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={sending || (!content.trim() && !file)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Invia
          </button>
        </div>
      </form>

      {/* Comments List */}
      <div className="space-y-3">
        {topLevel.map((c) => {
          const isUnclearOpen = Boolean(c.is_unclear_flag) && !c.is_resolved;
          const isUnclearResolved = Boolean(c.is_unclear_flag) && Boolean(c.is_resolved);
          const replies = repliesByParent[c.id] || [];

          return (
            <div
              key={c.id}
              className={`rounded-2xl border p-4 transition ${
                isUnclearOpen
                  ? 'bg-amber-50/40 border-amber-200'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: c.avatar_color || '#4F46E5' }}
                  >
                    {c.author_name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{c.author_name}</span>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                          c.author_role === 'teacher'
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {c.author_role === 'teacher' ? 'Docente' : 'Alunno'}
                      </span>
                      {isUnclearOpen && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                          <AlertCircle className="w-3 h-3" />
                          Non chiaro
                        </span>
                      )}
                      {isUnclearResolved && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Chiarito
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(c.created_at + 'Z').toLocaleString('it-IT', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {isTeacher && Boolean(c.is_unclear_flag) && (
                    <button
                      type="button"
                      onClick={() => handleToggleResolve(c.id)}
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                        c.is_resolved
                          ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          : 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {c.is_resolved ? 'Riapri dubbio' : 'Segna chiarito'}
                    </button>
                  )}
                  {(isTeacher || c.user_id === user.id) && (
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      title="Elimina"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="pl-10">
                {c.content && (
                  <p className="mt-3 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {c.content}
                  </p>
                )}
                <AttachmentPreview filePath={c.file_path} fileName={c.file_name} />
              </div>

              <div className="mt-2.5 pl-10">
                <button
                  type="button"
                  onClick={() => {
                    setReplyingTo(replyingTo === c.id ? null : c.id);
                    setReplyText('');
                    setReplyFile(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  <Reply className="w-3.5 h-3.5" />
                  Rispondi
                </button>
              </div>

              {/* Nested replies */}
              {replies.length > 0 && (
                <div className="mt-3 ml-10 pl-4 border-l-2 border-slate-200 space-y-2.5">
                  {replies.map((r) => (
                    <div key={r.id} className="bg-slate-50 rounded-xl p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{r.author_name}</span>
                          {r.author_role === 'teacher' && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                              Docente
                            </span>
                          )}
                        </div>
                        {(isTeacher || r.user_id === user.id) && (
                          <button
                            type="button"
                            onClick={() => handleDelete(r.id)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {r.content && (
                        <p className="text-xs text-slate-700 mt-1 whitespace-pre-wrap leading-relaxed">
                          {r.content}
                        </p>
                      )}
                      <AttachmentPreview filePath={r.file_path} fileName={r.file_name} />
                    </div>
                  ))}
                </div>
              )}

              {/* Reply box */}
              {replyingTo === c.id && (
                <form
                  onSubmit={(e) => handleReply(e, c.id)}
                  className="mt-3 ml-10 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      autoFocus
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Scrivi una risposta..."
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                    />
                    <label
                      className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer transition"
                      title="Allega un file alla risposta"
                    >
                      <Paperclip className="w-4 h-4" />
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={sending || (!replyText.trim() && !replyFile)}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                    >
                      Invia
                    </button>
                  </div>
                  {replyFile && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] font-semibold text-indigo-700">
                      <Paperclip className="w-3 h-3" />
                      <span className="truncate max-w-xs">{replyFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setReplyFile(null)}
                        className="text-indigo-500 hover:text-indigo-800 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </form>
              )}
            </div>
          );
        })}

        {topLevel.length === 0 && (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-400 text-sm">
            <MessageSquare className="w-6 h-6 mx-auto mb-2 text-slate-300" />
            Nessun commento o dubbio ancora. Se qualcosa non è chiaro, scrivilo qui!
          </div>
        )}
      </div>
    </div>
  );
}
