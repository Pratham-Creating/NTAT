import LogoSVG from "../SVGComp/LogoSVG";
import WallSVG from "../SVGComp/WallSVG";
import plantImg from "../assets/Plant.png";
import TableSVG from "../SVGComp/TableSVG";
import {Link} from "react-router-dom"
import "./Styles/Signup.css";
import { useEffect, useState } from "react";
import { useLoader } from "../Layouts/LoaderProvider"
import toast from "react-hot-toast";


export default function  Signup(){

    //State for terms condition
    const [isChecked, setIsChecked] = useState(false);


    //state to get form data filled by user
    const [formData,setFormData] = useState({
        name:"",
        mobile_number: "",
        email:""
    })
     
    //change the form to OTP form
    const [otpMode,setOtpMode] = useState(false);

    //To get the otp entered by user
    const [otp,setOtp] = useState("");

    const {setLoading} = useLoader();


    const[isPass,setIsPass] = useState(false)
    const [password,setPassword] = useState("");
    const [repassword, setRepassword] = useState("");


    //Hadle Input Change
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };


    const handleSubmit = async (e) => {
        e.preventDefault();

        setLoading(true);


        const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/request_otp`, {
            method: "POST",
            headers: {
            "Content-Type": "application/json"
            },
            body: JSON.stringify(formData)
        });

        if (res.ok) {
            setOtpMode(true);
            toast.success("OTP sent to entered Mail ID",{
                style: {
                    width: '30rem',
                    height: '15rem',
                    fontSize: '2.5rem',
                }
            });
        } else {
            toast.error("Data Entered Is Invalid");
        }
        setLoading(false);

    };

    const handlePasswordSubmit = async (e) =>{
        e.preventDefault();

        setLoading(true);


        if (password == repassword){

            const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/generate_password`, {
                method : "POST",
                headers : {
                    "Content-Type" : "application/json"
                },

                body: JSON.stringify({
                    email: formData.email,
                    password : password
                })
            });
            if (res.ok){
                //Auto Login 

                

                const loginRes = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`,{
                    method: "POST",
                    headers : {
                        "Content-Type" : "application/json"
                    },
                    credentials : "include",
                    body: JSON.stringify({
                        mobile_number : formData.mobile_number,
                        password : password
                    })
                });

                setLoading(false);
                window.location.href = "/home";

                toast.success("Account Created Successfully",{
                    style: {
                        width: '30rem',
                        height: '15rem',
                        fontSize: '2.5rem',
                    }
                });
            }
        }
        
        
    }

    const handleOTPSubmit = async (e) =>{
        e.preventDefault();

        setLoading(true);

        const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/check_otp`,{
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

            setIsPass(true)
            toast.success("Please Create a passoword for your account",{
                style: {
                    width: '30rem',
                    height: '15rem',
                    fontSize: '2.5rem',
                }
            });
        }else{
            console.log("Error")
        }
        setLoading(false);
    }

    




    const handleChange = (e) => {
        setIsChecked(e.target.checked);
    };

    const formCondition = ()=>{
        if (!otpMode){
            return(
            <section>
                    <form className="form" onSubmit={handleSubmit}>
                        <span>Create Account</span>
                        
                        <div className="formField">
                            <label htmlFor="name">Name</label>
                            <input id="name" type="text" name="name" placeholder="Pratham" onChange={handleInputChange} />

                            <label htmlFor="number">Mobile Number</label>
                            <div className="phone-input">
                            {/* <span id="prefixNum">+91</span> */}

                            <input
                                id="number"
                                type="tel"
                                name="mobile_number"
                                placeholder="9876543210"
                                maxLength={10}
                                pattern="[0-9]{10}"
                                onChange={handleInputChange}
                            />
                            </div>

                            <label htmlFor="email">Email</label>
                            <input id="email" type="email" name="email" placeholder="someone@example.com" onChange={handleInputChange} />
                        </div>
                        <button className="signupSubmit" type="submit">Get OTP</button>

                        
                    </form>
                    <div className="changeLink">Already Have An Accout?  <Link to ="/login" className="loginLink">Login</Link></div>
            </section>
            )
        }else if(otpMode && isPass){
            return(
                <form className="form" onSubmit={handlePasswordSubmit}>
                    <span>Generate Password</span>

                    <div className="formField">
                        <label htmlFor="password">Enter Password</label>
                        <input id="password" type="password" placeholder="Enter Password" name="password" onChange={(e) => setPassword(e.target.value)} />

                        <label htmlFor="repassword">Confirm Password</label>
                        <input id="repassword" type="password" placeholder="Enter Password" name="repassword" onChange={(e) => setRepassword(e.target.value)} />
                    </div>

                    <button className="signupSubmit"  type="submit">Save Password</button>
                    
                </form>
            )
        }else if(otpMode){
            return(
                <form className="form" onSubmit={handleOTPSubmit}>
                    <span>Enter OTP</span>

                    <div className="formField">
                        <input
                        type="text"
                        placeholder="Enter OTP"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        />
                    </div>
                    <button className="signupSubmit" type="submit">Verify OTP</button>
                </form>
            )
        }
    }


    


    return(
        <section className="mainSignup">
                <div className="signupLogo">
                    <LogoSVG/>
                </div>
                <div className="signupForm">
                        {formCondition()}
                </div>
        </section>
    ) 
}