async function loadListing() {
    try {
        const response = await fetch("/api/listings", { cache: "no-store" });

        if (!response.ok) {
            throw new Error("Failed to fetch listings");
        }

        const listings = await response.json();

        const listingGrid = document.querySelector("#listing-grid");
        const categoryLinks = document.querySelectorAll(".category-list a");
        if (!listingGrid) return;
        const query = new URLSearchParams(window.location.search).get("q")?.trim() || "";
        const normalizedQuery = query.toLocaleLowerCase();
        const heading = document.querySelector("[data-listings-heading]");
        const note = document.querySelector("[data-listings-note]");
        if (query && heading) heading.textContent = "Search results";

        function displayListings(category = "All") {
            const filteredListings = listings.filter((listing) => {
                const matchesCategory = category === "All" ||
                    listing.category?.toLowerCase() === category.toLowerCase();
                const searchText = [listing.title, listing.description, listing.category, listing.location]
                    .filter(Boolean)
                    .join(" ")
                    .toLocaleLowerCase();
                return matchesCategory && (!normalizedQuery || searchText.includes(normalizedQuery));
            });

            listingGrid.replaceChildren();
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
                return;
            }

            filteredListings.forEach((listing) => {
                const photo = Array.isArray(listing.photos) ? listing.photos[0] : listing.photos;
                const imageSrc = typeof photo === "string" &&
                    (photo.startsWith("/uploads/") || /^https:\/\/.+\.blob\.vercel-storage\.com\//i.test(photo))
                    ? photo
                    : "/assets/images/placeholder.svg";
                const card = document.createElement("a");
                card.href = `listing-detail.html?id=${encodeURIComponent(listing._id)}`;
                card.className = "listing-card";

                const image = document.createElement("img");
                image.src = imageSrc;
                image.alt = listing.title || "Listing image";
                image.className = "listing-img";
                image.onerror = () => { image.src = "/assets/images/placeholder.svg"; };

                const price = document.createElement("p");
                price.className = "listing-price";
                price.textContent = `₹${listing.price}`;
                const title = document.createElement("p");
                title.className = "listing-title";
                title.textContent = listing.title || "Untitled listing";
                const meta = document.createElement("div");
                meta.className = "listing-meta";
                const location = document.createElement("span");
                location.textContent = listing.location ? `Hall-${listing.location}` : "Location unavailable";
                const posted = document.createElement("span");
                posted.textContent = listing.createdAt
                    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(listing.createdAt))
                    : "Recently posted";
                meta.append(location, posted);
                card.append(image, price, title, meta);
                listingGrid.appendChild(card);
            });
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
                displayListings(category);
            });
        });

    } catch (error) {
        console.error("Error loading listings:", error);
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
    <a href="#">My Listings</a>
    <a href="#">Settings</a>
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
                    window.location.href="/login.html";
                } catch (error) {
                    console.error("Could not end sign-in session:", error);
                    popup.querySelector(".logout-error").textContent = "Could not sign out. Please try again.";
                }
            })
        })
    }
}
