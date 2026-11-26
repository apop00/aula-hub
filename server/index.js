const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { initDb, get, all, run, isPg } = require('./db');
const {
  hashPassword,
  verifyPassword,
  signToken,
  authMiddleware,
  requireTeacher,
} = require('./auth');

const app = express();
const PORT = process.env.PORT || 3001;
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : __dirname;
const DEMO_SWITCH_ENABLED = process.env.ENABLE_DEMO_SWITCH !== 'false';
const ALLOW_PUBLIC_REGISTER = process.env.ALLOW_PUBLIC_REGISTER !== 'false';

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Legacy local uploads folder support
const uploadsDir = path.join(DATA_DIR, 'uploads');
if (fs.existsSync(uploadsDir)) {
  app.use('/uploads', express.static(uploadsDir));
}

// Memory storage -> persisted directly in DB (works on Render Free + Neon/Supabase Postgres!)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function saveUploadedFile(file) {
  if (!file) return { filePath: null, fileName: null };
  const info = await run(
    'INSERT INTO files (filename, mime_type, data) VALUES (?, ?, ?)',
    [file.originalname, file.mimetype || 'application/octet-stream', file.buffer]
  );
  return {
    filePath: `/api/files/${info.lastInsertRowid}/${encodeURIComponent(file.originalname)}`,
    fileName: file.originalname,
  };
}

// ---------------- FILES ----------------

app.get(
  ['/api/files/:id', '/api/files/:id/:name'],
  wrap(async (req, res) => {
    const file = await get('SELECT filename, mime_type, data FROM files WHERE id = ?', [
      req.params.id,
    ]);
    if (!file) return res.status(404).json({ error: 'File non trovato' });
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(file.filename)}"`
    );
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(Buffer.from(file.data));
  })
);

// ---------------- CONFIG & AUTH ----------------

app.get('/api/config', (_req, res) => {
  res.json({
    demoSwitchEnabled: DEMO_SWITCH_ENABLED,
    allowPublicRegister: ALLOW_PUBLIC_REGISTER,
    database: isPg ? 'postgres' : 'sqlite',
  });
});

app.get(
  '/api/auth/demo-users',
  wrap(async (_req, res) => {
    if (!DEMO_SWITCH_ENABLED) return res.json([]);
    const users = await all(
      'SELECT id, name, email, role, avatar_color FROM users ORDER BY role DESC, id ASC'
    );
    res.json(users);
  })
);

app.post(
  '/api/auth/demo-login',
  wrap(async (req, res) => {
    if (!DEMO_SWITCH_ENABLED) {
      return res.status(403).json({ error: 'Accesso rapido demo disabilitato in produzione' });
    }
    const { userId } = req.body;
    const user = await get('SELECT id, name, email, role, avatar_color FROM users WHERE id = ?', [
      userId,
    ]);
    if (!user) return res.status(404).json({ error: 'Utente non trovato' });
    const token = signToken(user);
    res.json({ token, user });
  })
);

app.post(
  '/api/auth/register',
  wrap(async (req, res) => {
    if (!ALLOW_PUBLIC_REGISTER) {
      return res.status(403).json({ error: 'Registrazioni chiuse dall’amministratore' });
    }
    const { name, email, password, role } = req.body;
    if (!name || !email || !password || !['teacher', 'student'].includes(role)) {
      return res.status(400).json({ error: 'Compila tutti i campi correttamente' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'La password deve avere almeno 4 caratteri' });
    }
    const cleanEmail = email.toLowerCase().trim();
    const existing = await get('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing) {
      return res.status(409).json({ error: 'Email già registrata' });
    }
    const colors = ['#4F46E5', '#059669', '#D97706', '#E11D48', '#7C3AED', '#0284C7'];
    const avatarColor = colors[Math.floor(Math.random() * colors.length)];
    const info = await run(
      'INSERT INTO users (name, email, password_hash, role, avatar_color) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), cleanEmail, hashPassword(password), role, avatarColor]
    );
    const user = await get('SELECT id, name, email, role, avatar_color FROM users WHERE id = ?', [
      info.lastInsertRowid,
    ]);
    const token = signToken(user);
    res.status(201).json({ token, user });
  })
);

app.post(
  '/api/auth/login',
  wrap(async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Inserisci email e password' });
    }
    const row = await get('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (!row || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ error: 'Credenziali non valide' });
    }
    const user = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      avatar_color: row.avatar_color,
    };
    const token = signToken(user);
    res.json({ token, user });
  })
);

