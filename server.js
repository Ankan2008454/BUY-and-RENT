require("dotenv").config();

const mongoose = require("mongoose");
const Listing = require("./models/Listing");
const User = require("./models/User");
const ContactClick = require("./models/ContactClick");
const ListingReport = require("./models/ListingReport");
const PageView = require("./models/PageView");
const PageVisitor = require("./models/PageVisitor");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const { passwordErrorMessage } = require("./utils/password-policy");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const express = require("express");
const authRoutes=require("./routes/auth");
const uploadDirectory = path.join(__dirname, "uploads");
const isVercel = process.env.VERCEL === "1";
if (!isVercel) fs.mkdirSync(uploadDirectory, { recursive: true });

const upload = multer({
    storage: isVercel ? multer.memoryStorage() : multer.diskStorage({
        destination: (_req, _file, callback) => {
            callback(null, uploadDirectory);
        },
        filename: (_req, file, callback) => {
            const extension = path.extname(file.originalname).toLowerCase();
            callback(null, `${crypto.randomUUID()}${extension}`);
        }
    }),
    fileFilter: (_req, file, callback) => {
        if (file.mimetype.startsWith("image/")) {
            callback(null, true);
        } else {
            callback(new Error("Only image files are allowed"));
        }
    },
    limits: {
        files: 8,
        fileSize: isVercel ? 4 * 1024 * 1024 : 10 * 1024 * 1024
    }
});

const app = express();
let databaseConnection;
const ensureDatabaseConnection = async () => {
    if (mongoose.connection.readyState === 1) return;
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not configured");
    if (!databaseConnection) {
        databaseConnection = mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 10000,
            connectTimeoutMS: 10000,
            socketTimeoutMS: 20000,
            maxPoolSize: 10
        })
            .then(() => console.log("MongoDB connected successfully"))
            .catch((error) => {
                databaseConnection = null;
                throw error;
            });
    }
    await databaseConnection;
};

app.use(express.json());
app.use("/api", async (_req, res, next) => {
    try {
        await ensureDatabaseConnection();
        next();
    } catch (error) {
        console.error("MongoDB connection error:", error.message);
        res.status(503).json({ message: "Marketplace data is temporarily unavailable. Check the server database configuration." });
    }
});

app.post("/api/page-views", async (req, res) => {
    const pagePath = req.body?.path;
    if (typeof pagePath !== "string" || pagePath.length > 200 || !/^\/[a-zA-Z0-9/_-]*$/.test(pagePath)) {
        return res.status(400).json({ message: "Invalid page path" });
    }

    let visitorId = readCookie(req, "site_visitor_id");
    if (!visitorId || !/^[a-f0-9-]{36}$/i.test(visitorId)) {
        visitorId = crypto.randomUUID();
        res.cookie("site_visitor_id", visitorId, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            maxAge: 10 * 365 * 24 * 60 * 60 * 1000
        });
    }

    try {
        await PageView.updateOne(
            { path: pagePath },
            { $inc: { totalOpens: 1 }, $setOnInsert: { path: pagePath } },
            { upsert: true }
        ).catch(async (error) => {
            if (error.code !== 11000) throw error;
            await PageView.updateOne({ path: pagePath }, { $inc: { totalOpens: 1 } });
        });

        await PageVisitor.updateOne(
            { path: pagePath, visitorId },
            { $setOnInsert: { path: pagePath, visitorId } },
            { upsert: true }
        ).catch((error) => {
            if (error.code !== 11000) throw error;
        });

        res.sendStatus(204);
    } catch (error) {
        console.error("Failed to record page view:", error);
        res.status(500).json({ message: "Could not record page view" });
    }
});

app.use("/api", authRoutes);

const ADMIN_COOKIE = "shuffle_admin_session";
const USER_COOKIE = "shuffle_user_session";
const adminSessionOptions = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 8 * 60 * 60 * 1000
};
const userSessionOptions = { ...adminSessionOptions };

const readCookie = (req, cookieName) => {
    const cookieHeader = req.headers.cookie || "";
    const cookie = cookieHeader.split(";").map((part) => part.trim())
        .find((part) => part.startsWith(`${cookieName}=`));
    return cookie ? decodeURIComponent(cookie.slice(cookieName.length + 1)) : null;
};

