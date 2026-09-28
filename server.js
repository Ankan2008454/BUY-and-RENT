require("dotenv").config();

const mongoose = require("mongoose");
const Listing = require("./models/Listing");
const User = require("./models/User");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");
const express = require("express");


const uploadDirectory = path.join(__dirname, "uploads");
fs.mkdirSync(uploadDirectory, { recursive: true });

const upload = multer({
    storage: multer.diskStorage({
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
        fileSize: 10 * 1024 * 1024
    }
});

mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB connected successfully");
    })
    .catch((error) => {
        console.error("MongoDB connection error:", error);
    });

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "Shuffle")));
app.use("/uploads", express.static(uploadDirectory));

app.get("/", (_req, res) => {
    res.sendFile(path.join(__dirname, "Shuffle", "index.html"));
});

app.post("/api/post", upload.array("photos", 8), async (req, res) => {
    try {
        const listing = new Listing({
            title: req.body.title,
            price: req.body.price,
            location: req.body.location,
            description: req.body.description,
            photos: (req.files || []).map(
                (file) => `/uploads/${file.filename}`
            ),
            category: req.body.category
        });

        await listing.save();

        res.json({
            message: "Ad received successfully",
            listing
        });
    } catch (error) {
        console.error("Failed to save ad:", error);

        res.status(500).json({
            message: "Failed to save ad"
        });
    }
});

app.get("/api/listings", async (_req, res) => {
    try {
        const listings = await Listing.find();
        res.json(listings);
    } catch (error) {
        console.error("Failed to fetch listings:", error);

        res.status(500).json({
            message: "Failed to fetch listings"
        });
    }
});
app.post("/api/signup",async(req,res)=>{
    try
    {
        const user=new User({
            name:req.body.name,
            email:req.body.email,
            phone:req.body.phone,
            password:req.body.password
        })
        await user.save();
        res.json({
            message:"Account created successfully"
        })
    }
    catch(error)
    {
        cosole.log(error);
        res.status(500).json({
            message:"Failed to create account"
        })
    }
})
app.listen(5000, () => {
    console.log("Server connected on port 5000");
});