(() => {
  const path = window.location.pathname;
  if (!path || path === "/admin") return;

  fetch("/api/page-views", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
    keepalive: true
  }).catch(() => {
    // Analytics should never interrupt page use.
  });
})();
