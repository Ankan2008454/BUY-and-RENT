const sellingItems = document.querySelector("#selling-items");
const boughtItems = document.querySelector("#bought-items");
const pageMessage = document.querySelector("#my-listings-message");
const sellingEmptyState = document.querySelector("#selling-empty-state");
const sellingEmptyMessage = document.querySelector("#selling-empty-message");
const sellingEmptyCta = document.querySelector("#selling-empty-cta");
const sellingListingsContent = document.querySelector("#selling-listings-content");
const fallbackImage = "/assets/images/placeholder.svg";
const selectedListingIds = new Set();
let sellingListings = [];
const editDialog = document.querySelector("#edit-listing-dialog");
const editForm = document.querySelector("#edit-listing-form");
const editMessage = document.querySelector("#edit-listing-message");

function openEditListing(listing) {
  editForm.reset();
  editForm.elements.title.value = listing.title || "";
  editForm.elements.description.value = listing.description || "";
  editForm.elements.category.value = listing.category || "";
  editForm.elements.listing_type.value = listing.listingType === "rent" ? "rent" : "sale";
  editForm.elements.price.value = listing.price ?? "";
  editForm.elements.location.value = listing.location || "";
  editForm.dataset.listingId = listing._id;
  editMessage.textContent = "";
  editMessage.classList.remove("is-error");
  editDialog.showModal();
}

document.querySelectorAll("[data-close-edit]").forEach((button) => button.addEventListener("click", () => editDialog.close()));
editDialog.addEventListener("click", (event) => { if (event.target === editDialog) editDialog.close(); });
editForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = editForm.querySelector('button[type="submit"]');
  const photos = Array.from(editForm.elements.photos.files || []);
  const totalPhotoBytes = photos.reduce((total, file) => total + file.size, 0);
  if (photos.length > 8 || totalPhotoBytes > 4 * 1024 * 1024) {
    editMessage.textContent = photos.length > 8 ? "Choose no more than 8 photos." : "Keep replacement photos under 4 MB total.";
    editMessage.classList.add("is-error");
    return;
  }

  submitButton.disabled = true;
  editMessage.textContent = "Saving your changes…";
  editMessage.classList.remove("is-error");
  try {
    const response = await fetch(`/api/my/listings/${encodeURIComponent(editForm.dataset.listingId)}`, {
      method: "PATCH",
      body: new FormData(editForm)
    });
    const result = await response.json();
    if (response.status === 401) return window.location.assign(`/login?next=${encodeURIComponent("/my-listings")}`);
    if (!response.ok) throw new Error(result.message || "Could not update this listing.");
    const updatedListing = result.listing;
    if (updatedListing) {
      const index = sellingListings.findIndex((listing) => String(listing._id) === String(updatedListing._id));
      if (index >= 0) sellingListings[index] = updatedListing;
      renderSellingListings();
    }
    editDialog.close();
    setPageMessage(result.message || "Your listing was updated.");
    void loadMyListings({ quiet: true });
  } catch (error) {
    editMessage.textContent = error.message || "Could not update this listing.";
    editMessage.classList.add("is-error");
  } finally {
    submitButton.disabled = false;
  }
});

function setPageMessage(text, isError = false) {
  pageMessage.textContent = text;
  pageMessage.classList.toggle("is-error", isError);
}

function addEmptyMessage(container, text) {
  const empty = document.createElement("p");
  empty.className = "my-items-empty";
  empty.textContent = text;
  container.replaceChildren(empty);
}

