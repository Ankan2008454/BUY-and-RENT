const mongoose=require("mongoose");
const userSchema=new mongoose.Schema({
    name:{
        type:String,
        required:true
    },
    phone:{
        type:String,
        required:true,
        unique:true
    },
    termsAccepted: {
    type: Boolean,
    required: true
    },
    phoneAccuracyAccepted: {
    type: Boolean,
    default: false
    },
    whatsappOtpConsent: {
    type: Boolean,
    default: false
    },
    phoneVerifiedAt: {
    type: Date,
    default: null
    },
    accountSuspendedAt: {
    type: Date,
    default: null
    },
    passwordChangedAt: {
        type: Date,
        default: null
    },
    passwordResetTokenHash: {
        type: String,
        default: null,
        select: false,
        index: true
    },
    passwordResetExpiresAt: {
        type: Date,
        default: null,
        select: false
    },
    passwordResetSentAt: {
        type: Date,
        default: null,
        select: false
    },
    emailVerifiedAt: {
    type: Date,
    default: null
    },
    email:{
        type:String,
        required:true,
        unique:true
    },
    password:{
        type:String,
        required:true
    }
},{
    timestamps:true
})
module.exports=mongoose.model("User",userSchema);
