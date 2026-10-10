const express=require("express");
const router=express.Router();
const User=require("../models/User");
router.post("/signup",async(req,res)=>{
    try{
        const {name,email,phone,password}=req.body;
        const user=new User({
            name,
            email,
            phone,
            password
        })
        await user.save();
        res.status(201).json({
            message:"User registered successfully"
        })
    }catch (error) {
    console.error(error);

    if (error.code === 11000) {
        return res.status(409).json({
            message: "Email already registered"
        });
    }

    res.status(500).json({
        message: "Signup failed"
    });
}
})
module.exports=router;