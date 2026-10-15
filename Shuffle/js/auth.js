const loginForm=document.querySelector("#login-form");
if(loginForm)
{
    const loginMessage = document.querySelector("#login-message");
    if (loginMessage && new URLSearchParams(window.location.search).get("signup") === "success") {
        loginMessage.textContent = "Account created. Please sign in.";
    }
    if (loginMessage && new URLSearchParams(window.location.search).get("reset") === "success") {
        loginMessage.textContent = "Your password has been reset. Please sign in.";
    }
    const adminSignIn = window.location.pathname === "/admin" &&
        new URLSearchParams(window.location.search).get("mode") === "100404";
    const requestedNext = new URLSearchParams(window.location.search).get("next") || "";
    const returnToPostAd = requestedNext === "/post-ad.html";
    const returnToMyListings = requestedNext === "/my-listings.html";
    const returnToListing = /^\/listing-detail\.html\?id=[a-f\d]{24}$/i.test(requestedNext);
    if (adminSignIn) {
        document.querySelector("[data-login-title]").textContent = "Admin sign in";
        document.querySelector("[data-login-description]").textContent = "Sign in with your administrator credentials.";
        document.querySelector("[data-login-submit]").textContent = "Sign in to admin";
        document.querySelector("[data-marketplace-switch]").hidden = true;
        document.querySelector("[data-forgot-password-link]").hidden = true;
        document.querySelector("#email").type = "email";
        document.querySelector("#email").autocomplete = "username";
        document.querySelector("#password").autocomplete = "current-password";
    }
    if (returnToPostAd || returnToMyListings || returnToListing) {
        document.querySelector("[data-login-description]").textContent = returnToPostAd
            ? "Sign in to post your ad."
            : returnToMyListings
                ? "Sign in to manage your listings."
                : "Sign in to view this listing.";
    }

    loginForm.addEventListener("submit",async(event)=>{
        event.preventDefault();
        const formData=new FormData(loginForm);
        const user={
            email:formData.get("email"),
            password:formData.get("password")
        }
        const message = document.querySelector("#login-message");
        const submitButton = loginForm.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        if (message) message.textContent = "Signing in…";
        try {
            const response = await fetch(adminSignIn ? "/api/admin/signin" : "/api/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(user)
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Sign in failed.");
            if (adminSignIn) {
                window.location.assign(result.redirectTo || "/admin.html");
                return;
            }
            localStorage.setItem("loggedInUser", JSON.stringify(result.user));
            window.location.href = (returnToPostAd || returnToMyListings || returnToListing) ? requestedNext : "/";
        } catch (error) {
            if (message) message.textContent = error.message || "Could not sign in. Please try again.";
            else window.alert(error.message || "Could not sign in. Please try again.");
        } finally {
            submitButton.disabled = false;
        }
    })
}