app.get(
  '/api/auth/me',
  authMiddleware,
  wrap(async (req, res) => {
    const user = await get('SELECT id, name, email, role, avatar_color FROM users WHERE id = ?', [
      req.user.id,
    ]);
    if (!user) return res.status(404).json({ error: 'Utente non trovato' });
    res.json(user);
  })
);

// ---------------- DASHBOARD ----------------

app.get(
  '/api/dashboard',
  authMiddleware,
  wrap(async (req, res) => {
    const subjectsCount = Number((await get('SELECT COUNT(*) as c FROM subjects')).c);
    const topicsCount = Number((await get('SELECT COUNT(*) as c FROM topics')).c);
    const assignmentsCount = Number((await get('SELECT COUNT(*) as c FROM assignments')).c);
    const studentsCount = Number(
      (await get("SELECT COUNT(*) as c FROM users WHERE role = 'student'")).c
    );
    const openDoubtsCount = Number(
      (
        await get(
          'SELECT COUNT(*) as c FROM comments WHERE is_unclear_flag = 1 AND is_resolved = 0'
        )
      ).c
    );

    const assignments = await all(
      `SELECT a.*, t.title as topic_title, t.id as topic_id, s.name as subject_name, s.color as subject_color, s.id as subject_id,
              (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id = a.id) as submissions_count
       FROM assignments a
       JOIN topics t ON t.id = a.topic_id
       JOIN subjects s ON s.id = t.subject_id
       ORDER BY CASE WHEN a.deadline_at IS NULL THEN 1 ELSE 0 END, a.deadline_at ASC`
    );

    let enrichedAssignments = assignments.map((a) => ({
      ...a,
      submissions_count: Number(a.submissions_count),
    }));

    if (req.user.role === 'student') {
      const mySubs = await all(
        'SELECT assignment_id, submitted_at, is_late, grade FROM submissions WHERE student_id = ?',
        [req.user.id]
      );
      const subMap = new Map(mySubs.map((s) => [s.assignment_id, s]));
      enrichedAssignments = enrichedAssignments.map((a) => ({
        ...a,
        my_submission: subMap.get(a.id) || null,
      }));
    }

    const openDoubts = await all(
      `SELECT c.*, u.name as author_name, u.avatar_color, t.title as topic_title, s.name as subject_name, s.color as subject_color
       FROM comments c
       JOIN users u ON u.id = c.user_id
       JOIN topics t ON t.id = c.topic_id
       JOIN subjects s ON s.id = t.subject_id
       WHERE c.is_unclear_flag = 1 AND c.is_resolved = 0
       ORDER BY c.created_at DESC
       LIMIT 10`
    );

    const recentTopics = await all(
      `SELECT t.*, s.name as subject_name, s.color as subject_color
       FROM topics t
       JOIN subjects s ON s.id = t.subject_id
       ORDER BY t.lesson_date DESC, t.id DESC
       LIMIT 6`
    );

    res.json({
      stats: {
        subjectsCount,
        topicsCount,
        assignmentsCount,
        studentsCount,
        openDoubtsCount,
      },
      assignments: enrichedAssignments,
      openDoubts,
      recentTopics,
    });
  })
);

// ---------------- SUBJECTS ----------------

app.get(
  '/api/subjects',
  authMiddleware,
  wrap(async (_req, res) => {
    const subjects = await all(
      `SELECT s.*, u.name as teacher_name,
              (SELECT COUNT(*) FROM topics t WHERE t.subject_id = s.id) as topics_count,
              (SELECT COUNT(*) FROM assignments a JOIN topics t ON t.id = a.topic_id WHERE t.subject_id = s.id) as assignments_count,
              (SELECT COUNT(*) FROM comments c JOIN topics t ON t.id = c.topic_id WHERE t.subject_id = s.id AND c.is_unclear_flag = 1 AND c.is_resolved = 0) as open_doubts_count
       FROM subjects s
       JOIN users u ON u.id = s.teacher_id
       ORDER BY s.created_at ASC`
    );
    res.json(
      subjects.map((s) => ({
        ...s,
        topics_count: Number(s.topics_count),
        assignments_count: Number(s.assignments_count),
        open_doubts_count: Number(s.open_doubts_count),
      }))
    );
  })
);

app.post(
  '/api/subjects',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const { name, description = '', color = '#4F46E5', icon = 'book' } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Il nome della materia è obbligatorio' });
    }
    const info = await run(
      'INSERT INTO subjects (name, description, color, icon, teacher_id) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), description.trim(), color, icon, req.user.id]
    );
    const subject = await get('SELECT * FROM subjects WHERE id = ?', [info.lastInsertRowid]);
    res.status(201).json(subject);
  })
);

