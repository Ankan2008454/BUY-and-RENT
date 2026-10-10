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
const authArea=document.querySelector("#auth-area");
const loggedInUser=localStorage.getItem("loggedInUser");
if(authArea && loggedInUser)
{
    authArea.innerHTML=`
    <div class="account-area">
    <button class="avatar-btn" id="avatar-btn">
        <img src="img/user.svg">
    </button>
    <div class="account-menu" id="account-menu">
    <div class="account-info">
       <h3>${JSON.parse(loggedInUser).name}</h3>
       <p>${JSON.parse(loggedInUser).email}</p>
    </div>
    <hr>
    <a href="#">My Listings</a>
    <a href="#">Settings</a>
    <button class="logout-btn" id="logout-btn">
     Logout
    </button>
    </div>
    </div>
    `
}
const avatarbtn=document.querySelector("#avatar-btn");
const accountMenu=document.querySelector("#account-menu");
if(avatarbtn && accountMenu)
{
    avatarbtn.addEventListener("click",()=>{
        if(accountMenu.style.display==="block")
        {
            accountMenu.style.display="none";
        }else
        {
            accountMenu.style.display="block";
        }
    })
    const logoutbtn=document.querySelector("#logout-btn");
    if(logoutbtn)
    {
            logoutbtn.addEventListener("click",()=>{
            const popup=document.createElement("div");
            popup.className="logout-popup"
            popup.innerHTML=`
            <div class="logout-box">
                <h2>logout</h2>
                <p>Are you sure want to logout?</p>
                <div class="logout-actions">
                    <button id="cancel-logout">Cancel</button>
                    <button id="confirm-logout">Logout</button>
                </div>
            </div>
            `
            document.body.appendChild(popup);
            document.querySelector("#cancel-logout").addEventListener("click",()=>{
                popup.remove();
            })
            document.querySelector("#confirm-logout").addEventListener("click",()=>{
                localStorage.removeItem("loggedInUser")
                window.location.href="/login.html";
            })
        })
    }
}