const getSessionUser = async (req) => {
    const token = readCookie(req, USER_COOKIE);
    if (!token || !process.env.JWT_SECRET) return null;
    try {
        const session = jwt.verify(token, process.env.JWT_SECRET);
        if (session.role !== "user" || !mongoose.isValidObjectId(session.sub)) return null;
        const user = await User.findById(session.sub).select("name email phone accountSuspendedAt passwordChangedAt");
        if (user?.passwordChangedAt && session.iat * 1000 < user.passwordChangedAt.getTime()) return null;
        return user;
    } catch (_error) {
        return null;
    }
};

const requireUser = async (req, res, next) => {
    try {
        const user = await getSessionUser(req);
        if (!user) {
            res.clearCookie(USER_COOKIE, { ...userSessionOptions, maxAge: undefined });
            return res.status(401).json({ message: "Please sign in to post an ad." });
        }
        if (user.accountSuspendedAt) {
            res.clearCookie(USER_COOKIE, { ...userSessionOptions, maxAge: undefined });
            return res.status(403).json({ message: "This account has been suspended. Contact support if you think this is a mistake." });
        }
        req.user = user;
        next();
    } catch (error) {
        console.error("Failed to check user session:", error);
        res.status(500).json({ message: "Unable to verify your sign-in." });
    }
};

const requireAdmin = (req, res, next) => {
    const token = readCookie(req, ADMIN_COOKIE);
    if (!token || !process.env.JWT_SECRET) {
        return res.status(401).json({ message: "Admin sign-in required" });
    }

    try {
        const session = jwt.verify(token, process.env.JWT_SECRET);
        if (session.role !== "admin") throw new Error("Invalid admin role");
        next();
    } catch (_error) {
        res.clearCookie(ADMIN_COOKIE, { ...adminSessionOptions, maxAge: undefined });
        res.status(401).json({ message: "Admin session expired. Please sign in again." });
    }
};

app.get("/admin", (req, res) => {
    if (req.query.mode === "100404") {
        return res.sendFile(path.join(__dirname, "Shuffle", "login.html"));
    }
    const token = readCookie(req, ADMIN_COOKIE);
    try {
        if (token && process.env.JWT_SECRET && jwt.verify(token, process.env.JWT_SECRET).role === "admin") {
            return res.sendFile(path.join(__dirname, "Shuffle", "admin.html"));
        }
    } catch (_error) {
        // Invalid or expired sessions are sent to the sign-in form.
    }
    res.redirect("/admin?mode=100404");
});
app.get("/post-ad", async (req, res) => {
    try {
        await ensureDatabaseConnection();
        if (!(await getSessionUser(req))) {
            return res.redirect("/login?next=%2Fpost-ad");
        }
        res.sendFile(path.join(__dirname, "Shuffle", "post-ad.html"));
    } catch (error) {
        console.error("Failed to check sign-in before posting:", error);
        res.redirect("/login?next=%2Fpost-ad");
    }
});

const cleanPageRoutes = {
    "/login": "login.html",
    "/signup": "signup.html",
    "/forgot-password": "forgot-password.html",
    "/reset-password": "reset-password.html",
    "/my-listings": "my-listings.html",
    "/listing": "listing-detail.html"
};
for (const [route, file] of Object.entries(cleanPageRoutes)) {
    app.get(route, (_req, res) => {
        if (route === "/listing" || route === "/my-listings") {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
            res.setHeader("Surrogate-Control", "no-store");
        }
        res.sendFile(path.join(__dirname, "Shuffle", file));
    });
}
app.get("/index.html", (_req, res) => res.redirect(301, "/"));
app.get(/^\/(login|signup|forgot-password|reset-password|my-listings|listing-detail|post-ad|admin)\.html$/, (req, res) => {
    const page = req.path.slice(1, -5);
    const cleanPath = page === "listing-detail" ? "/listing" : `/${page}`;
    res.redirect(301, `${cleanPath}${req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : ""}`);
});

