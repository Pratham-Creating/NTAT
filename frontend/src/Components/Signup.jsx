import Logo2SVG from "../SVGComp/Logo2SVG";
import WallSVG from "../SVGComp/WallSVG";
import plantImg from "../assets/Plant.png";
import TableSVG from "../SVGComp/TableSVG";
import {Link} from "react-router-dom"
import "./Styles/Signup.css";
import { useState } from "react";

export default function  Signup(){
    const [isChecked, setIsChecked] = useState(false);

    const [formData,setFormData] = useState({
        name:"",
        mobile_number: "",
        email:""
    })
     
    const [otpMode,setOtpMode] = useState(false);
    const [otp,setOtp] = useState("");


    //Hadle Input Change
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };


    const handleSubmit = async (e) => {
        e.preventDefault();

        const res = await fetch("/auth/request_otp", {
            method: "POST",
            headers: {
            "Content-Type": "application/json"
            },
            body: JSON.stringify(formData)
        });

        if (res.ok) {
            setOtpMode(true); // switch to OTP form
        } else {
            console.log("Error sending OTP");
        }
    };


    const handleOTPSubmit = async (e) =>{
        e.preventDefault();

        const res = await fetch("/auth/check_otp",{
            method : "POST",
            headers : {
                "Content-Type" :"application/json"
            },
            body : JSON.stringify({
                email:formData.email,
                otp_entered: otp
            })
        });

        if(res.ok){
            console.log("Registered")
        }else{
            console.log("Error")
        }
    }




    const handleChange = (e) => {
        setIsChecked(e.target.checked);
    };


    


    return(
        <div className="mainSignup">
            <WallSVG className = "wall"/>
            <section className="signupPage">
                <div className="signupLogo">
                    <Logo2SVG/>
                </div>
                <div className="signupForm">
                    <div className="formPlant">
                        <img src={plantImg}></img>
                    </div>


                    {!otpMode ? (
                            <>
                                <form className="form" onSubmit={handleSubmit}>
                                <span>Create Your Account</span>
                                <span>Already Have An Accout?  <Link to ="/login" className="loginLink">Login</Link></span>
                                <div className="formField">
                                    <input id="name" type="text" name="name" placeholder="Name" onChange={handleInputChange} />
                                    <input id="number" type="number" name="mobile_number" placeholder="Number" onChange={handleInputChange} />
                                    <input id="email" type="email" name="email" placeholder="Email" onChange={handleInputChange} />
                                </div>
                                <label id="signupTerms">
                                    <input 
                                    type="checkbox"checked={isChecked} onChange={handleChange}/>
                                    I accept the terms and conditions
                                </label>
                                <button className="signupSubmit" type="submit">Get OTP</button>
                                </form>
                            </>
                        ) : (
                            <>
                                <form className="form" onSubmit={handleOTPSubmit}>
                                <span>Enter OTP</span>
                                <input
                                type="text"
                                placeholder="Enter OTP"
                                value={otp}
                                onChange={(e) => setOtp(e.target.value)}
                                />
                                <button className="signupSubmit" type="submit">Verify OTP</button>
                                </form>
                            </>
                    )}




                    <div className="formTable">
                        <TableSVG/>
                    </div>
                </div>
            </section>
        </div>
    ) 
}