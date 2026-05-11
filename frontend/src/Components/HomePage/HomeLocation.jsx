
import { useGSAP } from "@gsap/react";
import "../Styles/Home.css";
import gsap from "gsap";

import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger,useGSAP);

import mapImage from "../../assets/mapImage.png"


export default function HomeLocation(){

    useGSAP(() =>{
        gsap.set('.home-location-wrapper', {opacity: 0 , marginTop: '-150vh'})

        gsap.to('.map-pin',{
            y: -40,
            ease: 'power1.out',
            yoyo: true,
            repeat: -1,
            duration: 2,
            delay: 0.5,
        });

        const tl = gsap.timeline({
            scrollTrigger : {
                trigger: '.home-location-wrapper',
                start: 'top top',
                end: '+=200% top',
                scrub: true,
                pin: true,
            }
        })


        tl.to('.mainHome', {opacity: 0, duration: 1, ease: 'power1.inOut'})
        tl.to('.home-location-wrapper', {opacity: 1, duration: 1, ease: 'power1.inOut'},'<')
        tl.to('.home-location-area',{opacity: 1, duration: 2,})

        
    })


    return(

        <section className="home-location-wrapper">
            <div  className="home-location-text">
                Our <span style={{color: "#4b88ce"}}>Shop</span>
            </div>
            <div className="home-location-area">
                <a href="https://maps.app.goo.gl/9KcsjAuj9j68KRt19">
                    <div className="home-location-area-img">
                        <img src={mapImage} alt="" />
                        <span className="map-pin"><i className="fa-solid fa-location-dot"></i></span>
                        
                    </div>  
                </a>
                <div className="home-location-are-text">
                    <div className="map-address">
                        <span style={{marginBottom: '2rem'}}>Neena Tools & Traders</span>
                        <span>1B/218 NIT</span>
                        <span>Faridabad, Haryana</span>
                        <span>121001</span>
                    </div>
                    <div className="map-timming">
                        <span>OPEN</span> 
                        <span>Mon - Sat . 9:00 AM - 7:00 PM</span>
                    </div>

                </div>
            </div>
        </section>
    )
    
    
}