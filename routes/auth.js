const express = require("express");
const bcrypt = require("bcrypt");
const User = require("../models/User");

const router = express.Router();

router.post("/signup", async (req, res) => {
    try {
        const { name, email, phone, password, termsAccepted } = req.body || {};
        if (![name, email, phone, password].every((value) => typeof value === "string" && value.trim()) || termsAccepted !== true) {
            return res.status(400).json({ message: "Complete every field and accept the terms to create an account." });
        }
        if (password.length < 8 || password.length > 200) {
            return res.status(400).json({ message: "Password must be between 8 and 200 characters." });
        }

        const user = new User({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            termsAccepted,
            password: await bcrypt.hash(password, 12)
        });
        await user.save();
        return res.status(201).json({ message: "Account created successfully. You can now sign in." });
    } catch (error) {
        console.error("Signup failed:", error);
        if (error.code === 11000) {
            const duplicateField = Object.keys(error.keyPattern || {})[0];
            return res.status(409).json({
                message: duplicateField === "phone" ? "Phone number already registered." : "Email already registered."
            });
        }
        return res.status(500).json({ message: "Signup failed. Please try again." });
    }
});

module.exports = router;
