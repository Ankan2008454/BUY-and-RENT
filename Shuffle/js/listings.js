const form = document.querySelector("#post-ad-form");
const photoInput = document.querySelector("#photos");
const imageDrop = document.querySelector(".image-drop");

function showPurchaseConfirmDialog() {
    return new Promise((resolve) => {
        const previousFocus = document.activeElement;
        const popup = document.createElement("div");
        popup.className = "logout-popup purchase-confirm-popup";
        popup.innerHTML = `
            <div class="logout-box" role="dialog" aria-modal="true" aria-labelledby="purchase-confirm-title" aria-describedby="purchase-confirm-message" tabindex="-1">
                <h2 id="purchase-confirm-title">Ready to buy?</h2>
                <p id="purchase-confirm-message">Continue to reveal the seller’s phone number and contact them about buying this item. The purchase is not complete until you arrange it with the seller.</p>
                <div class="logout-actions">
                    <button id="cancel-purchase" type="button">Cancel</button>
                    <button id="confirm-purchase" type="button">Continue</button>
                </div>
            </div>`;

        const finish = (confirmed) => {
            document.removeEventListener("keydown", handleKeydown);
            popup.remove();
            if (previousFocus instanceof HTMLElement) previousFocus.focus();
            resolve(confirmed);
        };
        const handleKeydown = (event) => {
            if (event.key === "Escape") finish(false);
        };

        popup.addEventListener("click", (event) => {
            if (event.target === popup) finish(false);
        });
        popup.querySelector("#cancel-purchase").addEventListener("click", () => finish(null));
        popup.querySelector("#confirm-purchase").addEventListener("click", () => {
            finish(true);
        });
        document.addEventListener("keydown", handleKeydown);
        document.body.append(popup);
        popup.querySelector("#cancel-purchase").focus();
    });
}

