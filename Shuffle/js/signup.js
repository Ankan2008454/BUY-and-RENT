const signupForm = document.querySelector("#signup-form");

if (signupForm) {
    const passwordInput = signupForm.elements.password;
    const passwordRules = document.querySelector("#signup-password-rules");
    const updatePasswordRules = () => window.updatePasswordRuleMessage(passwordInput, passwordRules, true);
    passwordInput.addEventListener("input", updatePasswordRules);
    passwordInput.addEventListener("blur", updatePasswordRules);
    signupForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (updatePasswordRules().length) { passwordInput.focus(); return; }
        const message = document.querySelector("#signup-message");
        const submitButton = signupForm.querySelector('button[type="submit"]');
        const data = new FormData(signupForm);
        const signup = {
            name: data.get("name"),
            email: data.get("email"),
            phone: data.get("phone"),
            password: data.get("password"),
            termsAccepted: data.get("termsAccepted") === "on",
            phoneAccuracyAccepted: data.get("phoneAccuracyAccepted") === "on"
        };

        submitButton.disabled = true;
        message.textContent = "Creating your account…";
        try {
            const response = await fetch("/api/signup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(signup)
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Could not create your account.");
            window.location.assign("/login?signup=success");
        } catch (error) {
            message.textContent = error.message || "Could not create your account. Please try again.";
        } finally {
            submitButton.disabled = false;
        }
    });
}
