import React, { useEffect, useState } from 'react';
import {
  GraduationCap,
  BookOpen,
  Clock,
  Network,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  X,
  CheckCircle2,
  Sparkles,
  FileText,
  Award,
} from 'lucide-react';

const TEACHER_STEPS = [
  {
    icon: GraduationCap,
    accent: 'bg-indigo-600',
    badge: 'Area Docente • 1 di 5',
    title: 'Benvenuto su AulaHub!',
    description:
      'AulaHub ti permette di organizzare le lezioni per materia, assegnare report ed esercizi con timer e chiarire i dubbi degli alunni in un unico spazio.',
    tips: [
      'Usa la barra "Switch rapido" in alto per passare tra vista Docente e vista Alunno in qualsiasi momento.',
      'Dalla Dashboard hai subito sott’occhio tutte le scadenze attive e i dubbi aperti.',
    ],
  },
  {
    icon: BookOpen,
    accent: 'bg-emerald-600',
    badge: 'Materie & Argomenti • 2 di 5',
    title: 'Organizza Materie e Argomenti di lezione',
    description:
      'Nella colonna di sinistra trovi tutte le tue materie. Clicca "+ Nuova materia" per aggiungerne una, poi entra dentro per creare gli argomenti svolti a lezione.',
    tips: [
      'Ogni argomento include data della lezione, descrizione e appunti modificabili.',
      'I badge accanto alle materie ti avvisano subito se ci sono dubbi aperti.',
    ],
  },
  {
    icon: Clock,
    accent: 'bg-violet-600',
    badge: 'Timer & Consegne • 3 di 5',
    title: 'Assegna Report, Mappe ed Esercizi con Timer',
    description:
      'Dentro ogni argomento clicca "Assegna Report / Esercizio / Mappa". Puoi impostare un countdown live con preset rapidi (+1h, +24h, +3 giorni...) o data personalizzata.',
    tips: [
      'Scegli se bloccare automaticamente le consegne allo scadere del timer oppure accettarle marcandole "In ritardo".',
      'Puoi vedere in tempo reale quanti alunni hanno già consegnato.',
    ],
  },
  {
    icon: Network,
    accent: 'bg-amber-600',
    badge: 'Mappe Concettuali • 4 di 5',
    title: 'Disegna Mappe Concettuali interattive',
    description:
      'Nel tab "Mappa Concettuale" di ogni argomento puoi creare uno schema visivo di riferimento per la classe: aggiungi nodi, trascinali e collegali con frecce etichettate.',
    tips: [
      'Clicca su un nodo per cambiarne il testo o il colore.',
      'Usa "Collega nodi" per creare frecce con etichetta (es. "causa", "include") e "Ordina" per sistemare il layout.',
    ],
  },
  {
    icon: Award,
    accent: 'bg-rose-600',
    badge: 'Valutazione & Dubbi • 5 di 5',
    title: 'Valuta le consegne e chiarisci i dubbi',
    description:
      'Apri un incarico per leggere i report, visualizzare le mappe o scaricare gli allegati di ogni alunno e assegnare voto e feedback.',
    tips: [
      'Nel tab "Dubbi & Commenti" rispondi alle domande segnalate come "Non chiaro".',
      'Clicca "Segna chiarito" quando il dubbio è stato risolto.',
    ],
  },
];

