// Shared password policy for signup, password changes, and password resets.
window.getPasswordRuleErrors = (password) => {
  const value = typeof password === "string" ? password : "";
  const errors = [];
  if (value.length < 7) errors.push("Use at least 7 characters.");
  if (value.length > 20) errors.push("Use no more than 20 characters.");
  if (!/[A-Z]/.test(value)) errors.push("Include at least one uppercase letter (A–Z).");
  if (!/[a-z]/.test(value)) errors.push("Include at least one lowercase letter (a–z).");
  if (!/[0-9]/.test(value)) errors.push("Include at least one number (0–9).");
  if (!/[$#@!]/.test(value)) errors.push("Include at least one special character: $, #, @, or !.");
  return errors;
};

window.updatePasswordRuleMessage = (input, message) => {
  const errors = window.getPasswordRuleErrors(input.value);
  message.textContent = errors.length ? `Password requirements not met: ${errors.join(" ")}` : "Password meets all requirements.";
  message.classList.toggle("is-error", errors.length > 0);
  message.classList.toggle("is-valid", errors.length === 0);
  input.setCustomValidity(errors.length ? errors.join(" ") : "");
  return errors;
};
