const signupForm=document.querySelector("#signup-form");
if(signupForm)
{
    signupForm.addEventListener("submit",async(event)=>{
        event.preventDefault();
        const formData=new FormData(signupForm)
        const user={
            name:formData.get("name"),
            email:formData.get("email"),
            phone:formData.get("phone"),
            password:formData.get("password")
        }
        const response=await fetch("/api/signup",{
            method:"POST",
            headers:{
                "Content-Type":"application/json"
            },
            body:JSON.stringify(user)
        })
        const result=await response.json();
        console.log(result)
    })
}