app.post("/api/admin/signin", async (req, res) => {
    const { email, password } = req.body || {};
    if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD_HASH || !process.env.JWT_SECRET) {
        return res.status(503).json({ message: "Admin credentials are not configured on the server." });
    }
    if (typeof email !== "string" || typeof password !== "string" || password.length > 200) {
        return res.status(400).json({ message: "Enter a valid email and password." });
    }

    try {
        const emailMatches = email.trim().toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase();
        const passwordMatches = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH);
        if (!emailMatches || !passwordMatches) {
            return res.status(401).json({ message: "Incorrect admin email or password." });
        }

        const token = jwt.sign({ role: "admin" }, process.env.JWT_SECRET, { expiresIn: "8h" });
        res.cookie(ADMIN_COOKIE, token, adminSessionOptions);
        res.json({ message: "Signed in", redirectTo: "/admin" });
    } catch (error) {
        console.error("Admin sign-in failed:", error);
        res.status(500).json({ message: "Unable to sign in right now." });
    }
});

app.post("/api/admin/signout", (_req, res) => {
    res.clearCookie(ADMIN_COOKIE, { ...adminSessionOptions, maxAge: undefined });
    res.json({ redirectTo: "/admin?mode=100404" });
});

app.post("/api/logout", (_req, res) => {
    res.clearCookie(USER_COOKIE, { ...userSessionOptions, maxAge: undefined });
    res.json({ message: "Signed out" });
});

const removeListingPhotos = async (photos = []) => {
    const uploadRoot = path.resolve(uploadDirectory);
    await Promise.all(photos.map(async (photo) => {
        if (typeof photo === "string" && photo.startsWith("https://") && photo.includes(".blob.vercel-storage.com/")) {
            try {
                const { del } = require("@vercel/blob");
                await del(photo);
            } catch (error) {
                console.error("Failed to remove listing photo from Blob:", error);
            }
            return;
        }
        if (typeof photo !== "string" || !photo.startsWith("/uploads/")) return;
        const filename = path.basename(photo);
        const filePath = path.resolve(uploadRoot, filename);
        if (!filePath.startsWith(`${uploadRoot}${path.sep}`)) return;
        try {
            await fs.promises.unlink(filePath);
        } catch (error) {
            if (error.code !== "ENOENT") console.error("Failed to remove listing photo:", error);
        }
    }));
};

const verifyUserPassword = async (user, password) => {
    if (typeof password !== "string" || !password || password.length > 200) return false;
    try {
        if (await bcrypt.compare(password, user.password)) return true;
    } catch (_error) {
        // Older accounts may still have a plaintext password.
    }
    return user.password === password;
};

app.get("/api/my/account", requireUser, (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json({ user: { name: req.user.name, email: req.user.email, phone: req.user.phone } });
});
app.patch("/api/my/account/name", requireUser, async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name || name.length > 100) return res.status(400).json({ message: "Enter a username up to 100 characters long." });
    try {
        await User.updateOne({ _id: req.user._id }, { $set: { name } });
        res.json({ message: "Username updated.", name });
    } catch (error) {
        console.error("Failed to update username:", error);
        res.status(500).json({ message: "Could not update your username." });
    }
});

app.patch("/api/my/account/password", requireUser, async (req, res) => {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};
    const passwordError = passwordErrorMessage(newPassword, "Your new password");
    if (passwordError) return res.status(400).json({ message: passwordError });
    if (newPassword !== confirmPassword) return res.status(400).json({ message: "The new passwords do not match." });
    try {
        const user = await User.findById(req.user._id).select("password");
        if (!user || !(await verifyUserPassword(user, currentPassword))) {
            return res.status(401).json({ message: "Your current password is incorrect." });
        }
        const changedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
        await User.updateOne(
            { _id: user._id },
            {
                $set: { password: await bcrypt.hash(newPassword, 12), passwordChangedAt: changedAt },
                $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 }
            }
        );
        res.clearCookie(USER_COOKIE, { ...userSessionOptions, maxAge: undefined });
        res.json({ message: "Password updated. Sign in again with your new password.", redirectTo: "/login" });
    } catch (error) {
        console.error("Failed to update password:", error);
        res.status(500).json({ message: "Could not update your password." });
    }
});

