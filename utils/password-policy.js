const getPasswordErrors = (password) => {
    const value = typeof password === "string" ? password : "";
    const errors = [];
    if (value.length < 7) errors.push("Use at least 7 characters.");
    if (value.length > 20) errors.push("Use no more than 20 characters.");
    if (!/[A-Z]/.test(value)) errors.push("Include at least one uppercase letter (A-Z).");
    if (!/[a-z]/.test(value)) errors.push("Include at least one lowercase letter (a-z).");
    if (!/[0-9]/.test(value)) errors.push("Include at least one number (0-9).");
    if (!/[$#@!]/.test(value)) errors.push("Include at least one special character: $, #, @, or !.");
    return errors;
};

const passwordErrorMessage = (password, label = "Password") => {
    const errors = getPasswordErrors(password);
    return errors.length ? `${label} does not meet the requirements: ${errors.join(" ")}` : null;
};

module.exports = { getPasswordErrors, passwordErrorMessage };
