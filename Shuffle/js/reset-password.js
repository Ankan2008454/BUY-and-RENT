const form = document.querySelector("#reset-password-form");
const resetToken = new URLSearchParams(window.location.hash.slice(1)).get("token");
const passwordInput = form?.elements.password;
const passwordRules = document.querySelector("#reset-password-rules");
const updatePasswordRules = () => window.updatePasswordRuleMessage(passwordInput, passwordRules, true);

passwordInput?.addEventListener("input", updatePasswordRules);
passwordInput?.addEventListener("blur", updatePasswordRules);

if (form && !resetToken) {
  document.querySelector("#reset-password-message").textContent = "This password reset link is invalid or has expired. Request a new link.";
  form.querySelector('button[type="submit"]').disabled = true;
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (updatePasswordRules().length) { passwordInput.focus(); return; }
  const button = form.querySelector('button[type="submit"]');
  const message = document.querySelector("#reset-password-message");
  const formData = new FormData(form);
  button.disabled = true;
  message.textContent = "Resetting password…";

  try {
    const response = await fetch("/api/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        token: resetToken,
        password: formData.get("password"),
        confirmPassword: formData.get("confirmPassword")
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Could not reset your password.");
    window.location.assign("/login?reset=success");
  } catch (error) {
    message.textContent = error.message || "Could not reset your password.";
    button.disabled = false;
  }
});
