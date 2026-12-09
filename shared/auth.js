// Register, login and route protection
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const User = mongoose.model('User', new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  password: String,
  isAdmin: { type: Boolean, default: false }
}));

// Passwords are saved as a salted hash, never as plain text
const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) =>
  salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
const matches = (pw, saved) => hash(pw, saved.split(':')[0]) === saved;
const token = (u) => jwt.sign({ id: u.id, isAdmin: u.isAdmin }, process.env.JWT_SECRET, { expiresIn: '1d' });

function routes(app, wrap) {
  app.post('/api/register', wrap(async (req, res) => {
    const { email, password } = req.body;
    if (!email || String(password || '').length < 6) throw new Error('Enter email and a password of 6+ characters');
    if (await User.findOne({ email: String(email).toLowerCase() })) throw new Error('Email already registered');
    const user = await User.create({ email: String(email), password: hash(String(password)) });
    res.json({ token: token(user), isAdmin: false });
  }));
  app.post('/api/login', wrap(async (req, res) => {
    const user = await User.findOne({ email: String(req.body.email).toLowerCase() });
    if (!user || !matches(String(req.body.password), user.password)) throw new Error('Wrong email or password');
    res.json({ token: token(user), isAdmin: user.isAdmin });
  }));
}

function protect(req, res, next) {
  try {
    req.user = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET);
    next();
  } catch { res.status(401).json({ error: 'Please log in' }); }
}

module.exports = { User, hash, routes, protect };
