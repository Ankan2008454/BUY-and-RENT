async function loadListing() {
    try {
        const response = await fetch("/api/listings");

        if (!response.ok) {
            throw new Error("Failed to fetch listings");
        }

        const listings = await response.json();
        const listingGrid = document.querySelector("#listing-grid");

        listingGrid.innerHTML = "";

        listings.forEach((listing) => {
            const photo = Array.isArray(listing.photos)
                ? listing.photos[0]
                : listing.photos;

            const imageSrc =
                typeof photo === "string" && photo.startsWith("/uploads/")
                    ? photo
                    : "/assets/images/placeholder.svg";

            const card = document.createElement("a");
            card.href = "listing-detail.html";
            card.className = "listing-card";

            card.innerHTML = `
                <img
                    src="${imageSrc}"
                    alt="${listing.title}"
                    class="listing-img"
                    onerror="this.onerror=null;this.src='/assets/images/placeholder.svg'">
                <p class="listing-price">Rs ${listing.price}</p>
                <p class="listing-title">${listing.title}</p>
                <div class="listing-meta">
                    <span>${listing.location}</span>
                    <span>Just now</span>
                </div>
            `;

            listingGrid.appendChild(card);
        });
    } catch (error) {
        console.error("Error loading listings:", error);
    }
}

loadListing();