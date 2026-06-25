// Camada de acesso a dados.
// STORE=mongo (padrão) usa MongoDB via Mongoose.
// STORE=memory usa um Map em memória — APENAS para teste/CI, não persiste.

const STORE = process.env.STORE || 'mongo';

function mongoStore() {
  const mongoose = require('mongoose');
  const User = require('./models/User');
  const URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hydra_lab';

  return {
    async connect() {
      mongoose.set('strictQuery', true);
      await mongoose.connect(URI);
      console.log('[db] conectado ao MongoDB');
    },
    async findUser(username) {
      return User.findOne({ username }).lean();
    },
    async createUser(username, password) {
      try {
        const doc = await User.create({ username, password });
        return doc;
      } catch (err) {
        if (err && err.code === 11000) return null; // duplicado
        throw err;
      }
    }
  };
}

function memoryStore() {
  const users = new Map();
  return {
    async connect() { console.log('[db] usando store em memória (teste)'); },
    async findUser(username) {
      return users.has(username) ? { username, ...users.get(username) } : null;
    },
    async createUser(username, password) {
      if (users.has(username)) return null;
      users.set(username, { password });
      return { username, password };
    }
  };
}

module.exports = STORE === 'memory' ? memoryStore() : mongoStore();