app.delete("/api/my/account", requireUser, async (req, res) => {
    const { password, confirmation } = req.body || {};
    if (confirmation !== "DELETE") return res.status(400).json({ message: "Type DELETE to confirm permanent account deletion." });
    try {
        const user = await User.findById(req.user._id).select("password");
        if (!user || !(await verifyUserPassword(user, password))) {
            return res.status(401).json({ message: "Your password is incorrect. Your account was not deleted." });
        }
        const listings = await Listing.find({ seller: req.user._id }).select("photos").lean();
        await Listing.deleteMany({ seller: req.user._id });
        await removeListingPhotos(listings.flatMap((listing) => listing.photos || []));
        await User.deleteOne({ _id: req.user._id });
        res.clearCookie(USER_COOKIE, { ...userSessionOptions, maxAge: undefined });
        res.json({ message: "Your account and listings have been permanently deleted.", redirectTo: "/" });
    } catch (error) {
        console.error("Failed to delete user account:", error);
        res.status(500).json({ message: "Could not delete your account. Please try again." });
    }
});

app.delete("/api/admin/listings/:id", requireAdmin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID" });
    }
    try {
        const listing = await Listing.findById(req.params.id).select("photos");
        if (!listing) return res.status(404).json({ message: "Listing not found" });
        await ContactClick.deleteMany({ listing: listing._id });
        await ListingReport.deleteMany({ listing: listing._id });
        await Listing.deleteOne({ _id: listing._id });
        await removeListingPhotos(listing.photos);
        res.json({ message: "Listing deleted" });
    } catch (error) {
        console.error("Failed to delete listing:", error);
        res.status(500).json({ message: "Failed to delete listing" });
    }
});

app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid user ID" });
    }
    try {
        const user = await User.findById(req.params.id).select("_id");
        if (!user) return res.status(404).json({ message: "User not found" });
        const listings = await Listing.find({ seller: user._id }).select("photos").lean();
        const ownedListingIds = listings.map((listing) => listing._id);
        await ListingReport.deleteMany({ $or: [{ reporter: user._id }, { listing: { $in: ownedListingIds } }] });
        await Listing.deleteMany({ seller: user._id });
        await user.deleteOne();
        await removeListingPhotos(listings.flatMap((listing) => listing.photos || []));
        res.json({ message: "User and their listings deleted" });
    } catch (error) {
        console.error("Failed to delete user:", error);
        res.status(500).json({ message: "Failed to delete user" });
    }
});

app.use((req, res, next) => {
    if (["/js/listings.js", "/js/my-listings.js"].includes(req.path)) {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
        res.setHeader("Surrogate-Control", "no-store");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
    }
    next();
});
app.use(express.static(path.join(__dirname, "Shuffle")));
app.use("/img", express.static(path.join(__dirname, "img")));
app.use("/uploads", express.static(uploadDirectory));

app.get("/", (_req, res) => {
    res.sendFile(path.join(__dirname, "Shuffle", "index.html"));
});
app.get("/about", (_req, res) => {
    res.sendFile(path.join(__dirname, "Shuffle", "about.html"));
});

app.post("/api/post", requireUser, upload.array("photos", 8), async (req, res) => {
    const uploadedBlobUrls = [];
    try {
        const files = req.files || [];
        if (isVercel && files.length && !process.env.BLOB_READ_WRITE_TOKEN) {
            return res.status(503).json({ message: "Photo uploads are not configured on the website yet. Please try again later." });
        }
        if (isVercel && files.reduce((total, file) => total + file.size, 0) > 4 * 1024 * 1024) {
            return res.status(413).json({ message: "Please keep all selected photos under 4 MB total on Vercel." });
        }
        let photos;
        if (isVercel) {
            const { put } = require("@vercel/blob");
            photos = [];
            for (const file of files) {
                const extension = path.extname(file.originalname).toLowerCase() || ".jpg";
                const blob = await put(`listings/${crypto.randomUUID()}${extension}`, file.buffer, {
                    access: "public",
                    contentType: file.mimetype
                });
                photos.push(blob.url);
                uploadedBlobUrls.push(blob.url);
            }
        } else {
            photos = files.map((file) => `/uploads/${file.filename}`);
        }

        const listing = new Listing({
            title: req.body.title,
            price: req.body.price,
            listingType: req.body.listing_type === "rent" ? "rent" : "sale",
            location: req.body.location,
            description: req.body.description,
            seller: req.user._id,
            photos,
            category: req.body.category
        });

        await listing.save();

        res.json({
            message: "Ad received successfully",
            listing
        });
    } catch (error) {
        console.error("Failed to save ad:", error);
        if (uploadedBlobUrls.length) {
            removeListingPhotos(uploadedBlobUrls).catch((cleanupError) => {
                console.error("Failed to clean up photos after a rejected listing:", cleanupError);
            });
        }

        res.status(500).json({
            message: "Failed to save ad"
        });
    }
});

