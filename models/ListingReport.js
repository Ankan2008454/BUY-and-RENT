const mongoose = require("mongoose");

const listingReportSchema = new mongoose.Schema({
    listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true, index: true },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    reason: { type: String, required: true, enum: ["scam", "prohibited", "misleading", "duplicate", "other"] },
    details: { type: String, maxlength: 1000, default: "" },
    status: { type: String, enum: ["open", "reviewed"], default: "open", index: true }
}, { timestamps: true });

listingReportSchema.index({ listing: 1, reporter: 1, status: 1 });

module.exports = mongoose.model("ListingReport", listingReportSchema);
