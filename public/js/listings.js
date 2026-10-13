const form = document.querySelector("#post-ad-form");
const photoInput = document.querySelector("#photos");
const imageDrop = document.querySelector(".image-drop");

const defaultDropText =
    "Drag photos here, or click to upload (up to 8 images)";

const askPurchaseConfirmation = (title) => new Promise((resolve) => {
    const previousFocus = document.activeElement;
    const overlay = document.createElement("div");
    overlay.className = "purchase-confirm-overlay";
    overlay.setAttribute("role", "presentation");

    const dialog = document.createElement("section");
    dialog.className = "purchase-confirm-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "purchase-confirm-title");

    const heading = document.createElement("h2");
    heading.id = "purchase-confirm-title";
    heading.textContent = "Confirm your purchase";
    const message = document.createElement("p");
    message.textContent = `Are you sure you want to buy “${title}”? Confirming marks this item sold. Payment and handoff are arranged with the seller.`;
    const actions = document.createElement("div");
    actions.className = "purchase-confirm-actions";
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "purchase-cancel-button";
    cancelButton.textContent = "Cancel";
    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.className = "purchase-confirm-button";
    confirmButton.textContent = "Yes, buy it";
    actions.append(cancelButton, confirmButton);
    dialog.append(heading, message, actions);
    overlay.append(dialog);
    document.body.append(overlay);

    const finish = (confirmed) => {
        document.removeEventListener("keydown", onKeyDown);
        overlay.remove();
        if (previousFocus instanceof HTMLElement) previousFocus.focus();
        resolve(confirmed);
    };
    const onKeyDown = (event) => {
        if (event.key === "Escape") finish(false);
        if (event.key === "Tab") {
            const first = cancelButton;
            const last = confirmButton;
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    };
    cancelButton.addEventListener("click", () => finish(false));
    confirmButton.addEventListener("click", () => finish(true));
    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) finish(false);
    });
    document.addEventListener("keydown", onKeyDown);
    cancelButton.focus();
});

if (form && photoInput && imageDrop) {

    function showSelectedPhotos(files) {
        const totalBytes = Array.from(files).reduce((total, file) => total + file.size, 0);
        if (totalBytes > 4 * 1024 * 1024) {
            imageDrop.textContent = "Please select photos with a combined size under 4 MB.";
            return false;
        }
        imageDrop.textContent = files.length
            ? `${files.length} photo(s) selected: ${Array.from(
                  files,
                  (file) => file.name
              ).join(", ")}`
            : defaultDropText;
        return true;
    }

    photoInput.addEventListener("change", () => {
        if (!showSelectedPhotos(photoInput.files)) photoInput.value = "";
    });

    imageDrop.addEventListener("dragover", (event) => {
        event.preventDefault();
        imageDrop.classList.add("is-dragging");
    });

    imageDrop.addEventListener("dragleave", () => {
        imageDrop.classList.remove("is-dragging");
    });

    imageDrop.addEventListener("drop", (event) => {
        event.preventDefault();
        imageDrop.classList.remove("is-dragging");

        const files = Array.from(event.dataTransfer.files).filter((file) =>
            file.type.startsWith("image/")
        );

        if (files.length > 8) {
            alert("You can upload up to 8 images.");
            return;
        }

        const transfer = new DataTransfer();

        files.forEach((file) => transfer.items.add(file));

        photoInput.files = transfer.files;

        if (!showSelectedPhotos(photoInput.files)) {
            photoInput.value = "";
        }
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;

        try {
            const totalPhotoBytes = Array.from(photoInput.files).reduce((total, file) => total + file.size, 0);
            if (totalPhotoBytes > 4 * 1024 * 1024) {
                throw new Error("Please keep all selected photos under 4 MB total.");
            }
            const response = await fetch("/api/post", {
                method: "POST",
                body: new FormData(form)
            });

            const result = await response.json();

            if (!response.ok) {
    console.error("Backend error:", response.status, result);

    throw new Error(
        result.message || result.error || "Failed to save ad"
    );
}

            window.location.href = `/?refresh=${Date.now()}`;

        } catch (error) {
            console.error("Error posting ad:", error);

            alert(error.message || "Could not post the ad. Please try again.");

            submitButton.disabled = false;
        }
    });
}