function renderSellingListings() {
  const query = document.querySelector("#listing-query").value.trim().toLocaleLowerCase();
  const categoryValue = document.querySelector("#category-filter").value;
  const statusValue = document.querySelector("#status-filter").value;
  const showRejected = document.querySelector("#show-rejected").checked;
  const visibleListings = sellingListings.filter((listing) => {
    const searchable = [listing.title, listing.category, listing.sku, listing.barcode].join(" ").toLocaleLowerCase();
    if (query && !searchable.includes(query)) return false;
    if (categoryValue && listing.category !== categoryValue) return false;
    if (statusValue && (listing.status || "active") !== statusValue) return false;
    if (!showRejected && listing.status === "rejected") return false;
    return true;
  });

  const selectAll = document.querySelector("#select-all-listings");
  selectAll.checked = visibleListings.length > 0 && visibleListings.every((listing) => selectedListingIds.has(String(listing._id)));
  const hasListings = sellingListings.length > 0;
  sellingEmptyState.hidden = visibleListings.length > 0;
  sellingEmptyMessage.textContent = hasListings
    ? "No listings match these filters. Try changing your search or filters."
    : "You haven’t posted any listings yet. Your ads will appear here.";
  sellingEmptyCta.hidden = hasListings;
  sellingListingsContent.hidden = !hasListings;
  if (!visibleListings.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td"); cell.colSpan = 9; cell.className = "table-empty";
    cell.textContent = sellingListings.length ? "No listings match these filters." : "No listings yet.";
    row.append(cell); sellingItems.replaceChildren(row); updateBulkActions(); return;
  }

  const rows = visibleListings.map((listing) => {
    const row = document.createElement("tr");
    const selectCell = document.createElement("td");
    const checkbox = document.createElement("input"); checkbox.type = "checkbox";
    checkbox.checked = selectedListingIds.has(String(listing._id)); checkbox.setAttribute("aria-label", `Select ${listing.title || "listing"}`);
    checkbox.addEventListener("change", () => {
      checkbox.checked ? selectedListingIds.add(String(listing._id)) : selectedListingIds.delete(String(listing._id));
      renderSellingListings(); updateBulkActions();
    });
    selectCell.append(checkbox); row.append(selectCell);

    const productCell = document.createElement("td"); productCell.className = "table-product";
    const photo = Array.isArray(listing.photos) ? listing.photos[0] : listing.photos;
    const image = document.createElement("img"); image.className = "table-thumb"; image.alt = "";
    image.src = photo || fallbackImage; image.onerror = () => { image.src = fallbackImage; };
    const productName = document.createElement("span"); productName.textContent = listing.title || "Untitled listing";
    productCell.append(image, productName); row.append(productCell);
    appendTableCell(row, listing.category || "—");
    appendTableCell(row, "You");
    appendTableCell(row, Array.isArray(listing.variants) && listing.variants.length ? listing.variants.join(", ") : "—");
    const stockCell = document.createElement("td");
    const stock = document.createElement("span");
    stock.className = `table-status ${listing.status === "sold" ? "sold" : listing.status === "rejected" ? "rejected" : "available"}`;
    stock.textContent = listing.status === "sold" ? "Sold" : listing.status === "rejected" ? "Rejected" : listing.status === "pending" ? "Under review" : "Available";
    stockCell.append(stock); row.append(stockCell);
    const age = listing.createdAt ? `${Math.max(0, Math.floor((Date.now() - new Date(listing.createdAt).getTime()) / 86400000))} days` : "—";
    appendTableCell(row, age);
    const editCell = document.createElement("td");
    const detailsUrl = `/listing?id=${encodeURIComponent(listing._id)}`;
    const editLink = document.createElement("button"); editLink.type = "button"; editLink.className = "listing-edit-link";
    editLink.title = "Edit listing"; editLink.setAttribute("aria-label", `Edit ${listing.title || "listing"}`);
    editLink.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m13.8 3.2 3 3L7 16H4v-3zM12 5l3 3"/></svg>';
    editLink.addEventListener("click", () => openEditListing(listing));
    editCell.append(editLink); row.append(editCell);
    const actionCell = document.createElement("td");
    const view = document.createElement("a"); view.className = "listing-view-link"; view.href = detailsUrl; view.textContent = "View";
    actionCell.append(view);
    if (listing.status !== "sold") {
      const soldButton = document.createElement("button"); soldButton.type = "button"; soldButton.className = "row-sold-button"; soldButton.textContent = "Mark sold";
      soldButton.addEventListener("click", async () => {
        if (!window.confirm(`Mark “${listing.title || "this listing"}” as sold? It will no longer appear in active listings.`)) return;
        soldButton.disabled = true; setPageMessage("Updating listing…");
        try {
          const response = await fetch(`/api/my/listings/${encodeURIComponent(listing._id)}/sold`, { method: "PATCH" });
          const result = await response.json();
          if (response.status === 401) return window.location.assign(`/login?next=${encodeURIComponent("/my-listings")}`);
          if (!response.ok) throw new Error(result.message || "Could not update this listing.");
          await loadMyListings(); setPageMessage(result.message);
        } catch (error) { setPageMessage(error.message || "Could not update this listing.", true); soldButton.disabled = false; }
      });
      actionCell.append(soldButton);
    }
    row.append(actionCell);
    return row;
  });
  sellingItems.replaceChildren(...rows);
  updateBulkActions();
}