app.get("/api/listings", async (_req, res) => {
    try {
        const listings = await Listing.find({ status: { $in: ["active", null] } })
            .sort({ createdAt: 1, _id: 1 });
        res.json(listings);
    } catch (error) {
        console.error("Failed to fetch listings:", error);

        res.status(500).json({
            message: "Failed to fetch listings"
        });
    }
});

app.get("/api/my/listings", requireUser, async (req, res) => {
    try {
        const [selling, bought] = await Promise.all([
            Listing.find({ seller: req.user._id })
                .sort({ createdAt: -1, _id: -1 })
                .lean(),
            Listing.find({ status: "sold", soldTo: req.user._id })
                .sort({ soldAt: -1, _id: -1 })
                .populate("seller", "name")
                .lean()
        ]);
        res.json({ selling, bought });
    } catch (error) {
        console.error("Failed to fetch user's listings:", error);
        res.status(500).json({ message: "Could not load your listings." });
    }
});

app.patch("/api/my/listings/:id", requireUser, upload.array("photos", 8), async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID." });
    }

    const { title, description, category, location, listing_type: listingType } = req.body || {};
    const price = Number(req.body?.price);
    const files = req.files || [];
    if (isVercel && files.length && !process.env.BLOB_READ_WRITE_TOKEN) {
        return res.status(503).json({ message: "Photo uploads are not configured on the website yet. Please try again later." });
    }
    const discardLocalUploads = async () => {
        if (!isVercel && files.length) await removeListingPhotos(files.map((file) => `/uploads/${file.filename}`));
    };
    const allowedCategories = ["Electronics", "Furniture", "Vehicles", "Mobiles", "Fashion", "Books", "Accessories"];
    const allowedLocations = Array.from({ length: 14 }, (_, index) => `Hall ${index + 1}`);
    if (typeof title !== "string" || !title.trim() || title.trim().length > 200) {
        await discardLocalUploads();
        return res.status(400).json({ message: "Enter a title of up to 200 characters." });
    }
    if (typeof description !== "string" || !description.trim() || description.trim().length > 5000) {
        await discardLocalUploads();
        return res.status(400).json({ message: "Enter a description of up to 5,000 characters." });
    }
    if (!allowedCategories.includes(category)) { await discardLocalUploads(); return res.status(400).json({ message: "Choose a valid category." }); }
    if (!allowedLocations.includes(location)) { await discardLocalUploads(); return res.status(400).json({ message: "Choose a valid hall." }); }
    if (!Number.isFinite(price) || price < 0) { await discardLocalUploads(); return res.status(400).json({ message: "Enter a valid price." }); }
    if (!["sale", "rent"].includes(listingType)) { await discardLocalUploads(); return res.status(400).json({ message: "Choose sale or rent for this listing." }); }
    if (files.reduce((total, file) => total + file.size, 0) > 4 * 1024 * 1024) {
        await discardLocalUploads();
        return res.status(413).json({ message: "Please keep replacement photos under 4 MB total." });
    }

    const uploadedPhotos = [];
    try {
        const listing = await Listing.findOne({ _id: req.params.id, seller: req.user._id });
        if (!listing) {
            await discardLocalUploads();
            return res.status(404).json({ message: "Listing not found in your selling list." });
        }

        if (files.length) {
            if (isVercel) {
                const { put } = require("@vercel/blob");
                for (const file of files) {
                    const extension = path.extname(file.originalname).toLowerCase() || ".jpg";
                    const blob = await put(`listings/${crypto.randomUUID()}${extension}`, file.buffer, {
                        access: "public",
                        contentType: file.mimetype
                    });
                    uploadedPhotos.push(blob.url);
                }
            } else {
                uploadedPhotos.push(...files.map((file) => `/uploads/${file.filename}`));
            }
        }

        const previousPhotos = listing.photos || [];
        listing.title = title.trim();
        listing.description = description.trim();
        listing.category = category;
        listing.location = location;
        listing.listingType = listingType;
        listing.price = price;
        if (files.length) listing.photos = uploadedPhotos;
        await listing.save();

        res.json({ message: "Your listing was updated.", listing });
        if (files.length) {
            removeListingPhotos(previousPhotos).catch((cleanupError) => {
                console.error("Failed to clean up replaced listing photos:", cleanupError);
            });
        }
        return;
    } catch (error) {
        console.error("Failed to edit listing:", error);
        if (uploadedPhotos.length) {
            removeListingPhotos(uploadedPhotos).catch((cleanupError) => {
                console.error("Failed to clean up photos after a failed listing edit:", cleanupError);
            });
        }
        else await discardLocalUploads();
        return res.status(500).json({ message: "Could not update this listing. Please try again." });
    }
});