const STUDENT_STEPS = [
  {
    icon: GraduationCap,
    accent: 'bg-emerald-600',
    badge: 'Area Alunno • 1 di 5',
    title: 'Benvenuto su AulaHub!',
    description:
      'Qui trovi tutti gli argomenti spiegati a lezione, i tuoi report da consegnare con timer, le mappe concettuali e uno spazio per chiedere chiarimenti al docente.',
    tips: [
      'La Dashboard ti mostra subito le prossime scadenze in ordine di urgenza.',
      'Puoi navigare le materie in qualsiasi momento dalla barra laterale a sinistra.',
    ],
  },
  {
    icon: BookOpen,
    accent: 'bg-indigo-600',
    badge: 'Studio & Appunti • 2 di 5',
    title: 'Consulta gli argomenti e gli appunti',
    description:
      'Seleziona una materia e apri un argomento per rivedere la sintesi della lezione e la mappa concettuale di riferimento preparata dal docente.',
    tips: [
      'Usa la barra di ricerca nella materia per ritrovare subito una lezione passata.',
      'Ogni argomento raccoglie appunti, incarichi, mappa e commenti in un solo posto.',
    ],
  },
  {
    icon: FileText,
    accent: 'bg-violet-600',
    badge: 'Report & Timer • 3 di 5',
    title: 'Deposita Report ed Esercizi entro la scadenza',
    description:
      'Nel tab "Incarichi & Timer" controlla il countdown live. Scrivi il tuo report o lo svolgimento degli esercizi e, se vuoi, allega un file (PDF, immagine, documento).',
    tips: [
      'Fai attenzione al badge del timer: se il docente ha attivato il blocco, allo scadere non potrai più consegnare.',
      'Una volta valutato, vedrai voto e commento del docente direttamente nella scheda.',
    ],
  },
  {
    icon: Network,
    accent: 'bg-amber-600',
    badge: 'Mappe Concettuali • 4 di 5',
    title: 'Costruisci Mappe Concettuali direttamente in app',
    description:
      'Quando il docente assegna una Mappa Concettuale, puoi crearla nell’editor interattivo aggiungendo nodi colorati e frecce, oppure caricare una foto/PDF della tua mappa.',
    tips: [
      'Trascina i nodi liberamente sulla lavagna e cliccali per modificarne testo e colore.',
      'Usa il pulsante "Collega nodi" per unire due concetti con una freccia.',
    ],
  },
  {
    icon: AlertCircle,
    accent: 'bg-rose-600',
    badge: 'Dubbi & Domande • 5 di 5',
    title: 'Qualcosa non è chiaro? Segnalalo!',
    description:
      'Nel tab "Dubbi & Commenti" di ogni argomento puoi scrivere una domanda attivando l’opzione "Segnala come argomento non chiaro".',
    tips: [
      'Il tuo dubbio apparirà subito in evidenza nella dashboard del docente.',
      'Quando il docente risponderà, riceverai il chiarimento direttamente nel thread.',
    ],
  },
];

export default function TutorialModal({ role, onClose }) {
  const steps = role === 'teacher' ? TEACHER_STEPS : STUDENT_STEPS;
  const [index, setIndex] = useState(0);

  const current = steps[index];
  const Icon = current.icon;
  const isFirst = index === 0;
  const isLast = index === steps.length - 1;

  useEffect(() => {
    setIndex(0);
  }, [role]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        if (isLast) onClose();
        else setIndex((i) => Math.min(steps.length - 1, i + 1));
      }
      if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isLast, onClose, steps.length]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top visual banner */}
        <div className={`${current.accent} px-6 pt-6 pb-8 text-white relative transition-colors duration-300`}>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
            title="Chiudi tutorial"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/20 backdrop-blur-xs px-2.5 py-1 rounded-full mb-4">
            <Sparkles className="w-3 h-3" />
            {current.badge}
          </div>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 shadow-inner">
              <Icon className="w-7 h-7 text-white" />
            </div>
            <h2 className="text-xl font-extrabold leading-snug tracking-tight">
              {current.title}
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">{current.description}</p>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-2.5">
            {current.tips.map((tip, i) => (
              <div key={i} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{tip}</span>
              </div>
            ))}
          </div>

          {/* Progress dots */}
          <div className="flex items-center justify-center gap-1.5 pt-1">
            {steps.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  i === index ? 'w-7 bg-indigo-600' : 'w-2 bg-slate-200 hover:bg-slate-300'
                }`}
                aria-label={`Vai allo step ${i + 1}`}
              />
            ))}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-semibold text-slate-400 hover:text-slate-600 px-2 py-1.5 cursor-pointer"
            >
              Salta tutorial
            </button>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={() => setIndex((i) => i - 1)}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Indietro
                </button>
              )}

              {isLast ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition shadow-xs cursor-pointer"
                >
                  Inizia subito!
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIndex((i) => i + 1)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition shadow-xs cursor-pointer"
                >
                  Avanti
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
