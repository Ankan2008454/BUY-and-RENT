const form = document.querySelector("#post-ad-form");
const photoInput = document.querySelector("#photos");
const imageDrop = document.querySelector(".image-drop");
const defaultDropText =
    "Drag photos here, or click to upload (up to 8 images)";

function showSelectedPhotos(files) {
    imageDrop.textContent = files.length
        ? `${files.length} photo(s) selected: ${Array.from(
              files,
              (file) => file.name
          ).join(", ")}`
        : defaultDropText;
}

photoInput.addEventListener("change", () => {
    showSelectedPhotos(photoInput.files);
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
    showSelectedPhotos(photoInput.files);
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;

    try {
        const response = await fetch("/api/post", {
            method: "POST",
            body: new FormData(form)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to post ad");
        }

        window.location.href = `/?refresh=${Date.now()}`;
    } catch (error) {
        console.error("Error posting ad:", error);
        alert(error.message || "Could not post the ad. Please try again.");
        submitButton.disabled = false;
    }
});