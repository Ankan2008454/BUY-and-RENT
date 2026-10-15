const express = require("express");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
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

const passwordResetResponse = "If an account with that email exists, a password reset link will be sent shortly.";

function getMailTransport() {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) return null;

    const port = Number(SMTP_PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null;

    return nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: process.env.SMTP_SECURE === "true" || port === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS }
    });
}

router.post("/forgot-password", async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const baseUrl = process.env.APP_BASE_URL?.trim().replace(/\/+$/, "");
    const transporter = getMailTransport();
    const from = process.env.SMTP_FROM || process.env.SMTP_USER;

    if (!baseUrl || !transporter || !from) {
        return res.status(503).json({ message: "Password reset email is not configured on the server." });
    }
    if (!email) return res.json({ message: passwordResetResponse });

    let tokenHash;
    try {
        const user = await User.findOne({ email }).select("_id email").lean();
        if (!user) return res.json({ message: passwordResetResponse });

        const token = crypto.randomBytes(32).toString("hex");
        tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        const now = new Date();
        const resetUser = await User.findOneAndUpdate(
            {
                _id: user._id,
                $or: [
                    { passwordResetSentAt: { $exists: false } },
                    { passwordResetSentAt: null },
                    { passwordResetSentAt: { $lte: new Date(now.getTime() - 60 * 1000) } }
                ]
            },
            {
                $set: {
                    passwordResetTokenHash: tokenHash,
                    passwordResetExpiresAt: new Date(now.getTime() + 30 * 60 * 1000),
                    passwordResetSentAt: now
                }
            },
            { new: true }
        ).select("email");
        if (!resetUser) return res.json({ message: passwordResetResponse });

        const resetUrl = `${baseUrl}/reset-password.html#token=${encodeURIComponent(token)}`;
        await transporter.sendMail({
            from,
            to: resetUser.email,
            subject: "Reset your Shuffle password",
            text: `Use this link to reset your Shuffle password. It expires in 30 minutes and can only be used once:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
            html: `<p>Use the link below to reset your Shuffle password. It expires in 30 minutes and can only be used once.</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`
        });
        return res.json({ message: passwordResetResponse });
    } catch (error) {
        if (tokenHash) {
            await User.updateOne(
                { passwordResetTokenHash: tokenHash },
                { $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } }
            ).catch(() => {});
        }
        console.error("Password reset email could not be sent:", error.message);
        return res.json({ message: passwordResetResponse });
    }
});

router.post("/reset-password", async (req, res) => {
    const { token, password, confirmPassword } = req.body || {};
    if (typeof token !== "string" || !/^[a-f\d]{64}$/i.test(token)) {
        return res.status(400).json({ message: "This password reset link is invalid or has expired." });
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 200) {
        return res.status(400).json({ message: "Your new password must be between 8 and 200 characters." });
    }
    if (password !== confirmPassword) {
        return res.status(400).json({ message: "The passwords do not match." });
    }

    try {
        const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        const passwordHash = await bcrypt.hash(password, 12);
        const changedAt = new Date();
        const user = await User.findOneAndUpdate(
            { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: changedAt } },
            {
                $set: { password: passwordHash, passwordChangedAt: changedAt },
                $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 }
            },
            { new: true }
        ).select("_id");

        if (!user) return res.status(400).json({ message: "This password reset link is invalid or has expired." });
        return res.json({ message: "Your password has been reset. You can now sign in." });
    } catch (error) {
        console.error("Password reset failed:", error.message);
        return res.status(500).json({ message: "Could not reset your password. Please try again." });
    }
});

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
