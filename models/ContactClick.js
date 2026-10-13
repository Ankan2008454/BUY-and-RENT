const mongoose = require("mongoose");

const contactClickSchema = new mongoose.Schema({
    listing: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Listing",
        required: true
    },
    buyer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    action: {
        type: String,
        enum: ["show_phone", "call", "purchase_confirmed"],
        required: true
    }
}, { timestamps: true });

module.exports = mongoose.model("ContactClick", contactClickSchema);
