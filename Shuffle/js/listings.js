const form=document.querySelector('#post-ad-form')
form.addEventListener('submit',async function(event){
    event.preventDefault();
    const title=document.querySelector('#title').value;
    const price=document.querySelector('#price').value;
    const location=document.querySelector('#location').value;
    const description=document.querySelector('#description').value;
    const photos=document.querySelector('#photos').value;
    const category=document.querySelector('#category').value
    const ad={
        title:title,
        price:price,
        location:location,
        description:description,
        photos:photos,
        category:category
    }
    const response=await fetch('/api/post',{
        method:'POST',
        headers:{
            'Content-Type':'application/json'
        },
        body:JSON.stringify(ad)
    })
    const result=await response.json();
    console.log(result);
})