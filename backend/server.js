const express = require('express');
const cors = require('cors');
const path = require('path');
const Database = require('better-sqlite3');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'db', 'kpi.db');
const dbDir = path.dirname(dbPath);
const fs = require('fs');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    department_id TEXT,
    position TEXT,
    role TEXT DEFAULT 'employee',
    superior_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS departments (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    parent_id TEXT,
    level INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS kpi_indicators (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    category TEXT NOT NULL,
    level TEXT NOT NULL,
    weight REAL DEFAULT 0,
    scoring_standard TEXT,
    scoring_rule TEXT,
    max_score REAL DEFAULT 100,
    unit TEXT,
    description TEXT,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS position_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    position TEXT,
    level TEXT,
    business_line TEXT,
    description TEXT,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS template_indicators (
    id TEXT PRIMARY KEY,
    template_id TEXT NOT NULL,
    indicator_id TEXT NOT NULL,
    weight REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (template_id) REFERENCES position_templates(id),
    FOREIGN KEY (indicator_id) REFERENCES kpi_indicators(id)
  );

  CREATE TABLE IF NOT EXISTS assessment_cycles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS assessment_plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    cycle_id TEXT NOT NULL,
    department_id TEXT,
    scope TEXT DEFAULT 'company',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    evaluation_levels INTEGER DEFAULT 2,
    self_weight REAL DEFAULT 30,
    superior_weight REAL DEFAULT 70,
    status TEXT DEFAULT 'draft',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cycle_id) REFERENCES assessment_cycles(id)
  );

  CREATE TABLE IF NOT EXISTS plan_participants (
    id TEXT PRIMARY KEY,
    plan_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    template_id TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (plan_id) REFERENCES assessment_plans(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS self_assessments (
    id TEXT PRIMARY KEY,
    plan_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    indicator_id TEXT NOT NULL,
    self_score REAL,
    description TEXT,
    evidence_files TEXT,
    status TEXT DEFAULT 'draft',
    submitted_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (plan_id) REFERENCES assessment_plans(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (indicator_id) REFERENCES kpi_indicators(id)
  );

  CREATE TABLE IF NOT EXISTS superior_assessments (
    id TEXT PRIMARY KEY,
    plan_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    indicator_id TEXT NOT NULL,
    superior_id TEXT NOT NULL,
    score REAL,
    comment TEXT,
    suggestion TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (plan_id) REFERENCES assessment_plans(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (indicator_id) REFERENCES kpi_indicators(id)
  );

  CREATE TABLE IF NOT EXISTS performance_grades (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    min_score REAL NOT NULL,
    max_score REAL NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS assessment_results (
    id TEXT PRIMARY KEY,
    plan_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    total_score REAL,
    grade_id TEXT,
    final_comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (plan_id) REFERENCES assessment_plans(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (grade_id) REFERENCES performance_grades(id)
  );
`);

const initAdmin = db.prepare('SELECT * FROM users WHERE username = ?');
if (!initAdmin.get('admin')) {
  const insertUser = db.prepare('INSERT INTO users (id, username, password, name, role) VALUES (?, ?, ?, ?, ?)');
  insertUser.run(uuidv4(), 'admin', 'admin123', '系统管理员', 'admin');
}

const initGrades = db.prepare('SELECT COUNT(*) as count FROM performance_grades');
if (initGrades.get().count === 0) {
  const insertGrade = db.prepare('INSERT INTO performance_grades (id, name, min_score, max_score, description) VALUES (?, ?, ?, ?, ?)');
  insertGrade.run(uuidv4(), '优秀', 90, 100, '绩效表现优秀，超额完成工作目标');
  insertGrade.run(uuidv4(), '良好', 75, 89, '绩效表现良好，完成工作目标');
  insertGrade.run(uuidv4(), '合格', 60, 74, '绩效表现合格，基本完成工作目标');
  insertGrade.run(uuidv4(), '不合格', 0, 59, '绩效表现不合格，未完成工作目标');
}

const initDepartments = db.prepare('SELECT COUNT(*) as count FROM departments');
if (initDepartments.get().count === 0) {
  const insertDept = db.prepare('INSERT INTO departments (id, name, parent_id, level) VALUES (?, ?, ?, ?)');
  const companyId = uuidv4();
  insertDept.run(companyId, '总公司', null, 1);
  const dept1 = uuidv4();
  const dept2 = uuidv4();
  insertDept.run(dept1, '技术部', companyId, 2);
  insertDept.run(dept2, '市场部', companyId, 2);
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'KPI管理系统运行正常' });
});

app.get('/api/users', (req, res) => {
  const users = db.prepare('SELECT u.*, d.name as department_name, s.name as superior_name FROM users u LEFT JOIN departments d ON u.department_id = d.id LEFT JOIN users s ON u.superior_id = s.id').all();
  res.json(users);
});

app.post('/api/users', (req, res) => {
  const { username, password, name, department_id, position, role, superior_id } = req.body;
  const id = uuidv4();
  try {
    const stmt = db.prepare('INSERT INTO users (id, username, password, name, department_id, position, role, superior_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    stmt.run(id, username, password, name, department_id, position, role, superior_id);
    res.json({ id, username, name, role });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/users/:id', (req, res) => {
  const { id } = req.params;
  const { name, department_id, position, role, superior_id, password } = req.body;
  try {
    if (password) {
      const stmt = db.prepare('UPDATE users SET name = ?, department_id = ?, position = ?, role = ?, superior_id = ?, password = ? WHERE id = ?');
      stmt.run(name, department_id, position, role, superior_id, password, id);
    } else {
      const stmt = db.prepare('UPDATE users SET name = ?, department_id = ?, position = ?, role = ?, superior_id = ? WHERE id = ?');
      stmt.run(name, department_id, position, role, superior_id, id);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/users/:id', (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT u.*, d.name as department_name FROM users u LEFT JOIN departments d ON u.department_id = d.id WHERE u.username = ? AND u.password = ?').get(username, password);
  if (user) {
    res.json({ success: true, user });
  } else {
    res.status(401).json({ success: false, message: '用户名或密码错误' });
  }
});

app.get('/api/departments', (req, res) => {
  const departments = db.prepare('SELECT * FROM departments ORDER BY level, name').all();
  res.json(departments);
});

app.post('/api/departments', (req, res) => {
  const { name, parent_id, level } = req.body;
  const id = uuidv4();
  try {
    const stmt = db.prepare('INSERT INTO departments (id, name, parent_id, level) VALUES (?, ?, ?, ?)');
    stmt.run(id, name, parent_id, level);
    res.json({ id, name, parent_id, level });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/departments/:id', (req, res) => {
  const { id } = req.params;
  const { name, parent_id, level } = req.body;
  try {
    const stmt = db.prepare('UPDATE departments SET name = ?, parent_id = ?, level = ? WHERE id = ?');
    stmt.run(name, parent_id, level, id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/departments/:id', (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM departments WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/indicators', (req, res) => {
  const indicators = db.prepare('SELECT * FROM kpi_indicators ORDER BY created_at DESC').all();
  res.json(indicators);
});

app.post('/api/indicators', (req, res) => {
  const { name, type, category, level, weight, scoring_standard, scoring_rule, max_score, unit, description } = req.body;
  const id = uuidv4();
  try {
    const stmt = db.prepare('INSERT INTO kpi_indicators (id, name, type, category, level, weight, scoring_standard, scoring_rule, max_score, unit, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    stmt.run(id, name, type, category, level, weight, scoring_standard, scoring_rule, max_score, unit, description);
    res.json({ id, ...req.body });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/indicators/:id', (req, res) => {
  const { id } = req.params;
  const { name, type, category, level, weight, scoring_standard, scoring_rule, max_score, unit, description, status } = req.body;
  try {
    const stmt = db.prepare('UPDATE kpi_indicators SET name = ?, type = ?, category = ?, level = ?, weight = ?, scoring_standard = ?, scoring_rule = ?, max_score = ?, unit = ?, description = ?, status = ? WHERE id = ?');
    stmt.run(name, type, category, level, weight, scoring_standard, scoring_rule, max_score, unit, description, status, id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/indicators/:id', (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM kpi_indicators WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/templates', (req, res) => {
  const templates = db.prepare('SELECT * FROM position_templates ORDER BY created_at DESC').all();
  res.json(templates);
});

app.get('/api/templates/:id', (req, res) => {
  const { id } = req.params;
  const template = db.prepare('SELECT * FROM position_templates WHERE id = ?').get(id);
  if (template) {
    const indicators = db.prepare(`
      SELECT ti.*, ki.name, ki.type, ki.category, ki.scoring_standard, ki.max_score, ki.unit
      FROM template_indicators ti
      JOIN kpi_indicators ki ON ti.indicator_id = ki.id
      WHERE ti.template_id = ?
    `).all(id);
    template.indicators = indicators;
    res.json(template);
  } else {
    res.status(404).json({ error: '模板不存在' });
  }
});

app.post('/api/templates', (req, res) => {
  const { name, position, level, business_line, description, indicators } = req.body;
  const id = uuidv4();
  try {
    const stmt = db.prepare('INSERT INTO position_templates (id, name, position, level, business_line, description) VALUES (?, ?, ?, ?, ?, ?)');
    stmt.run(id, name, position, level, business_line, description);
    if (indicators && indicators.length > 0) {
      const insertIndicator = db.prepare('INSERT INTO template_indicators (id, template_id, indicator_id, weight) VALUES (?, ?, ?, ?)');
      for (const ind of indicators) {
        insertIndicator.run(uuidv4(), id, ind.indicator_id, ind.weight);
      }
    }
    res.json({ id, name, position, level, business_line, description });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/templates/:id', (req, res) => {
  const { id } = req.params;
  const { name, position, level, business_line, description, status, indicators } = req.body;
  try {
    const stmt = db.prepare('UPDATE position_templates SET name = ?, position = ?, level = ?, business_line = ?, description = ?, status = ? WHERE id = ?');
    stmt.run(name, position, level, business_line, description, status, id);
    if (indicators) {
      db.prepare('DELETE FROM template_indicators WHERE template_id = ?').run(id);
      const insertIndicator = db.prepare('INSERT INTO template_indicators (id, template_id, indicator_id, weight) VALUES (?, ?, ?, ?)');
      for (const ind of indicators) {
        insertIndicator.run(uuidv4(), id, ind.indicator_id, ind.weight);
      }
    }
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/templates/:id', (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM template_indicators WHERE template_id = ?').run(id);
    db.prepare('DELETE FROM position_templates WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/cycles', (req, res) => {
  const cycles = db.prepare('SELECT * FROM assessment_cycles ORDER BY created_at DESC').all();
  res.json(cycles);
});

app.post('/api/cycles', (req, res) => {
  const { name, type, start_date, end_date } = req.body;
  const id = uuidv4();
  try {
    const stmt = db.prepare('INSERT INTO assessment_cycles (id, name, type, start_date, end_date) VALUES (?, ?, ?, ?, ?)');
    stmt.run(id, name, type, start_date, end_date);
    res.json({ id, name, type, start_date, end_date });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/cycles/:id', (req, res) => {
  const { id } = req.params;
  const { name, type, start_date, end_date, status } = req.body;
  try {
    const stmt = db.prepare('UPDATE assessment_cycles SET name = ?, type = ?, start_date = ?, end_date = ?, status = ? WHERE id = ?');
    stmt.run(name, type, start_date, end_date, status, id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/cycles/:id', (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM assessment_cycles WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/plans', (req, res) => {
  const plans = db.prepare(`
    SELECT ap.*, ac.name as cycle_name, d.name as department_name
    FROM assessment_plans ap
    LEFT JOIN assessment_cycles ac ON ap.cycle_id = ac.id
    LEFT JOIN departments d ON ap.department_id = d.id
    ORDER BY ap.created_at DESC
  `).all();
  res.json(plans);
});

app.get('/api/plans/:id', (req, res) => {
  const { id } = req.params;
  const plan = db.prepare(`
    SELECT ap.*, ac.name as cycle_name, d.name as department_name
    FROM assessment_plans ap
    LEFT JOIN assessment_cycles ac ON ap.cycle_id = ac.id
    LEFT JOIN departments d ON ap.department_id = d.id
    WHERE ap.id = ?
  `).get(id);
  if (plan) {
    const participants = db.prepare(`
      SELECT pp.*, u.name as user_name, u.position, d.name as department_name, pt.name as template_name
      FROM plan_participants pp
      JOIN users u ON pp.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN position_templates pt ON pp.template_id = pt.id
      WHERE pp.plan_id = ?
    `).all(id);
    plan.participants = participants;
    res.json(plan);
  } else {
    res.status(404).json({ error: '方案不存在' });
  }
});

app.post('/api/plans', (req, res) => {
  const { name, cycle_id, department_id, scope, start_date, end_date, evaluation_levels, self_weight, superior_weight, participants } = req.body;
  const id = uuidv4();
  try {
    const stmt = db.prepare('INSERT INTO assessment_plans (id, name, cycle_id, department_id, scope, start_date, end_date, evaluation_levels, self_weight, superior_weight) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    stmt.run(id, name, cycle_id, department_id, scope, start_date, end_date, evaluation_levels, self_weight, superior_weight);
    if (participants && participants.length > 0) {
      const insertParticipant = db.prepare('INSERT INTO plan_participants (id, plan_id, user_id, template_id) VALUES (?, ?, ?, ?)');
      for (const p of participants) {
        insertParticipant.run(uuidv4(), id, p.user_id, p.template_id);
      }
    }
    res.json({ id, name, cycle_id, department_id, scope });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/plans/:id', (req, res) => {
  const { id } = req.params;
  const { name, cycle_id, department_id, scope, start_date, end_date, evaluation_levels, self_weight, superior_weight, status, participants } = req.body;
  try {
    const stmt = db.prepare('UPDATE assessment_plans SET name = ?, cycle_id = ?, department_id = ?, scope = ?, start_date = ?, end_date = ?, evaluation_levels = ?, self_weight = ?, superior_weight = ?, status = ? WHERE id = ?');
    stmt.run(name, cycle_id, department_id, scope, start_date, end_date, evaluation_levels, self_weight, superior_weight, status, id);
    if (participants) {
      db.prepare('DELETE FROM plan_participants WHERE plan_id = ?').run(id);
      const insertParticipant = db.prepare('INSERT INTO plan_participants (id, plan_id, user_id, template_id) VALUES (?, ?, ?, ?)');
      for (const p of participants) {
        insertParticipant.run(uuidv4(), id, p.user_id, p.template_id);
      }
    }
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/plans/:id', (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM plan_participants WHERE plan_id = ?').run(id);
    db.prepare('DELETE FROM assessment_plans WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/self-assessments', (req, res) => {
  const { plan_id, user_id } = req.query;
  let query = 'SELECT sa.*, ki.name as indicator_name, ki.type, ki.max_score FROM self_assessments sa JOIN kpi_indicators ki ON sa.indicator_id = ki.id WHERE 1=1';
  const params = [];
  if (plan_id) {
    query += ' AND sa.plan_id = ?';
    params.push(plan_id);
  }
  if (user_id) {
    query += ' AND sa.user_id = ?';
    params.push(user_id);
  }
  const assessments = db.prepare(query).all(...params);
  res.json(assessments);
});

app.post('/api/self-assessments', (req, res) => {
  const { plan_id, user_id, indicator_id, self_score, description, evidence_files } = req.body;
  const id = uuidv4();
  try {
    const existing = db.prepare('SELECT * FROM self_assessments WHERE plan_id = ? AND user_id = ? AND indicator_id = ?').get(plan_id, user_id, indicator_id);
    if (existing) {
      const stmt = db.prepare('UPDATE self_assessments SET self_score = ?, description = ?, evidence_files = ? WHERE id = ?');
      stmt.run(self_score, description, JSON.stringify(evidence_files || []), existing.id);
      res.json({ id: existing.id, ...req.body });
    } else {
      const stmt = db.prepare('INSERT INTO self_assessments (id, plan_id, user_id, indicator_id, self_score, description, evidence_files) VALUES (?, ?, ?, ?, ?, ?, ?)');
      stmt.run(id, plan_id, user_id, indicator_id, self_score, description, JSON.stringify(evidence_files || []));
      res.json({ id, ...req.body });
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/self-assessments/submit', (req, res) => {
  const { plan_id, user_id } = req.body;
  try {
    const stmt = db.prepare('UPDATE self_assessments SET status = ?, submitted_at = datetime("now") WHERE plan_id = ? AND user_id = ?');
    stmt.run('submitted', plan_id, user_id);
    db.prepare('UPDATE plan_participants SET status = ? WHERE plan_id = ? AND user_id = ?').run('self_submitted', plan_id, user_id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/superior-assessments', (req, res) => {
  const { plan_id, user_id, superior_id } = req.query;
  let query = 'SELECT sa.*, ki.name as indicator_name, ki.max_score FROM superior_assessments sa JOIN kpi_indicators ki ON sa.indicator_id = ki.id WHERE 1=1';
  const params = [];
  if (plan_id) {
    query += ' AND sa.plan_id = ?';
    params.push(plan_id);
  }
  if (user_id) {
    query += ' AND sa.user_id = ?';
    params.push(user_id);
  }
  if (superior_id) {
    query += ' AND sa.superior_id = ?';
    params.push(superior_id);
  }
  const assessments = db.prepare(query).all(...params);
  res.json(assessments);
});

app.post('/api/superior-assessments', (req, res) => {
  const { plan_id, user_id, indicator_id, superior_id, score, comment, suggestion } = req.body;
  const id = uuidv4();
  try {
    const existing = db.prepare('SELECT * FROM superior_assessments WHERE plan_id = ? AND user_id = ? AND indicator_id = ? AND superior_id = ?').get(plan_id, user_id, indicator_id, superior_id);
    if (existing) {
      const stmt = db.prepare('UPDATE superior_assessments SET score = ?, comment = ?, suggestion = ? WHERE id = ?');
      stmt.run(score, comment, suggestion, existing.id);
      res.json({ id: existing.id, ...req.body });
    } else {
      const stmt = db.prepare('INSERT INTO superior_assessments (id, plan_id, user_id, indicator_id, superior_id, score, comment, suggestion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      stmt.run(id, plan_id, user_id, indicator_id, superior_id, score, comment, suggestion);
      res.json({ id, ...req.body });
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/superior-assessments/submit', (req, res) => {
  const { plan_id, user_id, superior_id } = req.body;
  try {
    db.prepare('UPDATE plan_participants SET status = ? WHERE plan_id = ? AND user_id = ?').run('completed', plan_id, user_id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/grades', (req, res) => {
  const grades = db.prepare('SELECT * FROM performance_grades ORDER BY min_score DESC').all();
  res.json(grades);
});

app.post('/api/grades', (req, res) => {
  const { name, min_score, max_score, description } = req.body;
  const id = uuidv4();
  try {
    const stmt = db.prepare('INSERT INTO performance_grades (id, name, min_score, max_score, description) VALUES (?, ?, ?, ?, ?)');
    stmt.run(id, name, min_score, max_score, description);
    res.json({ id, name, min_score, max_score, description });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/grades/:id', (req, res) => {
  const { id } = req.params;
  const { name, min_score, max_score, description } = req.body;
  try {
    const stmt = db.prepare('UPDATE performance_grades SET name = ?, min_score = ?, max_score = ?, description = ? WHERE id = ?');
    stmt.run(name, min_score, max_score, description, id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/grades/:id', (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM performance_grades WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/results', (req, res) => {
  const { plan_id, user_id } = req.query;
  let query = `
    SELECT ar.*, u.name as user_name, u.position, d.name as department_name, pg.name as grade_name
    FROM assessment_results ar
    JOIN users u ON ar.user_id = u.id
    LEFT JOIN departments d ON u.department_id = d.id
    LEFT JOIN performance_grades pg ON ar.grade_id = pg.id
    WHERE 1=1
  `;
  const params = [];
  if (plan_id) {
    query += ' AND ar.plan_id = ?';
    params.push(plan_id);
  }
  if (user_id) {
    query += ' AND ar.user_id = ?';
    params.push(user_id);
  }
  const results = db.prepare(query).all(...params);
  res.json(results);
});

app.post('/api/results/calculate', (req, res) => {
  const { plan_id, user_id } = req.body;
  try {
    const plan = db.prepare('SELECT * FROM assessment_plans WHERE id = ?').get(plan_id);
    if (!plan) {
      return res.status(404).json({ error: '方案不存在' });
    }
    const selfAssessments = db.prepare(`
      SELECT sa.*, ti.weight
      FROM self_assessments sa
      JOIN plan_participants pp ON sa.plan_id = pp.plan_id AND sa.user_id = pp.user_id
      JOIN template_indicators ti ON pp.template_id = ti.template_id AND sa.indicator_id = ti.indicator_id
      WHERE sa.plan_id = ? AND sa.user_id = ?
    `).all(plan_id, user_id);
    const superiorAssessments = db.prepare(`
      SELECT sa.*, ti.weight
      FROM superior_assessments sa
      JOIN plan_participants pp ON sa.plan_id = pp.plan_id AND sa.user_id = pp.user_id
      JOIN template_indicators ti ON pp.template_id = ti.template_id AND sa.indicator_id = ti.indicator_id
      WHERE sa.plan_id = ? AND sa.user_id = ?
    `).all(plan_id, user_id);
    let selfTotal = 0;
    let selfWeightSum = 0;
    for (const sa of selfAssessments) {
      if (sa.self_score !== null && sa.weight) {
        selfTotal += sa.self_score * sa.weight;
        selfWeightSum += sa.weight;
      }
    }
    const selfAvg = selfWeightSum > 0 ? selfTotal / selfWeightSum : 0;
    let superiorTotal = 0;
    let superiorWeightSum = 0;
    for (const sa of superiorAssessments) {
      if (sa.score !== null && sa.weight) {
        superiorTotal += sa.score * sa.weight;
        superiorWeightSum += sa.weight;
      }
    }
    const superiorAvg = superiorWeightSum > 0 ? superiorTotal / superiorWeightSum : 0;
    const totalScore = (selfAvg * plan.self_weight / 100) + (superiorAvg * plan.superior_weight / 100);
    const grade = db.prepare('SELECT * FROM performance_grades WHERE min_score <= ? AND max_score >= ?').get(totalScore, totalScore);
    const existing = db.prepare('SELECT * FROM assessment_results WHERE plan_id = ? AND user_id = ?').get(plan_id, user_id);
    if (existing) {
      db.prepare('UPDATE assessment_results SET total_score = ?, grade_id = ? WHERE id = ?').run(totalScore, grade ? grade.id : null, existing.id);
      res.json({ id: existing.id, total_score: totalScore, grade: grade });
    } else {
      const id = uuidv4();
      db.prepare('INSERT INTO assessment_results (id, plan_id, user_id, total_score, grade_id) VALUES (?, ?, ?, ?, ?)').run(id, plan_id, user_id, totalScore, grade ? grade.id : null);
      res.json({ id, total_score: totalScore, grade: grade });
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/my-assessments', (req, res) => {
  const { user_id } = req.query;
  const participants = db.prepare(`
    SELECT pp.*, ap.name as plan_name, ap.start_date, ap.end_date, ap.status as plan_status,
           ac.name as cycle_name, ac.type as cycle_type
    FROM plan_participants pp
    JOIN assessment_plans ap ON pp.plan_id = ap.id
    JOIN assessment_cycles ac ON ap.cycle_id = ac.id
    WHERE pp.user_id = ?
    ORDER BY ap.created_at DESC
  `).all(user_id);
  res.json(participants);
});

app.get('/api/subordinate-assessments', (req, res) => {
  const { superior_id } = req.query;
  const subordinates = db.prepare('SELECT id FROM users WHERE superior_id = ?').all(superior_id);
  const subordinateIds = subordinates.map(s => s.id);
  if (subordinateIds.length === 0) {
    return res.json([]);
  }
  const placeholders = subordinateIds.map(() => '?').join(',');
  const participants = db.prepare(`
    SELECT pp.*, ap.name as plan_name, ap.start_date, ap.end_date, ap.status as plan_status,
           u.name as user_name, u.position
    FROM plan_participants pp
    JOIN assessment_plans ap ON pp.plan_id = ap.id
    JOIN users u ON pp.user_id = u.id
    WHERE pp.user_id IN (${placeholders})
    ORDER BY ap.created_at DESC
  `).all(...subordinateIds);
  res.json(participants);
});

const multer = require('multer');
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${ext}`);
  }
});
const upload = multer({ storage });

app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: '没有上传文件' });
  }
  res.json({ filename: req.file.filename, originalname: req.file.originalname, path: `/uploads/${req.file.filename}` });
});

const frontendPath = path.join(__dirname, '..', 'frontend');
if (fs.existsSync(frontendPath)) {
  app.use(express.static(frontendPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`KPI管理系统后端服务运行在端口 ${PORT}`);
});
