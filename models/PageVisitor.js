const mongoose = require("mongoose");

const pageVisitorSchema = new mongoose.Schema({
    path: { type: String, required: true },
    visitorId: { type: String, required: true }
}, { versionKey: false });

pageVisitorSchema.index({ path: 1, visitorId: 1 }, { unique: true });

module.exports = mongoose.model("PageVisitor", pageVisitorSchema);
