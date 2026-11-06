const listingImageSource = (photo) => {
    if (typeof photo !== "string" || !photo.trim()) return "/assets/images/placeholder.svg";
    try {
        const url = new URL(photo.trim(), window.location.origin);
        return url.protocol === "https:" || url.origin === window.location.origin
            ? url.href
            : "/assets/images/placeholder.svg";
    } catch (_error) {
        return "/assets/images/placeholder.svg";
    }
};

async function loadListing() {
    const loadingStartedAt = Date.now();
    const keepLoaderVisible = async () => {
        const remaining = 1100 - (Date.now() - loadingStartedAt);
        if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining));
    };
    const listingGrid = document.querySelector("#listing-grid");
    try {
        const response = await fetch("/api/listings", { cache: "no-store" });

        if (!response.ok) {
            throw new Error("Failed to fetch listings");
        }

        const listings = await response.json();
        await keepLoaderVisible();

        const categoryLinks = document.querySelectorAll(".category-list a");
        if (!listingGrid) return;
        const query = new URLSearchParams(window.location.search).get("q")?.trim() || "";
        const normalizedQuery = query.toLocaleLowerCase();
        const heading = document.querySelector("[data-listings-heading]");
        const note = document.querySelector("[data-listings-note]");
        const listingsPerPage = 12;
        let currentPage = 1;
        let currentCategory = "All";
        let filteredListings = [];
        let pagination = document.querySelector("#listing-pagination");
        if (!pagination) {
            pagination = document.createElement("nav");
            pagination.id = "listing-pagination";
            pagination.className = "listing-pagination";
            pagination.setAttribute("aria-label", "Listing pages");
            listingGrid.insertAdjacentElement("afterend", pagination);
        }
        if (query && heading) heading.textContent = "Search results";

        function displayListings(category = "All") {
            currentCategory = category;
            filteredListings = listings.filter((listing) => {
                const matchesCategory = category === "All" ||
                    listing.category?.toLowerCase() === category.toLowerCase();
                const searchText = [listing.title, listing.description, listing.category, listing.location]
                    .filter(Boolean)
                    .join(" ")
                    .toLocaleLowerCase();
                return matchesCategory && (!normalizedQuery || searchText.includes(normalizedQuery));
            });

            listingGrid.replaceChildren();
            const pageCount = Math.ceil(filteredListings.length / listingsPerPage);
            currentPage = Math.min(currentPage, Math.max(pageCount, 1));
            if (note) {
                note.textContent = query
                    ? `${filteredListings.length} result${filteredListings.length === 1 ? "" : "s"} for “${query}”`
                    : "Showing results near you";
            }
            if (filteredListings.length === 0) {
                const empty = document.createElement("p");
                empty.className = "no-listings";
                empty.textContent = query
                    ? `No listings found for “${query}”.`
                    : `No listings found in ${category}.`;
                listingGrid.append(empty);
                pagination.replaceChildren();
                return;
            }

            const start = (currentPage - 1) * listingsPerPage;
            filteredListings.slice(start, start + listingsPerPage).forEach((listing) => {
                const photo = Array.isArray(listing.photos) ? listing.photos[0] : listing.photos;
                const imageSrc = listingImageSource(photo);
                const card = document.createElement("a");
                card.href = `/listing?id=${encodeURIComponent(listing._id)}`;
                card.className = "listing-card";

                const image = document.createElement("img");
                image.src = imageSrc;
                image.alt = listing.title || "Listing image";
                image.className = "listing-img";
                image.onerror = () => { image.onerror = null; image.src = "/assets/images/placeholder.svg"; };

                const listingType = document.createElement("span");
                listingType.className = `listing-type-tag ${listing.listingType === "rent" ? "is-rent" : "is-sale"}`;
                listingType.textContent = listing.listingType === "rent" ? "For Rent" : "For Sale";

                const price = document.createElement("p");
                price.className = "listing-price";
                price.textContent = `₹${listing.price}`;
                const title = document.createElement("p");
                title.className = "listing-title";
                title.textContent = listing.title || "Untitled listing";
                const meta = document.createElement("div");
                meta.className = "listing-meta";
                const location = document.createElement("span");
                location.textContent = listing.location
                    ? (/^hall\b/i.test(listing.location)
                        ? listing.location
                        : `${listing.location.replace(/^[-\s]+/, "")}`)
                    : "Location unavailable";
                const posted = document.createElement("span");
                posted.textContent = listing.createdAt
                    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(listing.createdAt))
                    : "Recently posted";
                meta.append(location, posted);
                card.append(image, listingType, price, title, meta);
                listingGrid.appendChild(card);
            });

            pagination.replaceChildren();
            if (pageCount > 1) {
                const previous = document.createElement("button");
                previous.type = "button";
                previous.textContent = "Previous";
                previous.disabled = currentPage === 1;
                previous.addEventListener("click", () => {
                    currentPage -= 1;
                    displayListings(currentCategory);
                });

                const status = document.createElement("span");
                status.setAttribute("aria-live", "polite");
                status.textContent = `Page ${currentPage} of ${pageCount}`;

                const next = document.createElement("button");
                next.type = "button";
                next.textContent = "Next";
                next.disabled = currentPage === pageCount;
                next.addEventListener("click", () => {
                    currentPage += 1;
                    displayListings(currentCategory);
                });

                pagination.append(previous, status, next);
            }
        }

        // Initially show everything
        displayListings("All");

        // Category clicks
        categoryLinks.forEach((link) => {
            link.addEventListener("click", (event) => {
                event.preventDefault();

                const category = link.textContent.trim();

                // Change active category
                categoryLinks.forEach((item) => {
                    item.classList.remove("active");
                });

                link.classList.add("active");

                // Show filtered listings
                currentPage = 1;
                displayListings(category);
            });
        });

    } catch (error) {
        console.error("Error loading listings:", error);
        await keepLoaderVisible();
        const listingGrid = document.querySelector("#listing-grid");
        if (listingGrid) {
            listingGrid.replaceChildren();
            const message = document.createElement("p");
            message.className = "no-listings";
            message.textContent = "Listings could not load right now. Please refresh and try again.";
            listingGrid.append(message);
        }
    }
}