app.post("/api/listings/:id/reports", requireUser, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid listing ID." });
    const allowedReasons = ["scam", "prohibited", "misleading", "duplicate", "other"];
    const reason = typeof req.body?.reason === "string" ? req.body.reason : "";
    const details = typeof req.body?.details === "string" ? req.body.details.trim().slice(0, 1000) : "";
    if (!allowedReasons.includes(reason)) return res.status(400).json({ message: "Choose a reason for your report." });
    try {
        const listing = await Listing.findById(req.params.id).select("seller");
        if (!listing) return res.status(404).json({ message: "Listing not found." });
        if (String(listing.seller) === String(req.user._id)) return res.status(403).json({ message: "You can’t report your own listing." });
        const existing = await ListingReport.findOne({ listing: listing._id, reporter: req.user._id, status: "open" });
        if (existing) return res.status(409).json({ message: "You have already reported this listing. Our team will review it." });
        await ListingReport.create({ listing: listing._id, reporter: req.user._id, reason, details });
        res.status(201).json({ message: "Thanks. Your report has been sent to our team for review." });
    } catch (error) {
        console.error("Failed to report listing:", error);
        res.status(500).json({ message: "Could not submit your report. Please try again." });
    }
});

app.patch("/api/my/listings/:id/sold", requireUser, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID." });
    }
    try {
        const listing = await Listing.findOneAndUpdate(
            { _id: req.params.id, seller: req.user._id, status: { $in: ["active", null] } },
            { $set: { status: "sold", soldAt: new Date(), soldTo: null } },
            { new: true }
        );
        if (listing) return res.json({ message: "Your listing is marked as sold." });

        const ownedListing = await Listing.exists({ _id: req.params.id, seller: req.user._id });
        if (!ownedListing) return res.status(404).json({ message: "Listing not found in your selling list." });
        return res.status(409).json({ message: "This listing is no longer active." });
    } catch (error) {
        console.error("Failed to mark listing sold:", error);
        return res.status(500).json({ message: "Could not mark this listing as sold." });
    }
});

