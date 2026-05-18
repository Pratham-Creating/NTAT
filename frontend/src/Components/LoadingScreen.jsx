import LogoSVG from "../SVGComp/LogoSVG.jsx";
import "./Styles/LoadingScreen.css";
import Loading from "../assets/Loading.png";
import LoadingBorder from "../assets/LoadingBorder.svg";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";

export default function LoadingScreen() {

  useGSAP(() => {
    const rect = document.querySelector("#drawRect");

    const length = rect.getTotalLength();

    gsap.set(rect, {
      strokeDasharray: length,
      strokeDashoffset: length,
    });

    gsap.to(rect, {
      strokeDashoffset: 0,
      duration: 2,
      repeat: -1,
      yoyo: true,
      ease: "power2.out",
    });

    gsap.to(".loading-image",{
      rotate: 360,
      duration: 2,
      repeat : -1,
      yoyo: true,
    })
  });

  return (
    <section className="loading-screen">
      <div className="loading-text">
        <span className="loading-border">
          <svg width="1800" height="90" viewBox="0 0 285 52" fill="none">
            <rect
              id="drawRect"
              x="1.5"
              y="1.5"
              width="280"
              height="49"
              rx="7"
              stroke="#EE862B"
              strokeWidth="3"
            />
          </svg>
        </span>

        <span className="loading-image">
          <img src={Loading} alt="" />
        </span>

        <span>L ADING</span>
      </div>
    </section>
  );
}