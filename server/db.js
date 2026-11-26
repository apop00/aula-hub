const path = require('path');
const fs = require('fs');
const { hashPassword } = require('./auth');

const isPg = Boolean(process.env.DATABASE_URL);

let sqliteDb = null;
let pgPool = null;

if (isPg) {
  const { Pool } = require('pg');
  pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
  });
} else {
  const Database = require('better-sqlite3');
  const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : __dirname;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  sqliteDb = new Database(path.join(DATA_DIR, 'aulahub.db'));
  sqliteDb.pragma('journal_mode = WAL');
  sqliteDb.pragma('foreign_keys = ON');
}

function toPgSql(sql) {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

async function get(sql, params = []) {
  if (isPg) {
    const res = await pgPool.query(toPgSql(sql), params);
    return res.rows[0] || undefined;
  }
  return sqliteDb.prepare(sql).get(...params);
}

async function all(sql, params = []) {
  if (isPg) {
    const res = await pgPool.query(toPgSql(sql), params);
    return res.rows;
  }
  return sqliteDb.prepare(sql).all(...params);
}

async function run(sql, params = []) {
  if (isPg) {
    let pgSql = toPgSql(sql);
    const trimmed = pgSql.trim();
    const isInsert = /^INSERT\s+INTO/i.test(trimmed);
    const hasReturning = /\bRETURNING\b/i.test(trimmed);
    if (isInsert && !hasReturning) {
      pgSql = `${trimmed} RETURNING id`;
    }
    const res = await pgPool.query(pgSql, params);
    return {
      lastInsertRowid: res.rows?.[0]?.id ?? null,
      changes: res.rowCount ?? 0,
    };
  }
  const info = sqliteDb.prepare(sql).run(...params);
  return {
    lastInsertRowid: Number(info.lastInsertRowid),
    changes: info.changes,
  };
}

async function initDb() {
  const pk = isPg ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const blobType = isPg ? 'BYTEA' : 'BLOB';

  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id ${pk},
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('teacher', 'student')),
      avatar_color TEXT DEFAULT '#4F46E5',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS subjects (
      id ${pk},
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      color TEXT DEFAULT '#4F46E5',
      icon TEXT DEFAULT 'book',
      teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS topics (
      id ${pk},
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      lesson_date TEXT NOT NULL,
      summary_notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS topic_maps (
      id ${pk},
      topic_id INTEGER UNIQUE NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      title TEXT DEFAULT 'Mappa concettuale',
      map_json TEXT NOT NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS assignments (
      id ${pk},
      topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('report', 'concept_map', 'exercise')),
      title TEXT NOT NULL,
      instructions TEXT DEFAULT '',
      deadline_at TEXT,
      lock_after_deadline INTEGER DEFAULT 0,
      max_score INTEGER DEFAULT 10,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS submissions (
      id ${pk},
      assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT DEFAULT '',
      concept_map_json TEXT,
      file_path TEXT,
      file_name TEXT,
      submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
      is_late INTEGER DEFAULT 0,
      grade TEXT,
      teacher_feedback TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(assignment_id, student_id)
    )`,
    `CREATE TABLE IF NOT EXISTS comments (
      id ${pk},
      topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      is_unclear_flag INTEGER DEFAULT 0,
      is_resolved INTEGER DEFAULT 0,
      parent_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
      file_path TEXT,
      file_name TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS files (
      id ${pk},
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      data ${blobType} NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
  ];

  for (const stmt of statements) {
    if (isPg) {
      await pgPool.query(stmt);
    } else {
      sqliteDb.exec(stmt);
    }
  }

  // Safe migration for existing local SQLite databases
  if (!isPg) {
    const commentCols = sqliteDb
      .prepare('PRAGMA table_info(comments)')
      .all()
      .map((c) => c.name);
    if (!commentCols.includes('file_path')) {
      sqliteDb.exec('ALTER TABLE comments ADD COLUMN file_path TEXT');
    }
    if (!commentCols.includes('file_name')) {
      sqliteDb.exec('ALTER TABLE comments ADD COLUMN file_name TEXT');
    }
  }

  // Seed demo data only if DB is empty and SEED_DEMO is not explicitly disabled
  if (process.env.SEED_DEMO !== 'false') {
    await seedIfEmpty();
  }
}

async function seedIfEmpty() {
  const row = await get('SELECT COUNT(*) as c FROM users');
  if (Number(row?.c || 0) > 0) return;

  const teacherId = (
    await run(
      'INSERT INTO users (name, email, password_hash, role, avatar_color) VALUES (?, ?, ?, ?, ?)',
      ['Prof. Marco Rossi', 'docente@aulahub.it', hashPassword('demo1234'), 'teacher', '#4F46E5']
    )
  ).lastInsertRowid;

  const student1Id = (
    await run(
      'INSERT INTO users (name, email, password_hash, role, avatar_color) VALUES (?, ?, ?, ?, ?)',
      ['Giulia Bianchi', 'giulia@aulahub.it', hashPassword('demo1234'), 'student', '#059669']
    )
  ).lastInsertRowid;

  const student2Id = (
    await run(
      'INSERT INTO users (name, email, password_hash, role, avatar_color) VALUES (?, ?, ?, ?, ?)',
      ['Luca Verdi', 'luca@aulahub.it', hashPassword('demo1234'), 'student', '#D97706']
    )
  ).lastInsertRowid;

  const infId = (
    await run(
      'INSERT INTO subjects (name, description, color, icon, teacher_id) VALUES (?, ?, ?, ?, ?)',
      [
        'Informatica',
        'Algoritmi, strutture dati e fondamenti dello sviluppo web moderno.',
        '#4F46E5',
        'cpu',
        teacherId,
      ]
    )
  ).lastInsertRowid;

  const stoId = (
    await run(
      'INSERT INTO subjects (name, description, color, icon, teacher_id) VALUES (?, ?, ?, ?, ?)',
      [
        'Storia Contemporanea',
        'Eventi, trasformazioni sociali e geopolitica dal XX secolo ad oggi.',
        '#D97706',
        'book',
        teacherId,
      ]
    )
  ).lastInsertRowid;

  const sciId = (
    await run(
      'INSERT INTO subjects (name, description, color, icon, teacher_id) VALUES (?, ?, ?, ?, ?)',
      [
        'Scienze Naturali',
        'Biologia cellulare, genetica e meccanismi energetici degli organismi.',
        '#059669',
        'flask',
        teacherId,
      ]
    )
  ).lastInsertRowid;

  const today = new Date();
  const fmtDate = (offsetDays) =>
    new Date(today.getTime() + offsetDays * 86400000).toISOString().slice(0, 10);
  const fmtIso = (offsetHours) =>
    new Date(today.getTime() + offsetHours * 3600000).toISOString();

  const topic1Id = (
    await run(
      'INSERT INTO topics (subject_id, title, description, lesson_date, summary_notes) VALUES (?, ?, ?, ?, ?)',
      [
        infId,
        'Ricorsione e Algoritmi Divide et Impera',
        'Come scomporre problemi complessi in sottoproblemi più semplici tramite chiamate ricorsive.',
        fmtDate(-2),
        'Punti chiave trattati a lezione:\n• Caso base (condizione di terminazione) e passo ricorsivo\n• Stack di chiamate in memoria\n• Esempi: Fattoriale, Fibonacci, Ricerca Binaria e Merge Sort\n• Complessità temporale O(n log n) del Merge Sort',
      ]
    )
  ).lastInsertRowid;

  const topic2Id = (
    await run(
      'INSERT INTO topics (subject_id, title, description, lesson_date, summary_notes) VALUES (?, ?, ?, ?, ?)',
      [
        infId,
        'Database Relazionali e Query SQL',
        'Progettazione di tabelle, chiavi primarie/esterne e operazioni JOIN.',
        fmtDate(0),
        'Punti chiave trattati a lezione:\n• Modello Entità-Relazione (ER)\n• Chiavi primarie (PK) e chiavi esterne (FK)\n• SELECT, WHERE, GROUP BY e INNER/LEFT JOIN',
      ]
    )
  ).lastInsertRowid;

  const topic3Id = (
    await run(
      'INSERT INTO topics (subject_id, title, description, lesson_date, summary_notes) VALUES (?, ?, ?, ?, ?)',
      [
        stoId,
        'La Rivoluzione Industriale e il Mondo Moderno',
        'Dalla macchina a vapore alla catena di montaggio: impatti economici e sociali.',
        fmtDate(-4),
        "Punti chiave trattati a lezione:\n• Prima rivoluzione industriale (Inghilterra, fine '700): carbone e vapore\n• Seconda rivoluzione industriale (fine '800): elettricità, petrolio, acciaio\n• Urbanizzazione e nascita della questione sociale",
      ]
    )
  ).lastInsertRowid;

  const topic4Id = (
    await run(
      'INSERT INTO topics (subject_id, title, description, lesson_date, summary_notes) VALUES (?, ?, ?, ?, ?)',
      [
        sciId,
        'La Fotosintesi Clorofilliana',
        'Fase luminosa e ciclo di Calvin nelle cellule vegetali.',
        fmtDate(-1),
        'Punti chiave trattati a lezione:\n• Cloroplasti: tilacoidi e stroma\n• Fase luce-dipendente: produzione di ATP, NADPH e O2\n• Fase oscura (Ciclo di Calvin): fissazione della CO2 in glucosio',
      ]
    )
  ).lastInsertRowid;

  const sampleMap = {
    nodes: [
      { id: 'n1', label: 'Ricorsione', x: 310, y: 40, color: '#4F46E5' },
      { id: 'n2', label: 'Caso Base', x: 110, y: 170, color: '#059669' },
      { id: 'n3', label: 'Passo Ricorsivo', x: 310, y: 170, color: '#D97706' },
      { id: 'n4', label: 'Divide et Impera', x: 520, y: 170, color: '#7C3AED' },
      { id: 'n5', label: 'Merge Sort O(n log n)', x: 520, y: 300, color: '#E11D48' },
    ],
    edges: [
      { id: 'e1', from: 'n1', to: 'n2', label: 'termina con' },
      { id: 'e2', from: 'n1', to: 'n3', label: 'richiama se stessa' },
      { id: 'e3', from: 'n1', to: 'n4', label: 'abilita' },
      { id: 'e4', from: 'n4', to: 'n5', label: 'esempio' },
    ],
  };

  await run(
    'INSERT INTO topic_maps (topic_id, title, map_json, updated_by) VALUES (?, ?, ?, ?)',
    [topic1Id, 'Schema della Ricorsione', JSON.stringify(sampleMap), teacherId]
  );

  const asg1 = (
    await run(
      'INSERT INTO assignments (topic_id, type, title, instructions, deadline_at, lock_after_deadline, max_score) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        topic1Id,
        'report',
        'Report: Confronto tra Iterazione e Ricorsione',
        'Scrivi un breve report (200-350 parole) spiegando quando conviene usare la ricorsione rispetto a un ciclo for/while, citando lo stack di memoria e un esempio pratico.',
        fmtIso(5),
        0,
        10,
      ]
    )
  ).lastInsertRowid;

  const asg2 = (
    await run(
      'INSERT INTO assignments (topic_id, type, title, instructions, deadline_at, lock_after_deadline, max_score) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        topic1Id,
        'exercise',
        'Esercizi pratici su Ricorsione',
        '1. Scrivi la funzione ricorsiva per calcolare la somma dei primi N numeri naturali.\n2. Traccia le chiamate di fibonacci(4) passo dopo passo.\n3. Qual è il caso base della ricerca binaria?',
        fmtIso(48),
        1,
        10,
      ]
    )
  ).lastInsertRowid;

  await run(
    'INSERT INTO assignments (topic_id, type, title, instructions, deadline_at, lock_after_deadline, max_score) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      topic2Id,
      'concept_map',
      'Mappa Concettuale: Relazioni SQL',
      "Costruisci una mappa concettuale che colleghi Tabelle, Chiave Primaria, Chiave Esterna, Relazione 1:N e INNER JOIN. Puoi usare l'editor integrato o caricare un'immagine.",
      fmtIso(72),
      0,
      10,
    ]
  );

  await run(
    'INSERT INTO assignments (topic_id, type, title, instructions, deadline_at, lock_after_deadline, max_score) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      topic3Id,
      'report',
      'Report: Impatto sociale delle fabbriche',
      'Analizza i principali cambiamenti nelle condizioni di vita degli operai durante la Prima Rivoluzione Industriale.',
      fmtIso(-12),
      0,
      10,
    ]
  );

  await run(
    'INSERT INTO assignments (topic_id, type, title, instructions, deadline_at, lock_after_deadline, max_score) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      topic4Id,
      'concept_map',
      'Mappa Concettuale della Fotosintesi',
      'Collega luce solare, cloroplasti, fase luminosa, ciclo di Calvin, CO2, acqua, ossigeno e glucosio.',
      fmtIso(26),
      0,
      10,
    ]
  );

  await run(
    'INSERT INTO submissions (assignment_id, student_id, content, is_late, grade, teacher_feedback) VALUES (?, ?, ?, 0, ?, ?)',
    [
      asg1,
      student1Id,
      "La ricorsione è particolarmente utile quando il problema ha una struttura naturalmente gerarchica o ad albero (come la visita di directory o il Merge Sort). L'iterazione invece consuma meno memoria perché non accumula frame sullo stack di chiamata.\n\nIn conclusione, conviene usare la ricorsione per chiarezza su strutture ricorsive, facendo attenzione a definire sempre il caso base per evitare Stack Overflow.",
      '9/10',
      'Ottima sintesi Giulia! Chiaro il riferimento allo stack di memoria.',
    ]
  );

  await run(
    'INSERT INTO submissions (assignment_id, student_id, content, is_late) VALUES (?, ?, ?, 0)',
    [
      asg2,
      student2Id,
      "1) function somma(n) { if (n <= 0) return 0; return n + somma(n - 1); }\n2) fib(4) -> fib(3) + fib(2) -> (fib(2)+fib(1)) + (fib(1)+fib(0)) = 3.\n3) Quando l'indice sinistro supera il destro (elemento non trovato) o quando l'elemento centrale coincide con il target.",
    ]
  );

  const c1 = (
    await run(
      'INSERT INTO comments (topic_id, user_id, content, is_unclear_flag, is_resolved, parent_id) VALUES (?, ?, ?, ?, ?, ?)',
      [
        topic1Id,
        student2Id,
        'Prof, non mi è ancora chiarissimo perché la complessità del Merge Sort è O(n log n) e non O(n²). Potremmo rivederlo brevemente?',
        1,
        0,
        null,
      ]
    )
  ).lastInsertRowid;

  await run(
    'INSERT INTO comments (topic_id, user_id, content, is_unclear_flag, is_resolved, parent_id) VALUES (?, ?, ?, ?, ?, ?)',
    [
      topic1Id,
      teacherId,
      "Ottima domanda Luca! Perché dividiamo l'array a metà log₂(n) volte (altezza dell'albero) e a ogni livello fondiamo tutti gli n elementi. Domani lo disegniamo alla lavagna!",
      0,
      0,
      c1,
    ]
  );

  await run(
    'INSERT INTO comments (topic_id, user_id, content, is_unclear_flag, is_resolved, parent_id) VALUES (?, ?, ?, ?, ?, ?)',
    [
      topic4Id,
      student1Id,
      "Nella fase oscura (Ciclo di Calvin) serve comunque l'ATP prodotto nella fase luminosa, giusto?",
      1,
      0,
      null,
    ]
  );
}

module.exports = {
  initDb,
  get,
  all,
  run,
  isPg,
};
