import BoxButtonSVG from "../SVGComp/BoxButtonSVG";
import UserButtonSVG from "../SVGComp/UserButtonSVG";
import { Link } from "react-router-dom";
import LogoSVG from "../SVGComp/LogoSVG";
import "./Styles/Header.css";

export default function Header(){
    return(
        <section className="header">


            <div id="headerContainer">
                <div id="headerLogo"><LogoSVG/></div>
                <div id="headerMenu">
                    
                    <Link to="/home">Home</Link>
                    <Link to="/shop">Shop</Link>
                    <Link to="/contactus">ContactUs</Link>
                </div>
                <div id="headerButton">
                    <button><BoxButtonSVG/></button>
                    <button><Link to = "/signup"><UserButtonSVG/></Link></button>
                </div>
            </div>


            <div id="headerLine">
                <svg width="1926" height="5" viewBox="0 0 1920 5" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <line y1="3.5" x2="1920" y2="3.5" stroke="#F0F0F0" stroke-width="3"/>
                    <line y1="1" x2="1920" y2="1" stroke="#D9D9D9" stroke-width="2"/>
                </svg>
            </div>
        </section>
    )
}