app.put(
  '/api/subjects/:id',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const { name, description, color, icon } = req.body;
    const existing = await get('SELECT * FROM subjects WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Materia non trovata' });
    await run('UPDATE subjects SET name = ?, description = ?, color = ?, icon = ? WHERE id = ?', [
      (name ?? existing.name).trim(),
      (description ?? existing.description).trim(),
      color ?? existing.color,
      icon ?? existing.icon,
      req.params.id,
    ]);
    res.json(await get('SELECT * FROM subjects WHERE id = ?', [req.params.id]));
  })
);

app.delete(
  '/api/subjects/:id',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    await run('DELETE FROM subjects WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  })
);

// ---------------- TOPICS ----------------

app.get(
  '/api/subjects/:subjectId/topics',
  authMiddleware,
  wrap(async (req, res) => {
    const subject = await get('SELECT * FROM subjects WHERE id = ?', [req.params.subjectId]);
    if (!subject) return res.status(404).json({ error: 'Materia non trovata' });

    const topics = await all(
      `SELECT t.*,
              (SELECT COUNT(*) FROM assignments a WHERE a.topic_id = t.id) as assignments_count,
              (SELECT COUNT(*) FROM comments c WHERE c.topic_id = t.id AND c.is_unclear_flag = 1 AND c.is_resolved = 0) as open_doubts_count,
              (SELECT COUNT(*) FROM topic_maps tm WHERE tm.topic_id = t.id) as has_map
       FROM topics t
       WHERE t.subject_id = ?
       ORDER BY t.lesson_date DESC, t.id DESC`,
      [req.params.subjectId]
    );

    res.json({
      subject,
      topics: topics.map((t) => ({
        ...t,
        assignments_count: Number(t.assignments_count),
        open_doubts_count: Number(t.open_doubts_count),
        has_map: Number(t.has_map),
      })),
    });
  })
);

app.post(
  '/api/subjects/:subjectId/topics',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const { title, description = '', lesson_date, summary_notes = '' } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: "Il titolo dell'argomento è obbligatorio" });
    }
    const dateVal = lesson_date || new Date().toISOString().slice(0, 10);
    const info = await run(
      'INSERT INTO topics (subject_id, title, description, lesson_date, summary_notes) VALUES (?, ?, ?, ?, ?)',
      [req.params.subjectId, title.trim(), description.trim(), dateVal, summary_notes.trim()]
    );
    res.status(201).json(await get('SELECT * FROM topics WHERE id = ?', [info.lastInsertRowid]));
  })
);

app.get(
  '/api/topics/:id',
  authMiddleware,
  wrap(async (req, res) => {
    const topic = await get('SELECT * FROM topics WHERE id = ?', [req.params.id]);
    if (!topic) return res.status(404).json({ error: 'Argomento non trovato' });

    const subject = await get('SELECT * FROM subjects WHERE id = ?', [topic.subject_id]);
    const topicMap = await get('SELECT * FROM topic_maps WHERE topic_id = ?', [topic.id]);
    const studentsCount = Number(
      (await get("SELECT COUNT(*) as c FROM users WHERE role = 'student'")).c
    );

    const assignmentsRaw = await all(
      `SELECT a.*,
              (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id) as submissions_count
       FROM assignments a
       WHERE a.topic_id = ?
       ORDER BY a.created_at DESC`,
      [topic.id]
    );

    const assignments = [];
    for (const a of assignmentsRaw) {
      const base = {
        ...a,
        submissions_count: Number(a.submissions_count),
        total_students: studentsCount,
      };
      if (req.user.role === 'student') {
        base.my_submission =
          (await get('SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?', [
            a.id,
            req.user.id,
          ])) || null;
      }
      assignments.push(base);
    }

    const comments = await all(
      `SELECT c.*, u.name as author_name, u.role as author_role, u.avatar_color
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.topic_id = ?
       ORDER BY c.created_at ASC`,
      [topic.id]
    );

    res.json({
      topic,
      subject,
      topicMap: topicMap ? { ...topicMap, map_data: JSON.parse(topicMap.map_json) } : null,
      assignments,
      comments,
    });
  })
);

