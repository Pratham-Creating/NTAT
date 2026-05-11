import "../Styles/Home.css";
import { useEffect, useRef, useState } from "react";
import { useOutletContext,Link } from "react-router-dom";
import gsap from "gsap";
import {useGSAP} from "@gsap/react"
import MaskSVG from "../../SVGComp/MaskSVG"
import { ScrollTrigger } from "gsap/ScrollTrigger";
import HomeLocation from "./HomeLocation";

gsap.registerPlugin(ScrollTrigger);


export default function Home() {

  const [location, setLocation]  = useState(false);


  //Animation Basic
  useGSAP(() =>{
    gsap.set('.textRef',{
        opacity: 0,
        y: 25,
      })

    gsap.to('.textRef',{
        opacity : 1,
        y: 0,
        duration: 1,
        ease: "sine.in",
      })
    
    gsap.set('.bgRef',{
      opacity: 0,
      y: -25,
    })

    gsap.to('.bgRef',{
      opacity : 1,
      y: 0,
      duration: 1,
      ease: "sine.in",
      onComplete: () =>{
        gsap.to('.bgRef',{
          rotate: 360,
          duration: 80,
          yoyo: true,
          repeat: -1,

        })

        gsap.to('.scrollPage',{
          y:10,
          duration: 0.4,
          yoyo: true,
          repeat: -1,
          ease: 'expo.out'
        })
      }

    })

  },[])



  useGSAP(() =>{
    gsap.set('.mask-wrapper', {
      maskPosition: "0vh -162vh",
      maskSize: "1450% 1450%",
    })

    gsap.set('.product-range-heading',{
      opacity: 0
    })

    gsap.set('.product-range-types',{
      opacity: 0
    })

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: '.mainHome',
        start: 'top top',
        scrub: 2.5,
        end: '+=200%',
        pin: true,
        onLeave: () =>{
          setLocation(true);
        },

        onEnterBack: () =>{
          setLocation(false);
        },
      },

      


    })

    tl
      .to('.mask-wrapper', {maskSize: "20% 20%", maskPosition: "10vh 10vh"})
      .to('.mask-wrapper', {opacity: 0, ease: 'power1.in'})
      .to('.product-range-heading',{opacity: 1, ease: 'power1.in'},'<')
      .to('.product-range-types',{opacity: 1, duration: 1, ease: 'power1.inOut', maskImage: 'radial-gradient(circle at 50% 20vh, black 80%, transparent 100%)' },'<')
  })

  const {setHeaderBg} = useOutletContext();











  //----------------------------

  useEffect(() =>{
    setHeaderBg({
      bg : "#151D2B",
      tx : "rgba(249, 254, 255, 1)"
    });

    return () => {
      setHeaderBg({
        bg : "rgba(249, 254, 255, 1)",
        tx : "rgba(81, 59, 60, 1)"
      });
    };
  },[]);


  return (
    <>
      <section className="mainHome">

        <div className="firstPage mask-wrapper">

          {/* Styling divs */}
          
          <div className="bgRef">
            <svg width="490" height="490" viewBox="0 0 490 490" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="245" cy="245" r="244" stroke="#332D11" stroke-width="2" strokeDasharray="22 22"/>
            <circle cx="245" cy="245" r="235" stroke="#332D11" stroke-width="2"/>
            </svg>
          </div>
          <div className="bgRef">
            <svg width="490" height="490" viewBox="0 0 490 490" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="245" cy="245" r="244" stroke="#332D11" strokeWidth="2" strokeDasharray="22 22"/>
              <circle cx="245" cy="245" r="235" stroke="#332D11" strokeWidth="2"/>
              </svg>
          </div>
          <div className="bgRef">
            <svg width="490" height="490" viewBox="0 0 490 490" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="245" cy="245" r="244" stroke="#332D11" strokeWidth="2" strokeDasharray="22 22"/>
            <circle cx="245" cy="245" r="235" stroke="#332D11" strokeWidth="2"/>
            </svg>
          </div>
          

          {/* ------------------------------------------------------- */}




          <span className="textRef">Kale Taps</span>

          <span className="textRef">
            <svg xmlns="http://www.w3.org/2000/svg" width="497" height="4" viewBox="0 0 497 4" fill="none">
            <path d="M0 2C8.28333 2.13333 16.5667 2.26 24.85 2.38C99.4 3.46 173.95 4 248.5 4C323.05 4 397.6 3.46 472.15 2.38C480.433 2.26 488.717 2.13333 497 2C488.717 1.86667 480.433 1.74 472.15 1.62C397.6 0.54 323.05 0 248.5 0C173.95 0 99.4 0.54 24.85 1.62C16.5667 1.74 8.28333 1.86667 0 2Z" fill="url(#paint0_radial_961_290)"/>
            <defs>
            <radialGradient id="paint0_radial_961_290" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(248.5 2.5) scale(248.5 0.5)">
            <stop stop-color="#D9B41E"/>
            <stop offset="1" stop-color="#86701A"/>
            </radialGradient>
            </defs>
            </svg>
          </span>

          <span className="textRef">ALSO KNOWN AS</span>

          <span className="textRef">Neena Tools & Traders</span>
          <Link className="textRef" to="/shop">
            <button >Explore Products</button>
          </Link>
          <div className="textRef scrollPage">
            <span><i className="fa-solid fa-angles-down"></i></span>

            <span >
              Scroll To View Page
            </span>
          </div>
        </div>




        <section className="product-range">
          <div className="product-range-heading">
            Product Range
          </div>

          <section className="product-range-types">

            <div className="product-range-div">
              <div>Taps</div>
              <div className="product-range-image-div"><img src="" alt="taps" /></div>
            </div>

            <div className="product-range-div">
              <div>Drills</div>
              <div className="product-range-image-div"><img src="" alt="drills" /></div>
            </div>

            <div className="product-range-div">
              <div>Endmills</div>
              <div className="product-range-image-div"><img src="" alt="endmills" /></div>
            </div>

            <div className="product-range-div">
              <div>Inserts</div>
              <div className="product-range-image-div"><img src="" alt="inserts" /></div>
            </div>
          </section>
          
        </section>
      </section>



    {location && <HomeLocation/>}
    </>
  )
}