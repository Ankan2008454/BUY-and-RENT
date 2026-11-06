const dashboardMessage = document.querySelector("[data-dashboard-message]");
const listingsBody = document.querySelector("[data-listings-body]");
const usersBody = document.querySelector("[data-users-body]");
const contactClicksBody = document.querySelector("[data-contact-clicks-body]");
const reportsBody = document.querySelector("[data-reports-body]");
const pageViewsBody = document.querySelector("[data-page-views-body]");
const listingStorageValue = document.querySelector("[data-listing-storage]");
const listingStorageDetail = document.querySelector("[data-listing-storage-detail]");
const listingStorageMeter = document.querySelector("[data-listing-storage-meter]");
const listingStorageMeterTrack = listingStorageMeter?.parentElement;
const signoutButton = document.querySelector("[data-admin-signout]");
const viewAllListingsLink = document.querySelector("[data-view-all-listings]");
const viewAllUsersLink = document.querySelector("[data-view-all-users]");
let dashboardListings = [];
let dashboardUsers = [];
let showingAllListings = false;
let showingAllUsers = false;

viewAllListingsLink?.addEventListener("click", (event) => {
  event.preventDefault();
  showingAllListings = !showingAllListings;
  renderListings(showingAllListings ? dashboardListings : dashboardListings.slice(0, 8));
  viewAllListingsLink.textContent = showingAllListings ? "Show recent listings" : "View all listings";
});

viewAllUsersLink?.addEventListener("click", (event) => {
  event.preventDefault();
  showingAllUsers = !showingAllUsers;
  renderUsers(showingAllUsers ? dashboardUsers : dashboardUsers.slice(0, 8));
  viewAllUsersLink.textContent = showingAllUsers ? "Show recent users" : "View all users";
});

signoutButton?.addEventListener("click", async () => {
  try {
    await fetch("/api/admin/signout", { method: "POST" });
  } finally {
    window.location.assign("/admin?mode=100404");
  }
});

const formatCurrency = (amount) => {
  const value = Number(amount);
  return Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value)
    : "—";
};

const formatDate = (date) => {
  if (!date) return "—";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(parsed);
};