app.put(
  '/api/topics/:id',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const existing = await get('SELECT * FROM topics WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Argomento non trovato' });
    const { title, description, lesson_date, summary_notes } = req.body;
    await run(
      'UPDATE topics SET title = ?, description = ?, lesson_date = ?, summary_notes = ? WHERE id = ?',
      [
        (title ?? existing.title).trim(),
        (description ?? existing.description).trim(),
        lesson_date ?? existing.lesson_date,
        summary_notes ?? existing.summary_notes,
        req.params.id,
      ]
    );
    res.json(await get('SELECT * FROM topics WHERE id = ?', [req.params.id]));
  })
);

app.delete(
  '/api/topics/:id',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    await run('DELETE FROM topics WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  })
);

app.put(
  '/api/topics/:id/map',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const { title = "Mappa concettuale dell'argomento", map_data } = req.body;
    if (!map_data || !Array.isArray(map_data.nodes)) {
      return res.status(400).json({ error: 'Dati mappa non validi' });
    }
    const mapJson = JSON.stringify(map_data);
    const nowIso = new Date().toISOString();
    await run(
      `INSERT INTO topic_maps (topic_id, title, map_json, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(topic_id) DO UPDATE SET
         title = excluded.title,
         map_json = excluded.map_json,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`,
      [req.params.id, title, mapJson, req.user.id, nowIso]
    );
    res.json({ ok: true, title, map_data });
  })
);

// ---------------- ASSIGNMENTS ----------------

