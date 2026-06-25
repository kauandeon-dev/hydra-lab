const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, index: true, trim: true },
  password: { type: String, required: true } // "salt:hash" (scrypt)
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
