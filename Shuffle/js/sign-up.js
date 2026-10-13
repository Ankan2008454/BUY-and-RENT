const form = document.querySelector("#signup-form");
const signupBtn = document.querySelector("#signup-btn");

const inputs = form.querySelectorAll("input");

function checkForm() {
    let allFilled = true;

    inputs.forEach(input => {
        if (input.type === "checkbox") {
            if (!input.checked) {
                allFilled = false;
            }
        } else {
            if (input.value.trim() === "") {
                allFilled = false;
            }
        }
    });

    signupBtn.disabled = !allFilled;
}

inputs.forEach(input => {
    input.addEventListener("input", checkForm);
    input.addEventListener("change", checkForm);
});

checkForm();