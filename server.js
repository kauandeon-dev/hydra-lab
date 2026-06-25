const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');
const db = require('./db');

const app = express();

// --- Config via ambiente ---------------------------------------------------
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_TTL = process.env.JWT_TTL || '1h';
const IS_PROD = process.env.NODE_ENV === 'production';
const SEED_WEAK_USER = process.env.SEED_WEAK_USER === '1';

app.set('trust proxy', 1);

// --- Hash de senha (scrypt nativo) ----------------------------------------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(test, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// --- JWT em cookie httpOnly -----------------------------------------------
const COOKIE = 'token';
function issueToken(res, username) {
  const token = jwt.sign({ sub: username }, JWT_SECRET, { expiresIn: JWT_TTL });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60
  });
}
function requireAuth(req, res, next) {
  const token = req.cookies[COOKIE];
  if (!token) return res.redirect('/login');
  try {
    req.user = jwt.verify(token, JWT_SECRET).sub;
    return next();
  } catch {
    res.clearCookie(COOKIE);
    return res.redirect('/login');
  }
}

// --- Middleware ------------------------------------------------------------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// --- Rotas -----------------------------------------------------------------
app.get('/', (req, res) => {
  const token = req.cookies[COOKIE];
  if (token) { try { jwt.verify(token, JWT_SECRET); return res.redirect('/success'); } catch {} }
  return res.redirect('/login');
});

app.get('/register', (req, res) => res.render('register', { error: null, ok: null }));

app.post('/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.render('register', { error: 'Preencha usuário e senha', ok: null });
  }
  const created = await db.createUser(username.trim(), hashPassword(password));
  if (!created) {
    return res.render('register', { error: 'Usuário já existe', ok: null });
  }
  return res.render('register', { error: null, ok: 'Conta criada. Faça login.' });
});

app.get('/login', (req, res) => res.render('login', { error: null }));

app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const user = await db.findUser((username || '').trim());

  // IMPORTANTE p/ Hydra: falha retorna 200 com a string no corpo (nao 401).
  if (!user || !verifyPassword(password, user.password)) {
    return res.render('login', { error: 'Credenciais invalidas' });
  }
  issueToken(res, user.username);
  return res.redirect('/success');
});

app.get('/success', requireAuth, (req, res) => res.render('success', { user: req.user }));

app.get('/logout', (req, res) => {
  res.clearCookie(COOKIE);
  return res.redirect('/login');
});

// --- Boot ------------------------------------------------------------------
async function start() {
  await db.connect();
  if (SEED_WEAK_USER) {
    const exists = await db.findUser('admin');
    if (!exists) {
      await db.createUser('admin', hashPassword('123456'));
      console.log('[seed] usuario fraco criado: admin / 123456');
    }
  }
  app.listen(PORT, HOST, () => console.log(`Hydra target em http://${HOST}:${PORT}`));
}

start().catch((err) => {
  console.error('Falha ao iniciar:', err.message);
  process.exit(1);
});