app.post(
  '/api/topics/:topicId/assignments',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const {
      type = 'report',
      title,
      instructions = '',
      deadline_at = null,
      lock_after_deadline = false,
      max_score = 10,
    } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: "Il titolo dell'incarico è obbligatorio" });
    }
    if (!['report', 'concept_map', 'exercise'].includes(type)) {
      return res.status(400).json({ error: 'Tipo di incarico non valido' });
    }
    const info = await run(
      `INSERT INTO assignments (topic_id, type, title, instructions, deadline_at, lock_after_deadline, max_score)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.params.topicId,
        type,
        title.trim(),
        instructions.trim(),
        deadline_at || null,
        lock_after_deadline ? 1 : 0,
        Number(max_score) || 10,
      ]
    );
    res.status(201).json(await get('SELECT * FROM assignments WHERE id = ?', [info.lastInsertRowid]));
  })
);

app.put(
  '/api/assignments/:id',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const existing = await get('SELECT * FROM assignments WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Incarico non trovato' });
    const { type, title, instructions, deadline_at, lock_after_deadline, max_score } = req.body;
    await run(
      `UPDATE assignments
       SET type = ?, title = ?, instructions = ?, deadline_at = ?, lock_after_deadline = ?, max_score = ?
       WHERE id = ?`,
      [
        type ?? existing.type,
        (title ?? existing.title).trim(),
        (instructions ?? existing.instructions).trim(),
        deadline_at === undefined ? existing.deadline_at : deadline_at || null,
        lock_after_deadline === undefined
          ? existing.lock_after_deadline
          : lock_after_deadline
            ? 1
            : 0,
        max_score ?? existing.max_score,
        req.params.id,
      ]
    );
    res.json(await get('SELECT * FROM assignments WHERE id = ?', [req.params.id]));
  })
);

app.delete(
  '/api/assignments/:id',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    await run('DELETE FROM assignments WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  })
);

// ---------------- SUBMISSIONS ----------------

app.get(
  '/api/assignments/:id/submissions',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const assignment = await get('SELECT * FROM assignments WHERE id = ?', [req.params.id]);
    if (!assignment) return res.status(404).json({ error: 'Incarico non trovato' });

    const students = await all(
      "SELECT id, name, email, avatar_color FROM users WHERE role = 'student' ORDER BY name ASC"
    );

    const subs = await all('SELECT * FROM submissions WHERE assignment_id = ?', [req.params.id]);
    const subMap = new Map(subs.map((s) => [s.student_id, s]));

    const rows = students.map((st) => {
      const sub = subMap.get(st.id) || null;
      return {
        student: st,
        submission: sub
          ? {
              ...sub,
              concept_map_data: sub.concept_map_json ? JSON.parse(sub.concept_map_json) : null,
            }
          : null,
      };
    });

    res.json({ assignment, rows });
  })
);

app.post(
  '/api/assignments/:id/submit',
  authMiddleware,
  upload.single('file'),
  wrap(async (req, res) => {
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Solo gli alunni possono depositare consegne' });
    }
    const assignment = await get('SELECT * FROM assignments WHERE id = ?', [req.params.id]);
    if (!assignment) return res.status(404).json({ error: 'Incarico non trovato' });

    const now = new Date();
    const isPastDeadline = assignment.deadline_at ? now > new Date(assignment.deadline_at) : false;

    if (isPastDeadline && assignment.lock_after_deadline) {
      return res
        .status(403)
        .json({ error: 'Tempo scaduto: il docente ha bloccato le consegne oltre la scadenza.' });
    }

    const content = req.body.content || '';
    const conceptMapJson = req.body.concept_map_json || null;

    const existing = await get(
      'SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?',
      [assignment.id, req.user.id]
    );

    let filePath = existing?.file_path || null;
    let fileName = existing?.file_name || null;
    if (req.file) {
      const savedFile = await saveUploadedFile(req.file);
      filePath = savedFile.filePath;
      fileName = savedFile.fileName;
    }

    const nowIso = now.toISOString();
    await run(
      `INSERT INTO submissions (assignment_id, student_id, content, concept_map_json, file_path, file_name, is_late, submitted_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(assignment_id, student_id) DO UPDATE SET
         content = excluded.content,
         concept_map_json = COALESCE(excluded.concept_map_json, submissions.concept_map_json),
         file_path = excluded.file_path,
         file_name = excluded.file_name,
         is_late = excluded.is_late,
         updated_at = excluded.updated_at`,
      [
        assignment.id,
        req.user.id,
        content,
        conceptMapJson,
        filePath,
        fileName,
        isPastDeadline ? 1 : 0,
        nowIso,
        nowIso,
      ]
    );

    const saved = await get(
      'SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?',
      [assignment.id, req.user.id]
    );

    res.json({
      ...saved,
      concept_map_data: saved.concept_map_json ? JSON.parse(saved.concept_map_json) : null,
    });
  })
);

app.put(
  '/api/submissions/:id/grade',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const { grade = '', teacher_feedback = '' } = req.body;
    const existing = await get('SELECT * FROM submissions WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Consegna non trovata' });
    await run('UPDATE submissions SET grade = ?, teacher_feedback = ? WHERE id = ?', [
      String(grade).trim() || null,
      teacher_feedback.trim(),
      req.params.id,
    ]);
    res.json(await get('SELECT * FROM submissions WHERE id = ?', [req.params.id]));
  })
);

// ---------------- COMMENTS / DOUBTS ----------------

app.post(
  '/api/topics/:topicId/comments',
  authMiddleware,
  upload.single('file'),
  wrap(async (req, res) => {
    const rawContent = (req.body.content || '').trim();
    const isUnclear =
      req.body.is_unclear_flag === true ||
      req.body.is_unclear_flag === 'true' ||
      req.body.is_unclear_flag === '1' ||
      req.body.is_unclear_flag === 1;
    const parentId = req.body.parent_id ? Number(req.body.parent_id) : null;

    if (!rawContent && !req.file) {
      return res.status(400).json({ error: 'Scrivi un commento o allega un file prima di inviare' });
    }

    const { filePath, fileName } = await saveUploadedFile(req.file);

    const info = await run(
      'INSERT INTO comments (topic_id, user_id, content, is_unclear_flag, parent_id, file_path, file_name) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.params.topicId, req.user.id, rawContent, isUnclear ? 1 : 0, parentId, filePath, fileName]
    );

    const created = await get(
      `SELECT c.*, u.name as author_name, u.role as author_role, u.avatar_color
       FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?`,
      [info.lastInsertRowid]
    );
    res.status(201).json(created);
  })
);

app.patch(
  '/api/comments/:id/resolve',
  authMiddleware,
  requireTeacher,
  wrap(async (req, res) => {
    const existing = await get('SELECT * FROM comments WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Commento non trovato' });
    const nextVal = existing.is_resolved ? 0 : 1;
    await run('UPDATE comments SET is_resolved = ? WHERE id = ?', [nextVal, req.params.id]);
    res.json({ id: existing.id, is_resolved: nextVal });
  })
);

app.delete(
  '/api/comments/:id',
  authMiddleware,
  wrap(async (req, res) => {
    const existing = await get('SELECT * FROM comments WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Commento non trovato' });
    if (existing.user_id !== req.user.id && req.user.role !== 'teacher') {
      return res.status(403).json({ error: 'Non autorizzato' });
    }
    await run('DELETE FROM comments WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  })
);

// Serve built client in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Errore interno del server' });
});

initDb()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(
        `AulaHub server running on http://0.0.0.0:${PORT} (${isPg ? 'PostgreSQL' : 'SQLite'})`
      );
    });
  })
  .catch((err) => {
    console.error('Errore avvio database:', err);
    process.exit(1);
  });