const formatBytes = (bytes) => {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return "—";
  if (value < 1024) return `${value} B`;
  const units = ["KiB", "MiB", "GiB"];
  let scaled = value / 1024;
  let unit = units[0];
  for (let index = 1; scaled >= 1024 && index < units.length; index += 1) {
    scaled /= 1024;
    unit = units[index];
  }
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(scaled)} ${unit}`;
};

const addCell = (row, value, className) => {
  const cell = document.createElement("td");
  cell.textContent = value == null || value === "" ? "—" : String(value);
  if (className) cell.className = className;
  row.append(cell);
  return cell;
};

const showEmpty = (body, columns, message) => {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = columns;
  cell.className = "empty-state";
  cell.textContent = message;
  row.append(cell);
  body.replaceChildren(row);
};

const createDeleteButton = ({ type, id, label }) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "delete-button";
  button.textContent = "Delete";
  button.addEventListener("click", async () => {
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    button.disabled = true;
    try {
      const response = await fetch(`/api/admin/${type}/${encodeURIComponent(id)}`, { method: "DELETE" });
      const result = await response.json();
      if (response.status === 401) {
        window.location.assign("/admin?mode=100404");
        return;
      }
      if (!response.ok) throw new Error(result.message || `Could not delete ${label}.`);
      dashboardMessage.textContent = result.message;
      await loadDashboard();
    } catch (error) {
      dashboardMessage.textContent = error.message || `Could not delete ${label}.`;
      button.disabled = false;
    }
  });
  return button;
};

const createMarkSoldButton = (listing) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "mark-sold-button";
  button.textContent = "Mark sold";
  button.addEventListener("click", async () => {
    if (!window.confirm(`Mark “${listing.title || "this listing"}” as sold? It will no longer appear in active listings.`)) return;
    button.disabled = true;
    try {
      const response = await fetch(`/api/admin/listings/${encodeURIComponent(listing._id)}/sold`, { method: "PATCH" });
      const result = await response.json();
      if (response.status === 401) {
        window.location.assign("/admin?mode=100404");
        return;
      }
      if (!response.ok) throw new Error(result.message || "Could not mark this listing as sold.");
      dashboardMessage.textContent = result.message;
      await loadDashboard();
    } catch (error) {
      dashboardMessage.textContent = error.message || "Could not mark this listing as sold.";
      button.disabled = false;
    }
  });
  return button;
};

const createSuspensionButton = (user) => {
  const suspended = Boolean(user.accountSuspendedAt);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "suspension-button";
  button.textContent = suspended ? "Restore" : "Suspend";
  button.addEventListener("click", async () => {
    const action = suspended ? "restore" : "suspend";
    if (!window.confirm(`${action[0].toUpperCase()}${action.slice(1)} ${user.name || user.email}'s account?`)) return;
    button.disabled = true;
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(user._id)}/suspension`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suspended: !suspended })
      });
      const result = await response.json();
      if (response.status === 401) {
        window.location.assign("/admin?mode=100404");
        return;
      }
      if (!response.ok) throw new Error(result.message || `Could not ${action} the account.`);
      dashboardMessage.textContent = result.message;
      await loadDashboard();
    } catch (error) {
      dashboardMessage.textContent = error.message || `Could not ${action} the account.`;
      button.disabled = false;
    }
  });
  return button;
};

const renderListings = (listings) => {
  if (!listings.length) return showEmpty(listingsBody, 6, "No listings yet.");

  const rows = listings.map((listing) => {
    const row = document.createElement("tr");
    addCell(row, listing.title);
    addCell(row, listing.category);
    addCell(row, formatCurrency(listing.price));
    addCell(row, listing.location);
    const statusCell = addCell(row, "");
    const badge = document.createElement("span");
    badge.className = `status-badge status-${listing.status || "active"}`;
    badge.textContent = listing.status || "active";
    statusCell.append(badge);
    const actionCell = document.createElement("td");
    actionCell.className = "row-actions";
    const link = document.createElement("a");
    link.className = "text-link";
    link.href = `/listing?id=${encodeURIComponent(listing._id)}`;
    link.textContent = "View";
    actionCell.append(link);
    if ((listing.status || "active") === "active") {
      actionCell.append(createMarkSoldButton(listing));
    }
    actionCell.append(createDeleteButton({
      type: "listings",
      id: listing._id,
      label: `listing “${listing.title || "Untitled listing"}”`
    }));
    row.append(actionCell);
    return row;
  });
  listingsBody.replaceChildren(...rows);
};

const renderUsers = (users) => {
  if (!users.length) return showEmpty(usersBody, 6, "No registered users yet.");

  const rows = users.map((user) => {
    const row = document.createElement("tr");
    addCell(row, user.name);
    addCell(row, user.email);
    addCell(row, user.phone);
    addCell(row, formatDate(user.createdAt));
    const accountCell = addCell(row, user.accountSuspendedAt ? "Suspended" : "Active");
    if (user.accountSuspendedAt) accountCell.className = "account-suspended";
    const actionCell = document.createElement("td");
    actionCell.className = "row-actions";
    actionCell.append(createSuspensionButton(user));
    actionCell.append(createDeleteButton({
      type: "users",
      id: user._id,
      label: `user “${user.name || user.email || "this user"}” and their listings`
    }));
    row.append(actionCell);
    return row;
  });
  usersBody.replaceChildren(...rows);
};

const renderContactClicks = (contactClicks) => {
  if (!contactClicks.length) return showEmpty(contactClicksBody, 5, "No phone or call activity yet.");
  const rows = contactClicks.map((click) => {
    const row = document.createElement("tr");
    const buyer = click.buyer;
    const buyerDetails = buyer
      ? [buyer.name || "User", buyer.email, buyer.phone].filter(Boolean).join(" · ")
      : "Guest";
    addCell(row, buyerDetails);
    addCell(row, click.buyerHall || "—");
    addCell(row, click.listing?.title || "Listing unavailable");
    const actionLabel = click.action === "purchase_confirmed"
      ? "Purchase confirmed"
      : click.action === "call"
        ? "Call button clicked"
        : "Phone number revealed";
    addCell(row, actionLabel);
    addCell(row, formatDate(click.createdAt));
    return row;
  });
  contactClicksBody.replaceChildren(...rows);
};

const renderReports = (reports) => {
  if (!reports.length) return showEmpty(reportsBody, 7, "No listing reports yet.");
  const reasonLabels = { scam: "Scam or fraud", prohibited: "Prohibited item", misleading: "Misleading information", duplicate: "Duplicate listing", other: "Other" };
  const rows = reports.map((report) => {
    const row = document.createElement("tr");
    const listingCell = document.createElement("td");
    if (report.listing) {
      const link = document.createElement("a");
      link.className = "text-link";
      link.href = `/listing?id=${encodeURIComponent(report.listing._id)}`;
      link.textContent = report.listing.title || "View listing";
      listingCell.append(link);
    } else listingCell.textContent = "Listing unavailable";
    row.append(listingCell);
    addCell(row, reasonLabels[report.reason] || report.reason);
    addCell(row, report.details);
    addCell(row, report.reporter ? [report.reporter.name, report.reporter.email].filter(Boolean).join(" · ") : "Account unavailable");
    addCell(row, formatDate(report.createdAt));
    addCell(row, report.status === "reviewed" ? "Reviewed" : "Open");
    const actionCell = document.createElement("td");
    actionCell.className = "row-actions";
    if (report.status !== "reviewed") {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "mark-sold-button";
      button.textContent = "Mark reviewed";
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          const response = await fetch(`/api/admin/reports/${encodeURIComponent(report._id)}/reviewed`, { method: "PATCH" });
          const result = await response.json();
          if (response.status === 401) return window.location.assign("/admin?mode=100404");
          if (!response.ok) throw new Error(result.message || "Could not update report.");
          dashboardMessage.textContent = result.message;
          await loadDashboard();
        } catch (error) {
          dashboardMessage.textContent = error.message || "Could not update report.";
          button.disabled = false;
        }
      });
      actionCell.append(button);
    } else actionCell.textContent = "—";
    row.append(actionCell);
    return row;
  });
  reportsBody.replaceChildren(...rows);
};

const renderPageViews = (pageViews) => {
  if (!pageViews.length) return showEmpty(pageViewsBody, 3, "No page views recorded yet.");
  const rows = pageViews.map((pageView) => {
    const row = document.createElement("tr");
    addCell(row, pageView.path);
    addCell(row, Number(pageView.totalOpens).toLocaleString());
    addCell(row, Number(pageView.uniqueVisitors).toLocaleString());
    return row;
  });
  pageViewsBody.replaceChildren(...rows);
};

const loadDashboard = async () => {
  try {
    const response = await fetch("/api/admin/dashboard", {
      headers: { Accept: "application/json" }
    });
    if (response.status === 401) {
      window.location.assign("/admin?mode=100404");
      return;
    }
    if (!response.ok) throw new Error("The server could not load dashboard data.");

    const data = await response.json();
    document.querySelector("[data-total-listings]").textContent = data.stats.totalListings;
    document.querySelector("[data-total-users]").textContent = data.stats.totalUsers;
    document.querySelector("[data-needs-review]").textContent = data.stats.needsReview;
    const listingStorage = data.listingStorage;
    if (listingStorage) {
      const usedBytes = Number(listingStorage.bytes) || 0;
      const limitBytes = Number(listingStorage.databaseLimitBytes) || 0;
      const usedPercent = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
      if (listingStorageValue) listingStorageValue.textContent = formatBytes(usedBytes);
      if (listingStorageDetail) {
        listingStorageDetail.textContent = `${Number(listingStorage.listings || 0).toLocaleString()} listings · ${formatBytes(listingStorage.documentBytes || 0)} data + ${formatBytes(listingStorage.indexBytes || 0)} indexes · ${usedPercent.toFixed(2)}% of ${formatBytes(limitBytes)} estimated database limit`;
      }
      if (listingStorageMeter) listingStorageMeter.style.width = `${usedPercent}%`;
      if (listingStorageMeterTrack) listingStorageMeterTrack.setAttribute("aria-valuenow", usedPercent.toFixed(2));
    } else {
      if (listingStorageValue) listingStorageValue.textContent = "—";
      if (listingStorageDetail) listingStorageDetail.textContent = "Storage estimate unavailable; listings and users loaded normally.";
      if (listingStorageMeter) listingStorageMeter.style.width = "0%";
      if (listingStorageMeterTrack) listingStorageMeterTrack.setAttribute("aria-valuenow", "0");
    }
    dashboardListings = data.listings || [];
    dashboardUsers = data.users || [];
    showingAllListings = false;
    showingAllUsers = false;
    if (viewAllListingsLink) viewAllListingsLink.textContent = "View all listings";
    if (viewAllUsersLink) viewAllUsersLink.textContent = "View all users";
    renderListings(dashboardListings.slice(0, 8));
    renderUsers(dashboardUsers.slice(0, 8));
    renderContactClicks(data.contactClicks || []);
    renderReports(data.reports || []);
    renderPageViews(data.pageViews || []);
    dashboardMessage.textContent = "Data updated just now.";
  } catch (error) {
    dashboardMessage.textContent = error.message || "Unable to load marketplace data.";
    showEmpty(listingsBody, 6, "Could not load listings. Refresh to try again.");
    showEmpty(usersBody, 6, "Could not load users. Refresh to try again.");
    showEmpty(contactClicksBody, 5, "Could not load contact activity. Refresh to try again.");
    showEmpty(reportsBody, 7, "Could not load reports. Refresh to try again.");
    showEmpty(pageViewsBody, 3, "Could not load page views. Refresh to try again.");
    if (listingStorageDetail) listingStorageDetail.textContent = "Could not load listing storage. Refresh to try again.";
  } finally {
    const pageLoader = document.querySelector("[data-page-loader]");
    if (pageLoader) pageLoader.hidden = true;
  }
};

loadDashboard();
