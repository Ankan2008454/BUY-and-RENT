const form = document.querySelector("#forgot-password-form");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  const message = document.querySelector("#forgot-password-message");
  button.disabled = true;
  message.textContent = "Sending…";

  try {
    const response = await fetch("/api/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email: new FormData(form).get("email") })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Could not send a reset link. Please try again.");
    message.textContent = result.message;
    form.reset();
  } catch (error) {
    message.textContent = error.message || "Could not send a reset link. Please try again.";
  } finally {
    button.disabled = false;
  }
});
