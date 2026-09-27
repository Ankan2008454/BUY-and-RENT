require("dotenv").config();
const mongoose=require("mongoose");
const Listing = require("./models/Listing");
mongoose.connect(process.env.MONGO_URI)
    .then(()=>{
        console.log("MongoDB connected successfully")
    })
    .catch((err)=>{
        console.log("MongoDB connection error:",err)
    })
const express=require("express")
const app=express();
app.use(express.json())
const path = require("path");
app.use(express.static(path.join(__dirname, "Shuffle")));;
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "Shuffle", "index.html"));
});
app.post("/api/post",async (req,res)=>{
    try{
        const listing=new Listing({
            title: req.body.title,
            price: req.body.price,
            location: req.body.location,
            description: req.body.description,
            photos: req.body.photos,
            category: req.body.category
        });
    
    await listing.save();
    res.json({
        message:"Ad recieved successfully",
        listing:listing
    })
}
catch(error)
{
    console.log(error)
    res.status(500).json({
        message:"Failed to save ad"
    });
}
})
app.get("/api/listings",async(req,res)=>{
    try{
        const listings=await Listing.find();
        res.json(listings);
    }catch(error)
    {
        console.log(error)
        res.status(500).json({
            message:"Failed to fetch listings"
        })
    }
})
module.exports = app;