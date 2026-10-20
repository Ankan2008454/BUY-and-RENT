const mongoose = require("mongoose");

const pageViewSchema = new mongoose.Schema({
    path: { type: String, required: true, unique: true },
    totalOpens: { type: Number, default: 0 }
}, { versionKey: false });

module.exports = mongoose.model("PageView", pageViewSchema);
