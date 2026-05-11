import BoxButtonSVG from "../SVGComp/BoxButtonSVG";
import UserButtonSVG from "../SVGComp/UserButtonSVG";
import { Link } from "react-router-dom";
import LogoSVG from "../SVGComp/LogoSVG";
import "./Styles/Header.css";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

//Animation







export default function Header(props){
    const linkRef = useRef([]);
    const menuRef = useRef(null);
    const indicatorRef = useRef(null);
    const [activeIndex,setActiveIndex] = useState(0);

    useEffect(() => {
        const menuRect = menuRef.current.getBoundingClientRect();

        const activeLink = linkRef.current[activeIndex];

        if (!activeLink) return;

        const rect = activeLink.getBoundingClientRect();

        const width = rect.width;
        const offset = rect.left - menuRect.left;
        const height = rect.height;

        gsap.to(indicatorRef.current, {
            x: offset,
            duration: 0.4,
            width: width,

            ease: "back.out(1.7)",
        });

    }, [activeIndex]);


    return(
        <section style={{backgroundColor: props.bg.bg, color: props.bg.tx}} className="header">
            

            <div id="headerContainer">
                <div id="headerLogo"><LogoSVG logobg = {props.bg.tx}/></div>
                <div id="headerMenu">
                    <div id="headerMenuLinks" ref={menuRef}>
                        <Link ref={(el) => (linkRef.current[0] = el)} onClick={() =>setActiveIndex(0)} to="/home">Home</Link>
                        <Link ref={(el) => (linkRef.current[1] = el)} onClick={() =>setActiveIndex(1)} to="/shop">Shop</Link>
                        <Link ref={(el) => (linkRef.current[2] = el)} onClick={() =>setActiveIndex(2)} to="/contactus">Contact Us</Link>
                    </div>
                    <div ref={indicatorRef} id="headerMenuIndicator">
                        <svg width="103" height="4" viewBox="0 0 103 4" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <line y1="2" x2="103" y2="2" stroke="#00B6DF" stroke-width="4" vectorEffect="non-scaling-stroke"/>
                        </svg>

                    </div>
                </div>
                <div id="headerButton">
                    {props.user?.role == "admin" ?(
                        <button id="adminButton" ><Link to= "/edit">ADMIN PAGE</Link></button>
                    ):
                        <></>
                    }
                    <button className="utilButton"><BoxButtonSVG/></button>
                    <button className="utilButton">
                        {props.user ? 
                            <Link to = "/profile"><UserButtonSVG/></Link>
                            :   
                        <Link to = "/signup"><UserButtonSVG/></Link>} 
                    </button>
                </div>
            </div>
        </section>
    )
}