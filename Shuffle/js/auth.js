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
        const message = document.querySelector("#signup-message");
        message.textContent = result.message;
        console.log(result)
        if(response.ok)
        {
            window.location.href="/login.html";
        }
    })
}
const loginForm=document.querySelector("#login-form");
if(loginForm)
{
    loginForm.addEventListener("submit",async(event)=>{
        event.preventDefault();
        const formData=new FormData(loginForm);
        const user={
            email:formData.get("email"),
            password:formData.get("password")
        }
        const response=await fetch("/api/login",{
            method:"POST",
            headers:{
                "Content-Type":"application/json"
            },
            body:JSON.stringify(user)
        })
        const result=await response.json();
        console.log(result)
        if(response.ok)
        {
            localStorage.setItem("loggedInUser",JSON.stringify(result.user));
            alert("Login Successful")
            window.location.href="/"
        }
        else
        {
            alert(result.message);
        }
    })
}