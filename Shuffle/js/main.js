async function loadListing()
{
    try{
        const response=await fetch("/api/listings");
        console.log("Response recieved:",response);
        const listings=await response.json();
        console.log("Listings:",listings)
        const listingGrid=document.querySelector("#listing-grid")
        listingGrid.innerHTML="";
        listings.forEach((listing)=>{
            const card=document.createElement("a")
            card.href="listing-detail.html";
            card.className="listing-card";
            card.innerHTML=`
            <img
                src="assets/images/placeholder.svg"
                alt="${listing.title}"
                class="listing-img">
            <p class="listing-price">Rs ${listing.price}</p>
            <p class="listing-title">Rs ${listing.title}</p>
            <div class="listing-meta">
                <span>${listing.location}</span>
                <span>Just now</span>
            </dv>
            `;
            listingGrid.appendChild(card);
        })
    }
    catch(error)
    {
        console.log("Error loading listings:",error);
    }
}
loadListing();