function appendTableCell(row, value) {
  const cell = document.createElement("td"); cell.textContent = value == null || value === "" ? "—" : String(value); row.append(cell); return cell;
}

function updateBulkActions() {
  const count = selectedListingIds.size;
  document.querySelector("#selected-count").textContent = `${count} selected`;
  document.querySelectorAll("[data-bulk-action]").forEach((button) => { button.disabled = count === 0; });
  document.querySelector("#bulk-actions").classList.toggle("has-selection", count > 0);
  document.querySelector("#bulk-actions").hidden = count === 0;
}

document.querySelector("#listing-search").addEventListener("submit", (event) => { event.preventDefault(); renderSellingListings(); });
document.querySelector("#listing-query").addEventListener("input", renderSellingListings);
document.querySelector("#show-rejected").addEventListener("change", renderSellingListings);
document.querySelector("#category-filter").addEventListener("change", renderSellingListings);
document.querySelector("#status-filter").addEventListener("change", renderSellingListings);
document.querySelector("#toggle-filters").addEventListener("click", (event) => {
  const panel = document.querySelector("#listing-filters"); panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
});
document.querySelector("#select-all-listings").addEventListener("change", (event) => {
  const query = document.querySelector("#listing-query").value.trim().toLocaleLowerCase();
  const category = document.querySelector("#category-filter").value;
  const status = document.querySelector("#status-filter").value;
  const rejected = document.querySelector("#show-rejected").checked;
  sellingListings.filter((listing) => {
    const searchable = [listing.title, listing.category, listing.sku, listing.barcode].join(" ").toLocaleLowerCase();
    return (!query || searchable.includes(query)) && (!category || listing.category === category) && (!status || (listing.status || "active") === status) && (rejected || listing.status !== "rejected");
  }).forEach((listing) => event.currentTarget.checked ? selectedListingIds.add(String(listing._id)) : selectedListingIds.delete(String(listing._id)));
  renderSellingListings(); updateBulkActions();
});
document.querySelectorAll("[data-bulk-action]").forEach((button) => button.addEventListener("click", () => {
  if (button.dataset.bulkAction === "clear") { selectedListingIds.clear(); renderSellingListings(); updateBulkActions(); }
  if (button.dataset.bulkAction === "sold") markSelectedSold();
}));

async function markSelectedSold() {
  const active = sellingListings.filter((listing) => selectedListingIds.has(String(listing._id)) && listing.status !== "sold");
  if (!active.length) return;
  if (!window.confirm(`Mark ${active.length} selected listing${active.length === 1 ? "" : "s"} as sold?`)) return;
  const buttons = document.querySelectorAll("[data-bulk-action]"); buttons.forEach((button) => { button.disabled = true; });
  setPageMessage("Updating selected listings…");
  try {
    for (const listing of active) {
      const response = await fetch(`/api/my/listings/${encodeURIComponent(listing._id)}/sold`, { method: "PATCH" });
      const result = await response.json();
      if (response.status === 401) return window.location.assign(`/login?next=${encodeURIComponent("/my-listings")}`);
      if (!response.ok) throw new Error(result.message || "Could not update selected listings.");
    }
    selectedListingIds.clear(); await loadMyListings(); setPageMessage(`${active.length} listing${active.length === 1 ? "" : "s"} marked as sold.`);
  } catch (error) { setPageMessage(error.message || "Could not update selected listings.", true); updateBulkActions(); }
}