loadListing();
const authArea=document.querySelector("#auth-area");
const loggedInUser=localStorage.getItem("loggedInUser");
if(authArea && loggedInUser)
{
    authArea.innerHTML=`
    <div class="account-area">
    <button class="avatar-btn" id="avatar-btn">
        <img src="img/user.svg">
    </button>
    <div class="account-menu" id="account-menu">
    <div class="account-info">
       <h3>${JSON.parse(loggedInUser).name}</h3>
       <p>${JSON.parse(loggedInUser).email}</p>
    </div>
    <hr>
    <a href="/my-listings">My Listings</a>
    <button class="account-settings-btn" id="settings-btn" type="button">Settings</button>
    <button class="logout-btn" id="logout-btn">
     Logout
    </button>
    </div>
    </div>
    `
}
const avatarbtn=document.querySelector("#avatar-btn");
const accountMenu=document.querySelector("#account-menu");
if(avatarbtn && accountMenu)
{
    avatarbtn.addEventListener("click",()=>{
        if(accountMenu.style.display==="block")
        {
            accountMenu.style.display="none";
        }else
        {
            accountMenu.style.display="block";
        }
    })
    document.addEventListener("click", (event) => {
        if (!accountMenu.contains(event.target) && !avatarbtn.contains(event.target)) {
            accountMenu.style.display = "none";
        }
    });
    const logoutbtn=document.querySelector("#logout-btn");
    if(logoutbtn)
    {
            logoutbtn.addEventListener("click",()=>{
            const popup=document.createElement("div");
            popup.className="logout-popup"
            popup.innerHTML=`
            <div class="logout-box" role="dialog" aria-modal="true" aria-labelledby="logout-title">
                <h2 id="logout-title">Log out?</h2>
                <p>Are you sure you want to log out?</p>
                <p class="logout-error" role="alert" aria-live="polite"></p>
                <div class="logout-actions">
                    <button id="cancel-logout">Cancel</button>
                    <button id="confirm-logout">Logout</button>
                </div>
            </div>
            `
            document.body.appendChild(popup);
            document.querySelector("#cancel-logout").addEventListener("click",()=>{
                popup.remove();
            })
            document.querySelector("#confirm-logout").addEventListener("click",async()=>{
                try {
                    const response = await fetch("/api/logout", { method: "POST" });
                    if (!response.ok) throw new Error("Sign-out request failed");
                    localStorage.removeItem("loggedInUser");
                    window.location.href="/login";
                } catch (error) {
                    console.error("Could not end sign-in session:", error);
                    popup.querySelector(".logout-error").textContent = "Could not sign out. Please try again.";
                }
            })
        })
    }
}