async function loadListingDetails() {
    try {
        // 1. Get the listing ID from the URL
        const params = new URLSearchParams(window.location.search);
        const listingId = params.get("id");

        if (!listingId) {
            console.error("No listing ID found in URL:",window.location.href);
            return;
        }

        // 2. Fetch the selected listing
        const response = await fetch(`/api/listings/${listingId}`);

        if (!response.ok) {
            throw new Error("Failed to fetch listing");
        }

        const listing = await response.json();

        console.log("Loaded listing:", listing);

        // 3. Display listing details
        document.querySelector("#listing-title").textContent =
            listing.title;

        document.querySelector("#listing-price").textContent =
            `₹${listing.price}`;

        document.querySelector("#listing-location").textContent =
            listing.location;

        document.querySelector("#listing-description").textContent =
            listing.description;

        document.querySelector("#listing-category").textContent =
            listing.category;

        // 4. Display seller name
        document.querySelector("#seller-name").textContent =
            listing.seller?.name || "Seller";

        const revealPhoneButton = document.querySelector("#show-seller-phone");
        const callSellerLink = document.querySelector("#call-seller");
        const contactFeedback = document.querySelector("#contact-feedback");
        if (revealPhoneButton && callSellerLink && contactFeedback) {
            if (listing.status === "sold" && listing.purchasedByViewer) {
                revealPhoneButton.textContent = "Show seller phone";
            } else if (listing.status === "sold") {
                revealPhoneButton.textContent = "Sold";
                revealPhoneButton.disabled = true;
            }
            const recordCallClick = async () => {
                const actionResponse = await fetch(`/api/listings/${encodeURIComponent(listingId)}/contact-click`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", Accept: "application/json" },
                    body: JSON.stringify({ action: "call" })
                });
                const actionResult = await actionResponse.json();
                if (!actionResponse.ok) throw new Error(actionResult.message || "Could not contact this seller.");
                return actionResult;
            };

            revealPhoneButton.addEventListener("click", async () => {
                if (!listing.purchasedByViewer && !(await askPurchaseConfirmation(listing.title))) return;
                revealPhoneButton.disabled = true;
                contactFeedback.textContent = "Confirming your purchase…";
                try {
                    const response = await fetch(`/api/listings/${encodeURIComponent(listingId)}/purchase`, {
                        method: "POST",
                        headers: { Accept: "application/json" }
                    });
                    const result = await response.json();
                    if (response.status === 401) {
                        const next = `/listing-detail.html?id=${encodeURIComponent(listingId)}`;
                        window.location.assign(`/login.html?next=${encodeURIComponent(next)}`);
                        return;
                    }
                    if (!response.ok) throw new Error(result.message || "Could not complete this purchase.");

                    const buyerName = result.buyerName ? `${result.buyerName}, ` : "";
                    if (result.phone) {
                        const dialNumber = result.phone.replace(/[^\d+]/g, "");
                        callSellerLink.href = `tel:${dialNumber}`;
                        callSellerLink.textContent = `Call ${result.sellerName}`;
                        callSellerLink.hidden = false;
                        contactFeedback.textContent = `${buyerName}purchase confirmed for “${result.listingTitle}”. Seller phone: ${result.phone}. The listing is now marked sold.`;
                    } else {
                        contactFeedback.textContent = `${buyerName}purchase confirmed for “${result.listingTitle}”. The listing is marked sold, but the seller has not added a phone number.`;
                    }
                    revealPhoneButton.hidden = true;
                } catch (error) {
                    contactFeedback.textContent = error.message;
                    revealPhoneButton.disabled = false;
                }
            });

            callSellerLink.addEventListener("click", async (event) => {
                event.preventDefault();
                const telephoneUrl = callSellerLink.href;
                try {
                    await recordCallClick();
                } catch (error) {
                    console.error("Could not record call click:", error);
                }
                window.location.assign(telephoneUrl);
            });
        }

        // 5. Display listing image
        if (listing.photos && listing.photos.length > 0) {
            const mainImage = document.querySelector("#main-image");

            const photo = Array.isArray(listing.photos)
                ? listing.photos[0]
                : listing.photos;

            mainImage.src =
                typeof photo === "string"
                    ? photo
                    : "/assets/images/placeholder.svg";

            mainImage.onerror = function () {
                this.onerror = null;
                this.src = "/assets/images/placeholder.svg";
            };
        }
        const allResponse = await fetch("/api/listings");
        if (!allResponse.ok) {
            throw new Error("Failed to fetch similar listings");
        }
        const allListings = await allResponse.json();
        const similarListings = allListings.filter(item =>
            item.category === listing.category &&
            item._id !== listing._id
        );
        const similarContainer =
            document.querySelector("#similar-listings");

        if (!similarContainer) {
            return;
        }
        similarContainer.innerHTML = "";
        similarListings.slice(0, 3).forEach(item => {
            const photo = Array.isArray(item.photos)
                ? item.photos[0]
                : item.photos;

            const imageSrc =
                typeof photo === "string" &&
                (photo.startsWith("/uploads/") || /^https:\/\/.+\.blob\.vercel-storage\.com\//i.test(photo))
                    ? photo
                    : "/assets/images/placeholder.svg";

            const card = document.createElement("a");

            card.href = `listing-detail.html?id=${item._id}`;
            card.className = "listing-card";

            const image = document.createElement("img");
            image.src = imageSrc;
            image.alt = item.title || "Listing image";
            image.className = "listing-img";

            image.onerror = function () {
                this.onerror = null;
                this.src = "/assets/images/placeholder.svg";
            };

            const price = document.createElement("p");
            price.className = "listing-price";
            price.textContent = `₹${item.price}`;

            const title = document.createElement("p");
            title.className = "listing-title";
            title.textContent = item.title || "Untitled listing";

            const meta = document.createElement("div");
            meta.className = "listing-meta";

            const location = document.createElement("span");
            location.textContent = item.location || "Location unavailable";

            const time = document.createElement("span");
            time.textContent = "Recently posted";

            meta.append(location, time);
            card.append(image, price, title, meta);

            similarContainer.appendChild(card);
        });

    } catch (error) {
        console.error("Error loading listing:", error);
    }
}

if (window.location.pathname.endsWith("/listing-detail.html")) {
    loadListingDetails();
}

