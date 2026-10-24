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

window.updatePasswordRuleMessage = (input, message, showErrors = false) => {
  const errors = window.getPasswordRuleErrors(input.value);
  const rules = [
    { text: "Use 7 to 20 characters.", test: (value) => value.length >= 7 && value.length <= 20 },
    { text: "Include at least one uppercase letter (A–Z).", test: (value) => /[A-Z]/.test(value) },
    { text: "Include at least one lowercase letter (a–z).", test: (value) => /[a-z]/.test(value) },
    { text: "Include at least one number (0–9).", test: (value) => /[0-9]/.test(value) },
    { text: "Include at least one special character: $, #, @, or !.", test: (value) => /[$#@!]/.test(value) }
  ];
  message.replaceChildren(...rules.map((rule) => {
    const item = document.createElement("li");
    item.textContent = rule.text;
    item.classList.toggle("is-error", showErrors && !rule.test(input.value));
    item.classList.toggle("is-valid", rule.test(input.value));
    return item;
  }));
  message.setAttribute("aria-label", errors.length ? `Password has ${errors.length} unmet requirement${errors.length === 1 ? "" : "s"}.` : "Password meets all requirements.");
  return errors;
};
