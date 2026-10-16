(() => {
  document.addEventListener("copy", (event) => {
    if (!event.target.closest?.("input, textarea, [contenteditable='true']")) {
      event.preventDefault();
    }
  });

  document.addEventListener("cut", (event) => {
    if (!event.target.closest?.("input, textarea, [contenteditable='true']")) {
      event.preventDefault();
    }
  });

  document.addEventListener("dragstart", (event) => {
    event.preventDefault();
  }, true);
})();