function makeCard(listing, { owned }) {
  const card = document.createElement("article");
  card.className = "my-item-card";

  const photo = Array.isArray(listing.photos) ? listing.photos[0] : listing.photos;
  const image = document.createElement("img");
  image.className = "my-item-image";
  image.src = typeof photo === "string" && photo ? photo : fallbackImage;
  image.alt = listing.title ? `${listing.title} photo` : "Listing photo";
  image.onerror = () => { image.src = fallbackImage; };

  const content = document.createElement("div");
  content.className = "my-item-content";

  const topline = document.createElement("div");
  topline.className = "my-item-topline";
  const category = document.createElement("span");
  category.className = "my-item-category";
  category.textContent = listing.category || "Item";
  const status = document.createElement("span");
  status.className = `my-item-status${listing.status === "sold" ? " sold" : ""}`;
  status.textContent = listing.status === "sold" ? "Sold" : (listing.status || "Active");
  topline.append(category, status);

  const title = document.createElement("a");
  title.className = "my-item-title";
  title.href = `/listing?id=${encodeURIComponent(listing._id)}`;
  title.textContent = listing.title || "Untitled listing";

  const price = document.createElement("p");
  price.className = "my-item-price";
  price.textContent = `₹${Number(listing.price || 0).toLocaleString("en-IN")}`;

  const meta = document.createElement("div");
  meta.className = "my-item-meta";
  const location = document.createElement("span");
  location.textContent = listing.location || "Location unavailable";
  const date = document.createElement("span");
  const dateValue = owned ? listing.createdAt : (listing.soldAt || listing.updatedAt);
  date.textContent = dateValue
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(dateValue))
    : "Date unavailable";
  meta.append(location, date);

  content.append(topline, title, price, meta);
  if (!owned && listing.seller?.name) {
    const seller = document.createElement("p");
    seller.className = "my-item-seller";
    seller.textContent = `Seller: ${listing.seller.name}`;
    content.append(seller);
  }

  if (owned && listing.status !== "sold") {
    const actions = document.createElement("div");
    actions.className = "my-item-actions";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Mark as sold";
    button.addEventListener("click", async () => {
      if (!window.confirm(`Mark “${listing.title || "this listing"}” as sold? It will no longer appear in active listings.`)) return;
      button.disabled = true;
      setPageMessage("Updating listing…");
      try {
        const response = await fetch(`/api/my/listings/${encodeURIComponent(listing._id)}/sold`, { method: "PATCH" });
        const result = await response.json();
        if (response.status === 401) {
          window.location.assign(`/login?next=${encodeURIComponent("/my-listings")}`);
          return;
        }
        if (!response.ok) throw new Error(result.message || "Could not update this listing.");
        await loadMyListings();
        setPageMessage(result.message);
      } catch (error) {
        setPageMessage(error.message || "Could not update this listing.", true);
        button.disabled = false;
      }
    });
    actions.append(button);
    content.append(actions);
  }

  card.append(image, content);
  return card;
}

async function loadMyListings({ quiet = false } = {}) {
  if (!quiet) setPageMessage("Loading your listings…");
  try {
    const response = await fetch("/api/my/listings", { cache: "no-store" });
    if (response.status === 401) {
      window.location.assign(`/login?next=${encodeURIComponent("/my-listings")}`);
      return;
    }
    if (response.status === 403) {
      setPageMessage("This account has been suspended. Contact support if you think this is a mistake.", true);
      return;
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not load your listings.");

    const selling = data.selling || [];
    sellingListings = selling;
    const bought = data.bought || [];
    const categoryFilter = document.querySelector("#category-filter");
    const selectedCategory = categoryFilter.value;
    const categories = [...new Set(selling.map((listing) => listing.category).filter(Boolean))].sort();
    categoryFilter.replaceChildren(new Option("All categories", ""), ...categories.map((category) => new Option(category, category)));
    categoryFilter.value = selectedCategory;
    renderSellingListings();
    boughtItems.replaceChildren(...(bought.length
      ? bought.map((listing) => makeCard(listing, { owned: false }))
      : []));
    if (!bought.length) addEmptyMessage(boughtItems, "Items you buy on Shuffle will show up here.");
    if (!quiet) setPageMessage("");
    const currentUrl = new URL(window.location.href);
    const requestedEditId = currentUrl.searchParams.get("edit");
    if (requestedEditId) {
      currentUrl.searchParams.delete("edit");
      window.history.replaceState({}, "", currentUrl);
      const listingToEdit = sellingListings.find((listing) => String(listing._id) === requestedEditId);
      if (listingToEdit) openEditListing(listingToEdit);
      else setPageMessage("That listing isn’t in your selling list.", true);
    }
  } catch (error) {
    setPageMessage(error.message || "Could not load your listings. Please refresh and try again.", true);
    const row = document.createElement("tr"); const cell = document.createElement("td");
    cell.colSpan = 9; cell.className = "table-empty"; cell.textContent = "Your selling list could not be loaded.";
    row.append(cell); sellingItems.replaceChildren(row);
    addEmptyMessage(boughtItems, "Your purchase history could not be loaded.");
  } finally {
    const pageLoader = document.querySelector("[data-page-loader]");
    if (pageLoader) pageLoader.hidden = true;
  }
}

loadMyListings();
