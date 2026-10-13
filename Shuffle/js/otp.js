const phoneNumber = sessionStorage.getItem("otpPhone");
if (!phoneNumber) {
    window.location.href = "/login.html";
}
const otpInputs = document.querySelectorAll(".otp-inputs input");
const otpForm = document.querySelector("#otp-form");
const resendBtn = document.querySelector("#resend-btn");
otpInputs.forEach((input, index) => {
    input.addEventListener("input", () => {
        input.value = input.value.replace(/\D/g, "");
        if (input.value && index < otpInputs.length - 1) {
            otpInputs[index + 1].focus();
        }
    });
});

async function sendOTP() {
    let identifier = phoneNumber;

    if (identifier.length === 10) {
        identifier = "91" + identifier;
    }

    console.log("Sending OTP to:", identifier);

    try {
        const response = await fetch("/api/otp/send", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                phone: identifier
            })
        });

        const result = await response.json();

        console.log("OTP response:", result);

        if (!result.success) {
            alert(result.message);
            return;
        }

        console.log("OTP generated successfully");

    } catch (error) {
        console.error("OTP error:", error);
        alert("Unable to send OTP");
    }
}
sendOTP();
otpForm.addEventListener("submit", (event) => {
    event.preventDefault();
    let otp = "";
    otpInputs.forEach(input => {
        otp += input.value;
    });
    if (otp.length !== 6) {
        alert("Enter the 6-digit OTP");
        return;
    }
    console.log("Entered OTP:", otp);
    
});
resendBtn.addEventListener("click", () => {
    console.log("Resending OTP...");
    sendOTP();
});