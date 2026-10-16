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

const passwordResetResponse = "If an account with that email exists, a password reset link will be sent shortly.Check your inbox if it doesn't come check spam folder";
const productionBaseUrl = "https://shuffle.norfox.co.in";

function getAppBaseUrl() {
    const configuredUrl = process.env.APP_BASE_URL?.trim().replace(/\/+$/, "");
    if (!configuredUrl) return process.env.NODE_ENV === "production" ? productionBaseUrl : null;

    try {
        const parsedUrl = new URL(configuredUrl);
        const isLocalHost = parsedUrl.hostname === "localhost" || parsedUrl.hostname === "127.0.0.1" || parsedUrl.hostname === "::1";
        if (process.env.NODE_ENV === "production" && isLocalHost) return productionBaseUrl;
        if (parsedUrl.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && parsedUrl.protocol === "http:")) return null;
        return configuredUrl;
    } catch (_error) {
        return null;
    }
}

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
    const baseUrl = getAppBaseUrl();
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
        const safeResetUrl = resetUrl.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;");
        await transporter.sendMail({
            from,
            to: resetUser.email,
            subject: "Reset your Shuffle password",
            text: `SHUFFLE — Buy it. Rent it. Shuffle it.\n\nReset your password\n\nWe received a request to reset the password for your Shuffle account. Use the link below to choose a new password.\n\n${resetUrl}\n\nThis link expires in 30 minutes and can only be used once. If you did not request a password reset, you can ignore this email.\n\nThe easiest way to find and sell things near you.\nShuffle`,
            html: `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>Reset your Shuffle password</title></head>
<body style="margin:0;padding:0;background:#f4f2ec;color:#202a25;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f4f2ec;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#ffffff;border:1px solid #ded6c4;border-radius:12px;overflow:hidden;">
        <tr><td style="padding:28px 36px 22px;border-bottom:1px solid #eee9df;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
            <td style="padding-right:2px;vertical-align:middle;font-family:Georgia,'Times New Roman',serif;font-size:38px;line-height:34px;font-weight:bold;color:#3e6259;">S</td>
            <td style="vertical-align:middle;font-family:Georgia,'Times New Roman',serif;font-size:29px;line-height:1;font-weight:bold;letter-spacing:-1px;color:#3e6259;">huffle</td>
          </tr></table>
          <div style="padding-top:7px;font-size:12px;line-height:1.5;letter-spacing:1.3px;text-transform:uppercase;color:#7b827b;">Buy it. Rent it. Shuffle it.</div>
        </td></tr>
        <tr><td style="padding:34px 36px 30px;">
          <div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:#a66f1e;">Account security</div>
          <h1 style="margin:10px 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.2;font-weight:normal;color:#202a25;">Reset your password</h1>
          <p style="margin:0 0 22px;font-size:16px;line-height:1.65;color:#5b655f;">We received a request to reset the password for your Shuffle account. Use the button below to choose a new password.</p>
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px;"><tr><td align="center" bgcolor="#3e6259" style="border-radius:6px;">
            <a href="${safeResetUrl}" style="display:inline-block;padding:15px 28px;border:1px solid #3e6259;border-radius:6px;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;">Reset my password</a>
          </td></tr></table>
          <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#5b655f;">This link expires in <strong style="color:#202a25;">30 minutes</strong> and can only be used once.</p>
          <div style="padding:16px;background:#f8f7f3;border-radius:6px;">
            <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#7b827b;">If the button doesn’t work, copy and paste this link into your browser:</p>
            <a href="${safeResetUrl}" style="font-size:12px;line-height:1.6;color:#3e6259;word-break:break-all;">${safeResetUrl}</a>
          </div>
          <p style="margin:24px 0 0;font-size:14px;line-height:1.6;color:#5b655f;">If you didn’t request a password reset, you can safely ignore this email. Your password will remain unchanged.</p>
        </td></tr>
        <tr><td style="padding:20px 36px;background:#faf9f6;border-top:1px solid #eee9df;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 5px;"><tr>
            <td style="padding-right:2px;vertical-align:middle;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:20px;font-weight:bold;color:#3e6259;">S</td>
            <td style="vertical-align:middle;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1;font-weight:bold;color:#3e6259;">huffle</td>
          </tr></table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#7b827b;">The easiest way to find and sell things near you — from furniture to flats, bikes to books.</p>
          <p style="margin:12px 0 0;font-size:11px;color:#929890;">© 2026 Shuffle</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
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
