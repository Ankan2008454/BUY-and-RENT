const mongoose = require("mongoose");

const pageVisitorSchema = new mongoose.Schema({
    path: { type: String, required: true },
    visitorId: { type: String, required: true },
    day: { type: Date, required: true },
    expiresAt: { type: Date, required: true }
}, { versionKey: false });

pageVisitorSchema.index({ path: 1, visitorId: 1, day: 1 }, { unique: true });
pageVisitorSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("PageVisitor", pageVisitorSchema);
