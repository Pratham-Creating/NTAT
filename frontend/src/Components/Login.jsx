import { Link } from "react-router-dom"
import LogoSVG from "../SVGComp/LogoSVG";
import { useState } from "react";



export default function Login(){
    const [loginData,setLoginData] = useState({
        mobile_number: "",
        password: ""
    })

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setLoginData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) =>{
        e.preventDefault();

        const loginRes = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`,{
            method: "POST",
            headers : {
                "Content-Type" : "application/json"
            },
            credentials : "include",
            body: JSON.stringify({
                mobile_number : loginData.mobile_number,
                password : loginData.password
            })
        });

        if(loginRes.ok){
            window.location.href = "/shop"; 

        }

    }


    return(

        <section className="mainSignup">
            <div className="signupLogo">
                <LogoSVG/>
            </div>
            <div className="signupForm">
                    <section>
                        <form className="form" onSubmit={handleSubmit} >
                            <span>Login to Account</span>
                            
                            <div className="formField">
                                <label htmlFor="number">Mobile Number</label>
                                <input id="number" type="number" name="mobile_number" placeholder="" onChange={handleInputChange} />

                                <label htmlFor="password">Password</label>
                                <input id="password" type="password" name="password" placeholder="" onChange={handleInputChange} />
                            </div>
                            <button className="signupSubmit" type="submit">Login</button>

                            
                        </form>
                        <div className="changeLink">Don't Have An Accout?  <Link to ="/signup" className="loginLink">Create Account</Link></div>
                    </section>
            </div>
        </section>
        
    )
}