app.get("/api/admin/dashboard", requireAdmin, async (_req, res) => {
    try {
        const withDashboardTimeout = (promise, label, timeoutMs = 2500) => {
            let timeoutId;
            const timeout = new Promise((_, reject) => {
                timeoutId = setTimeout(() => reject(new Error(`Timed out loading ${label}.`)), timeoutMs);
            });
            return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
        };
        const [totalListings, totalUsers, needsReview, listings, users] = await Promise.all([
            Listing.countDocuments(),
            User.countDocuments(),
            Listing.countDocuments({ status: "pending" }),
            Listing.find()
                .sort({ createdAt: -1, _id: -1 })
                .limit(8)
                .select("title category price location status createdAt")
                .lean(),
            User.find()
                .sort({ createdAt: -1, _id: -1 })
                .limit(8)
                .select("name email phone createdAt accountSuspendedAt")
                .lean()
        ]);

        const optionalResults = await Promise.allSettled([
            withDashboardTimeout(ContactClick.find()
                .sort({ createdAt: -1, _id: -1 })
                .limit(20)
                .populate("listing", "title")
                .populate("buyer", "name email phone")
                .lean(), "contact activity"),
            withDashboardTimeout(ListingReport.find()
                .sort({ status: 1, createdAt: -1, _id: -1 })
                .limit(100)
                .populate("listing", "title category status")
                .populate("reporter", "name email")
                .lean(), "reports"),
            withDashboardTimeout(PageView.find().sort({ path: 1 }).select("path totalOpens").lean(), "page views"),
            withDashboardTimeout(PageVisitor.aggregate([
                { $group: { _id: "$path", uniqueVisitors: { $sum: 1 } } }
            ]), "unique visitors")
        ]);
        const [contactClicksResult, reportsResult, pageViewsResult, pageVisitorsResult] = optionalResults;
        const optionalData = (result, label) => {
            if (result.status === "fulfilled") return result.value;
            console.error(`Could not load admin ${label}:`, result.reason);
            return [];
        };
        const contactClicks = optionalData(contactClicksResult, "contact activity");
        const reports = optionalData(reportsResult, "reports");
        const pageViews = optionalData(pageViewsResult, "page views");
        const pageVisitors = optionalData(pageVisitorsResult, "unique visitors");

        let listingStorage = null;
        try {
            const [listingCollectionStats, listingDocumentStats] = await withDashboardTimeout(Promise.all([
                mongoose.connection.db.command({ collStats: Listing.collection.collectionName, scale: 1 }),
                Listing.aggregate([
                    { $group: { _id: null, documentBytes: { $sum: { $bsonSize: "$$ROOT" } }, count: { $sum: 1 } } }
                ])
            ]), "listing storage estimate");
            const listingDocumentBytes = listingDocumentStats[0]?.documentBytes || 0;
            const listingIndexBytes = listingCollectionStats.totalIndexSize || 0;
            listingStorage = {
                bytes: listingDocumentBytes + listingIndexBytes,
                documentBytes: listingDocumentBytes,
                indexBytes: listingIndexBytes,
                listings: listingDocumentStats[0]?.count || 0,
                databaseLimitBytes: 512 * 1024 * 1024
            };
        } catch (error) {
            console.error("Could not calculate listing storage:", error);
        }

        const visitorsByPath = new Map(pageVisitors.map((row) => [row._id, row.uniqueVisitors]));
        const pageViewStats = pageViews.map((row) => ({
            path: row.path,
            totalOpens: row.totalOpens,
            uniqueVisitors: visitorsByPath.get(row.path) || 0
        }));
        res.json({
            stats: { totalListings, totalUsers, needsReview },
            listings,
            users,
            contactClicks,
            reports,
            pageViews: pageViewStats,
            listingStorage
        });
    } catch (error) {
        console.error("Failed to fetch admin dashboard:", error);
        res.status(500).json({ message: "Failed to load admin dashboard" });
    }
});

app.patch("/api/admin/reports/:id/reviewed", requireAdmin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid report ID." });
    try {
        const report = await ListingReport.findByIdAndUpdate(req.params.id, { $set: { status: "reviewed" } }, { new: true });
        if (!report) return res.status(404).json({ message: "Report not found." });
        res.json({ message: "Report marked as reviewed." });
    } catch (error) {
        console.error("Failed to update listing report:", error);
        res.status(500).json({ message: "Could not update report status." });
    }
});

app.patch("/api/admin/listings/:id/sold", requireAdmin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID." });
    }
    try {
        const listing = await Listing.findOneAndUpdate(
            { _id: req.params.id, status: { $in: ["active", null] } },
            { $set: { status: "sold", soldAt: new Date(), soldTo: null } },
            { new: true }
        );
        if (listing) return res.json({ message: "Listing marked as sold." });

        const existingListing = await Listing.exists({ _id: req.params.id });
        if (!existingListing) return res.status(404).json({ message: "Listing not found." });
        return res.status(409).json({ message: "This listing is no longer active." });
    } catch (error) {
        console.error("Admin failed to mark listing sold:", error);
        return res.status(500).json({ message: "Could not mark this listing as sold." });
    }
});

