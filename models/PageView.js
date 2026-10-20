const mongoose = require("mongoose");

const pageViewSchema = new mongoose.Schema({
    path: { type: String, required: true },
    visitorId: { type: String, required: true },
    openedAt: { type: Date, default: Date.now }
}, { versionKey: false });

pageViewSchema.index({ path: 1, visitorId: 1 });

module.exports = mongoose.model("PageView", pageViewSchema);