const defaultDropText =
    "Drag photos here, or click to upload (up to 8 images)";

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
        const response = await fetch(`/api/listings/${encodeURIComponent(listingId)}`, { cache: "no-store" });

        if (!response.ok) {
            throw new Error("Failed to fetch listing");
        }

        const listing = await response.json();

        const postedTime = document.querySelector("#listing-posted-time");
        if (postedTime) postedTime.textContent = formatListingPostedTime(listing.createdAt);
        const sellerSince = document.querySelector("#seller-since");
        const sellerCreatedAt = listing.seller?.createdAt ? new Date(listing.seller.createdAt) : null;
        if (sellerSince) {
            sellerSince.textContent = sellerCreatedAt && Number.isFinite(sellerCreatedAt.getTime())
                ? `Member since ${sellerCreatedAt.getFullYear()}`
                : "Member since date unavailable";
        }

        const reportButton = document.querySelector("#report-listing-button");
        const reportForm = document.querySelector("#report-listing-form");
        const reportFeedback = document.querySelector("#report-feedback");
        if (reportButton && reportForm && reportFeedback) {
            if (listing.isOwner) reportButton.hidden = true;
            reportButton.addEventListener("click", () => {
                if (!listing.isAuthenticated) {
                    const returnPath = `/listing?id=${encodeURIComponent(listingId)}`;
                    window.location.assign(`/login?next=${encodeURIComponent(returnPath)}`);
                    return;
                }
                reportForm.hidden = !reportForm.hidden;
            });
            reportForm.addEventListener("submit", async (event) => {
                event.preventDefault();
                const submitButton = reportForm.querySelector("button[type=submit]");
                submitButton.disabled = true;
                reportFeedback.textContent = "Sending report…";
                try {
                    const response = await fetch(`/api/listings/${encodeURIComponent(listingId)}/reports`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json", Accept: "application/json" },
                        body: JSON.stringify(Object.fromEntries(new FormData(reportForm)))
                    });
                    const result = await response.json();
                    if (response.status === 401) {
                        const returnPath = `/listing?id=${encodeURIComponent(listingId)}`;
                        return window.location.assign(`/login?next=${encodeURIComponent(returnPath)}`);
                    }
                    if (!response.ok) throw new Error(result.message || "Could not submit your report.");
                    reportFeedback.textContent = result.message;
                    reportForm.reset();
                    reportButton.hidden = true;
                } catch (error) {
                    reportFeedback.textContent = error.message || "Could not submit your report.";
                } finally {
                    submitButton.disabled = false;
                }
            });
        }

        console.log("Loaded listing:", listing);

        // 3. Display listing details
        document.title = `${listing.title || "Listing details"} — Shuffle`;
        document.querySelector("#listing-title").textContent =
            listing.title || "Untitled listing";

        document.querySelector("#listing-price").textContent =
            `₹${listing.price}`;

        document.querySelector("#listing-location").textContent =
            listing.location;

        document.querySelector("#listing-description").textContent =
            listing.description;

        document.querySelector("#listing-category").textContent =
            listing.category;
        const listingType = document.querySelector("#listing-type");
        if (listingType) {
            listingType.textContent = listing.listingType === "rent" ? "For Rent" : "For Sale";
            listingType.classList.add(listing.listingType === "rent" ? "is-rent" : "is-sale");
        }

        // 4. Display seller name
        document.querySelector("#seller-name").textContent =
            listing.seller?.name || "Seller";

        const revealPhoneButton = document.querySelector("#show-seller-phone");
        const buyerHallSelect = document.querySelector("#buyer-hall");
        const callSellerLink = document.querySelector("#call-seller");
        const contactFeedback = document.querySelector("#contact-feedback");
        if (revealPhoneButton && callSellerLink && contactFeedback) {
            if (listing.isOwner) {
                revealPhoneButton.textContent = "Edit listings";
                revealPhoneButton.disabled = false;
                contactFeedback.textContent = "Edit the details or photos for your listing.";
            } else if (listing.status === "sold") {
                revealPhoneButton.textContent = "Sold";
                revealPhoneButton.disabled = true;
            } else if (!listing.isAuthenticated) {
                revealPhoneButton.textContent = "Sign in to buy";
            }
            const redirectToSignIn = () => {
                const returnPath = `/listing?id=${encodeURIComponent(listingId)}`;
                window.location.assign(`/login?next=${encodeURIComponent(returnPath)}`);
            };
            let buyerHall = "";
            const recordCallClick = async () => {
                const actionResponse = await fetch(`/api/listings/${encodeURIComponent(listingId)}/contact-click`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", Accept: "application/json" },
                    body: JSON.stringify({ action: "call", buyerHall })
                });
                const actionResult = await actionResponse.json();
                if (!actionResponse.ok) throw new Error(actionResult.message || "Could not contact this seller.");
                return actionResult;
            };

            revealPhoneButton.addEventListener("click", async () => {
                if (listing.isOwner) {
                    window.location.assign(`/my-listings?edit=${encodeURIComponent(listingId)}`);
                    return;
                }
                if (!listing.isAuthenticated) {
                    redirectToSignIn();
                    return;
                }
                if (!buyerHallSelect?.reportValidity()) return;
                buyerHall = buyerHallSelect.value;
                if (!await showPurchaseConfirmDialog()) return;
                revealPhoneButton.disabled = true;
                contactFeedback.textContent = "Loading seller contact…";
                try {
                    const response = await fetch(`/api/listings/${encodeURIComponent(listingId)}/contact-click`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json", Accept: "application/json" },
                        body: JSON.stringify({ action: "show_phone", buyerHall })
                    });
                    const result = await response.json();
                    if (response.status === 401) {
                        redirectToSignIn();
                        return;
                    }
                    if (!response.ok) throw new Error(result.message || "Could not load seller contact.");
                    if (result.phone) {
                        const dialNumber = result.phone.replace(/[^\d+]/g, "");
                        callSellerLink.href = `tel:${dialNumber}`;
                        callSellerLink.textContent = `Call ${result.sellerName}`;
                        callSellerLink.hidden = false;
                        contactFeedback.textContent = `Seller phone: ${result.phone}. Contact them to arrange the purchase. This listing stays available until the seller or admin marks it sold.`;
                    } else {
                        contactFeedback.textContent = "The seller has not added a phone number. The listing remains available.";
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

        // The listing itself is ready now. Don't keep the full-page loader up
        // while the optional similar-listings request is still in flight.
        const pageLoader = document.querySelector("[data-page-loader]");
        if (pageLoader) pageLoader.hidden = true;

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

            card.href = `/listing?id=${item._id}`;
            card.className = "listing-card";

            const image = document.createElement("img");
            image.src = imageSrc;
            image.alt = item.title || "Listing image";
            image.className = "listing-img";

            image.onerror = function () {
                this.onerror = null;
                this.src = "/assets/images/placeholder.svg";
            };

            const listingType = document.createElement("span");
            listingType.className = `listing-type-tag ${item.listingType === "rent" ? "is-rent" : "is-sale"}`;
            listingType.textContent = item.listingType === "rent" ? "For Rent" : "For Sale";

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
            card.append(image, listingType, price, title, meta);

            similarContainer.appendChild(card);
        });

    } catch (error) {
        console.error("Error loading listing:", error);
    } finally {
        const pageLoader = document.querySelector("[data-page-loader]");
        if (pageLoader) pageLoader.hidden = true;
    }
}

function formatListingPostedTime(value) {
    const date = value ? new Date(value) : null;
    if (!date || !Number.isFinite(date.getTime())) return "Date unavailable";
    const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
    if (seconds < 60) return "Just now";
    if (seconds < 3600) {
        const minutes = Math.floor(seconds / 60);
        return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
    }
    if (seconds < 86400) {
        const hours = Math.floor(seconds / 3600);
        return `${hours} hour${hours === 1 ? "" : "s"} ago`;
    }
    if (seconds < 7 * 86400) {
        const days = Math.floor(seconds / 86400);
        return `${days} day${days === 1 ? "" : "s"} ago`;
    }
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

if (window.location.pathname.endsWith("/listing") || window.location.pathname.endsWith("/listing-detail.html")) {
    loadListingDetails();
}

