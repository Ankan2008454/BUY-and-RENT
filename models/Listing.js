const mongoose = require("mongoose");

const listingSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    price: {
        type: Number,
        required: true
    },
    listingType: {
        type: String,
        enum: ["sale", "rent"],
        default: "sale"
    },
    location: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    photos: {
        type: [String],
        default: []
    },
    category: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ["active", "pending", "rejected", "sold"],
        default: "active"
    },
    soldTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    soldAt: {
        type: Date,
        default: null
    },
    seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
}
}, { timestamps: true });

const Listing = mongoose.model("Listing", listingSchema);

module.exports = Listing;