app.patch("/api/admin/users/:id/suspension", requireAdmin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid user ID" });
    }
    if (typeof req.body?.suspended !== "boolean") {
        return res.status(400).json({ message: "Choose whether to suspend or restore this account." });
    }
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: "User not found" });
        user.accountSuspendedAt = req.body.suspended ? (user.accountSuspendedAt || new Date()) : null;
        await user.save();
        res.json({ message: req.body.suspended ? "Account suspended" : "Account restored" });
    } catch (error) {
        console.error("Failed to update account suspension:", error);
        res.status(500).json({ message: "Failed to update account status" });
    }
});
app.get("/api/listings/:id",async(req,res)=>{
    try{
        const listing=await Listing.findById(req.params.id).populate("seller", "name createdAt");
        if(!listing)
        {
            return res.status(404).json({
                message:"Listing not found"
            })
        }
        const listingData = listing.toObject();
        delete listingData.soldTo;
        const viewer = await getSessionUser(req);
        listingData.isOwner = Boolean(viewer && String(viewer._id) === String(listing.seller?._id));
        listingData.isAuthenticated = Boolean(viewer);
        res.json(listingData);
    }
    catch(error)
    {
        console.error("Failed to fetch listing:",error)
        res.status(500).json({
            message:"Failed to fetch lising"
        })
    }
})
app.post("/api/listings/:id/contact-click", async (req, res) => {
    const { action, buyerHall } = req.body || {};
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID" });
    }
    if (!["show_phone", "call"].includes(action)) {
        return res.status(400).json({ message: "Invalid contact action" });
    }
    if (!/^Hall (?:[1-9]|1[0-4])$/.test(buyerHall || "")) {
        return res.status(400).json({ message: "Select your hall before contacting the seller." });
    }
    try {
        const listing = await Listing.findById(req.params.id).populate("seller", "name phone");
        if (!listing) return res.status(404).json({ message: "Listing not found" });
        if (listing.status === "sold") return res.status(409).json({ message: "This listing has been marked as sold." });
        const buyer = await getSessionUser(req);
        if (!buyer) {
            return res.status(401).json({ message: "Please sign in before buying or contacting the seller." });
        }
        if (String(buyer._id) === String(listing.seller?._id)) {
            return res.status(403).json({ message: "You can’t buy or contact yourself about your own listing." });
        }
        await ContactClick.create({
            listing: listing._id,
            buyer: buyer?._id || null,
            action,
            buyerHall
        });
        res.json({
            sellerName: listing.seller?.name || "Seller",
            phone: listing.seller?.phone || null
        });
    } catch (error) {
        console.error("Failed to record contact click:", error);
        res.status(500).json({ message: "Could not record this contact action" });
    }
});
app.post("/api/login",async(req,res)=>{
    try{
        const {email,password}=req.body || {};
        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({ message: "Enter your email and password." });
        }
        const normalizedEmail = email.trim().toLowerCase();
        const user=await User.findOne({email: normalizedEmail});
        if(!user)
        {
            return res.status(404).json({
                message:"User not found"
            })
        }
        if (user.accountSuspendedAt) {
            return res.status(403).json({ message: "This account has been suspended. Contact support if you think this is a mistake." });
        }
        let passwordMatches = false;
        try {
            passwordMatches = await bcrypt.compare(password, user.password);
        } catch (_error) {
            // Older accounts stored plaintext passwords; migrate them after a successful sign-in.
        }
        if (!passwordMatches && user.password === password) {
            passwordMatches = true;
            user.password = await bcrypt.hash(password, 12);
            await User.updateOne({ _id: user._id }, { $set: { password: user.password } });
        }
        if(!passwordMatches) {
            return res.status(401).json({
                message:"Incorrect password"
            })
        }
        if (!process.env.JWT_SECRET) {
            return res.status(503).json({ message: "Sign-in sessions are not configured on the server." });
        }
        const sessionToken = jwt.sign(
            { sub: user._id.toString(), role: "user" },
            process.env.JWT_SECRET,
            { expiresIn: "8h" }
        );
        res.cookie(USER_COOKIE, sessionToken, userSessionOptions);
        res.json({
            message:"Login successful",
            user:{
                name:user.name,
                email:user.email,
                phone:user.phone
            }
        })
    }catch (error) {
    console.error("Actual error while saving listing:", error);

    res.status(500).json({
        message: "Failed to save ad"
    });
}
})
app.use((req, res, next) => {
    if (req.method !== "GET" || !req.accepts("html")) return next();
    res.status(404).sendFile(path.join(__dirname, "Shuffle", "404.html"));
});
/*app.post("/api/send-otp",(req,res)=>{
    const{phone}=req.body;
    if(!phone){
        return res.status(400).json({
            success:false,
            message:"Phone number is required"
        })
    }
    const otp=generateOTP();
    console.log("OTP:",otp);
    res.json({
        success:true,
        message:"OTP generated successfully"
    })
})
    */
   
if (require.main === module) {
    const port = process.env.PORT || 5000;
    app.listen(port, () => console.log(`Server connected on port ${port}`));
}

module.exports = app;