const settingsButton = document.querySelector("#settings-btn");
if (settingsButton) {
    settingsButton.addEventListener("click", () => {
        accountMenu.style.display = "none";
        const user = JSON.parse(localStorage.getItem("loggedInUser") || "{}");
        const popup = document.createElement("div");
        popup.className = "account-settings-popup";
        popup.innerHTML = `
            <section class="account-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
                <button class="account-settings-close" type="button" aria-label="Close settings">×</button>
                <h2 id="settings-title">Account settings</h2>
                <p class="account-settings-intro">Change your username or password, sign out, or manage your account.</p>
                <form id="settings-username-form">
                    <h3>Change username</h3>
                    <label for="settings-username">Username</label>
                    <input id="settings-username" name="name" type="text" maxlength="100" autocomplete="nickname" required>
                    <button class="settings-primary" type="submit">Save username</button>
                    <p class="account-settings-message" id="settings-username-message" role="status" aria-live="polite"></p>
                </form>
                <form id="settings-password-form" novalidate>
                    <h3>Change password</h3>
                    <label for="settings-current-password">Current password</label>
                    <input id="settings-current-password" name="currentPassword" type="password" autocomplete="current-password" required>
                    <label for="settings-new-password">New password</label>
                    <input id="settings-new-password" name="newPassword" type="password" autocomplete="new-password" aria-describedby="settings-password-rules-label settings-password-rules" required>
                    <p class="password-rules-label" id="settings-password-rules-label">Your password must meet these requirements:</p>
                    <ul class="password-rules" id="settings-password-rules" aria-live="polite">
                        <li>Use 7 to 20 characters.</li><li>Include at least one uppercase letter (A–Z).</li><li>Include at least one lowercase letter (a–z).</li><li>Include at least one number (0–9).</li><li>Include at least one special character: $, #, @, or !.</li>
                    </ul>
                    <label for="settings-confirm-password">Confirm new password</label>
                    <input id="settings-confirm-password" name="confirmPassword" type="password" minlength="8" autocomplete="new-password" required>
                    <button class="settings-primary" type="submit">Update password</button>
                    <p class="account-settings-message" id="settings-password-message" role="status" aria-live="polite"></p>
                </form>
                <div class="account-settings-actions">
                    <button type="button" id="settings-signout">Sign out</button>
                </div>
                <form class="account-settings-danger" id="delete-account-form">
                    <h3>Delete account</h3>
                    <p>This permanently deletes your account and all listings you posted. This can’t be undone.</p>
                    <label for="delete-account-password">Your password</label>
                    <input id="delete-account-password" name="password" type="password" autocomplete="current-password" required>
                    <label for="delete-account-confirmation">Type DELETE to confirm</label>
                    <input id="delete-account-confirmation" name="confirmation" type="text" pattern="DELETE" autocomplete="off" required>
                    <button type="submit">Permanently delete account</button>
                    <p class="account-settings-message" id="delete-account-message" role="status" aria-live="polite"></p>
                </form>
                <section class="settings-contact" aria-labelledby="settings-contact-title">
                    <h3 id="settings-contact-title">Contact us</h3>
                    <a href="mailto:shuffleadmin@gmail.com">shuffleadmin@gmail.com</a>
                    <a href="tel:7584075545">7584075545</a>
                    <a href="tel:7586978269">7586978269</a>
                    <a href="tel:7864999105">7864999105</a>
                </section>
            </section>`;
        document.body.append(popup);

        const closePopup = () => popup.remove();
        popup.querySelector(".account-settings-close").addEventListener("click", closePopup);
        popup.addEventListener("click", (event) => { if (event.target === popup) closePopup(); });
        popup.querySelector("#settings-username").value = user.name || "";
        const settingsNewPassword = popup.querySelector("#settings-new-password");
        const settingsPasswordRules = popup.querySelector("#settings-password-rules");
        settingsNewPassword.addEventListener("input", () => window.updatePasswordRuleMessage(settingsNewPassword, settingsPasswordRules, true));
        settingsNewPassword.addEventListener("blur", () => window.updatePasswordRuleMessage(settingsNewPassword, settingsPasswordRules, true));
        popup.querySelector("#settings-username-form").addEventListener("submit", async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const button = form.querySelector("button[type=submit]");
            const message = popup.querySelector("#settings-username-message");
            const name = form.elements.name.value.trim();
            button.disabled = true; message.textContent = "Saving username…"; message.classList.remove("is-error");
            try {
                const response = await fetch("/api/my/account/name", { method: "PATCH", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ name }) });
                const result = await response.json();
                if (response.status === 401) return window.location.assign("/login");
                if (!response.ok) throw new Error(result.message || "Could not update your username.");
                const currentUser = JSON.parse(localStorage.getItem("loggedInUser") || "{}");
                currentUser.name = result.name; localStorage.setItem("loggedInUser", JSON.stringify(currentUser));
                const accountName = accountMenu.querySelector(".account-info h3"); if (accountName) accountName.textContent = result.name;
                form.elements.name.value = result.name; message.textContent = result.message;
            } catch (error) { message.textContent = error.message || "Could not update your username."; message.classList.add("is-error"); }
            finally { button.disabled = false; }
        });
        popup.querySelector("#settings-password-form").addEventListener("submit", async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const button = form.querySelector("button[type=submit]");
            const message = popup.querySelector("#settings-password-message");
            const passwordErrors = window.updatePasswordRuleMessage(settingsNewPassword, settingsPasswordRules, true);
            if (passwordErrors.length) { settingsNewPassword.focus(); return; }
            button.disabled = true; message.textContent = "Updating password…"; message.classList.remove("is-error");
            try {
                const response = await fetch("/api/my/account/password", { method: "PATCH", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
                const result = await response.json();
                if (response.status === 401 && result.message !== "Your current password is incorrect.") return window.location.assign("/login");
                if (!response.ok) throw new Error(result.message || "Could not update your password.");
                message.textContent = result.message; form.reset(); localStorage.removeItem("loggedInUser");
                window.setTimeout(() => window.location.assign(result.redirectTo || "/login"), 1200);
            } catch (error) { message.textContent = error.message || "Could not update your password."; message.classList.add("is-error"); button.disabled = false; }
        });
        popup.querySelector("#settings-signout").addEventListener("click", () => {
            closePopup(); document.querySelector("#logout-btn")?.click();
        });
        popup.querySelector("#delete-account-form").addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!window.confirm("Permanently delete your account and all your listings? This cannot be undone.")) return;
            const form = event.currentTarget;
            const button = form.querySelector("button[type=submit]");
            const message = popup.querySelector("#delete-account-message");
            button.disabled = true; message.textContent = "Deleting account and listings…"; message.classList.remove("is-error");
            try {
                const response = await fetch("/api/my/account", { method: "DELETE", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
                const result = await response.json();
                if (response.status === 401 && result.message !== "Your password is incorrect. Your account was not deleted.") return window.location.assign("/login");
                if (!response.ok) throw new Error(result.message || "Could not delete your account.");
                localStorage.removeItem("loggedInUser");
                window.location.assign(result.redirectTo || "/");
            } catch (error) { message.textContent = error.message || "Could not delete your account."; message.classList.add("is-error"); button.disabled = false; }
        });
    });
}
// Reconcile the account menu with the signed-in session on this hostname.
// Browser storage and cookies are scoped to an origin, so localStorage alone can be stale.
if (authArea) {
    fetch("/api/my/account", { cache: "no-store" })
        .then(async (response) => {
            if (response.status === 401 || response.status === 403) {
                if (localStorage.getItem("loggedInUser")) {
                    localStorage.removeItem("loggedInUser");
                    window.location.reload();
                }
                return;
            }
            if (!response.ok) return;
            const { user } = await response.json();
            if (!user) return;
            const cachedUser = JSON.parse(localStorage.getItem("loggedInUser") || "null");
            if (!cachedUser || cachedUser.name !== user.name || cachedUser.email !== user.email) {
                localStorage.setItem("loggedInUser", JSON.stringify(user));
                window.location.reload();
            }
        })
        .catch((error) => console.error("Could not check the signed-in account:", error));
}
