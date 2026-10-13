const express = require("express");
const bcrypt = require("bcrypt");
const User = require("../models/User");

const router = express.Router();

function normalizeEmail(value) {
    if (typeof value !== "string") return null;
    const email = value.trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function normalizePhone(value) {
    if (typeof value !== "string") return null;
    let phone = value.trim().replace(/[\s().-]/g, "");
    if (/^\d{10}$/.test(phone)) phone = `+91${phone}`;
    else if (/^91\d{10}$/.test(phone)) phone = `+${phone}`;
    return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}

router.post("/signup", async (req, res) => {
    try {
        const { name, email: inputEmail, phone: inputPhone, password, termsAccepted, phoneAccuracyAccepted } = req.body || {};
        const email = normalizeEmail(inputEmail);
        const phone = normalizePhone(inputPhone);
        if (!email) return res.status(400).json({ message: "Enter a valid email address." });
        if (!phone) return res.status(400).json({ message: "Enter a valid phone number, such as +91 98765 43210." });
        if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
            return res.status(400).json({ message: "Enter your name." });
        }
        if (typeof password !== "string" || password.length < 8 || password.length > 200) {
            return res.status(400).json({ message: "Password must be at least 8 characters." });
        }
        if (termsAccepted !== true || phoneAccuracyAccepted !== true) {
            return res.status(400).json({ message: "Accept the terms and confirm your phone number is correct to create an account." });
        }
        if (await User.exists({ $or: [{ phone }, { email }] })) {
            return res.status(409).json({ message: "An account with that phone number or email already exists." });
        }

        const user = new User({
            name: name.trim(),
            email,
            phone,
            password: await bcrypt.hash(password, 12),
            termsAccepted: true,
            phoneAccuracyAccepted: true,
            phoneVerifiedAt: null
        });
        await user.save();
        return res.status(201).json({ message: "Account created. You can now sign in." });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "An account with that phone number or email already exists." });
        }
        console.error("Signup failed:", error);
        return res.status(500).json({ message: "Could not create your account. Please try again." });
    }
});

module.exports = router;
