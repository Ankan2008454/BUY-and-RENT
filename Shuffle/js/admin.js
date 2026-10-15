const dashboardMessage = document.querySelector("[data-dashboard-message]");
const listingsBody = document.querySelector("[data-listings-body]");
const usersBody = document.querySelector("[data-users-body]");
const contactClicksBody = document.querySelector("[data-contact-clicks-body]");
const signoutButton = document.querySelector("[data-admin-signout]");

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
    link.href = `listing-detail.html?id=${encodeURIComponent(listing._id)}`;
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
  if (!contactClicks.length) return showEmpty(contactClicksBody, 4, "No phone or call activity yet.");
  const rows = contactClicks.map((click) => {
    const row = document.createElement("tr");
    const buyer = click.buyer;
    const buyerDetails = buyer
      ? [buyer.name || "User", buyer.email, buyer.phone].filter(Boolean).join(" · ")
      : "Guest";
    addCell(row, buyerDetails);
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
    renderListings(data.listings || []);
    renderUsers(data.users || []);
    renderContactClicks(data.contactClicks || []);
    dashboardMessage.textContent = "Data updated just now.";
  } catch (error) {
    dashboardMessage.textContent = error.message || "Unable to load marketplace data.";
    showEmpty(listingsBody, 6, "Could not load listings. Refresh to try again.");
    showEmpty(usersBody, 6, "Could not load users. Refresh to try again.");
    showEmpty(contactClicksBody, 4, "Could not load contact activity. Refresh to try again.");
  }
};

loadDashboard();
