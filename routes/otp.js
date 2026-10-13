const express=require("express")
const router=express.Router()
const otpStore=new Map();
router.post("/send",(req,res)=>{
    const{phone}=req.body;
    if(!phone){
        return res.status(400).json({
            success:false,
            message:"Phone no is required"
        })
    }
    const otp=Math.floor(100000+Math.random()*900000).toString();
    otpStore.set(phone,{
        otp:otp,
        expiresAt:Date.now()+5*60*1000
    })
    console.log(`OTP for ${phone}: ${otp}`);
    res.json({
        success:true,
        message:"OTP generated"
    })
    router.post("/verify", (req, res) => {
    const { phone, otp } = req.body;
    const stored = otpStore.get(phone);
    if (!stored) {
        return res.status(400).json({
            success: false,
            message: "OTP not found or expired"
        });
    }
    if (Date.now() > stored.expiresAt) {
        otpStore.delete(phone);
        return res.status(400).json({
            success: false,
            message: "OTP expired"
        });
    }
    if (stored.otp !== otp) {
        return res.status(400).json({
            success: false,
            message: "Invalid OTP"
        });
    }
    otpStore.delete(phone);

    res.json({
        success: true,
        message: "OTP verified"
    });
});
}) 
module.exports = router;