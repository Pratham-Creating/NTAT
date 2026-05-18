import "./Styles/Shop.css"
import "./Styles/shopMobile.css"
import SemiSVG from "../SVGComp/SemiSVG"
import Semi2SVG from "../SVGComp/Semi2SVG"
import RackSVG from "../SVGComp/RackSVG"
import BoxSVG1 from "../SVGComp/BoxSVG1"
import BoxSVG2 from "../SVGComp/BoxSVG2"
import BoxSVG3 from "../SVGComp/BoxSVG3"
import BoxSVG4 from "../SVGComp/BoxSVG4"

import {Link} from "react-router-dom";
import gsap from "gsap"
import { useEffect, useRef, useState } from "react"
import { useGSAP } from "@gsap/react"
import { useLoader } from "../Layouts/LoaderProvider"

export default function Shop(){
    //Loader
    const {setLoading} = useLoader();



    //Storing Category ID
    const [categoryID,setCategoryID] = useState("ef6da590-13a4-49db-a7bd-dc554e823f2e");

    //Storing Subcategory Data
    const [subcategory, setSubcategory]  = useState([]);
    const imageRef = useRef(null);

    useEffect(() =>{
        if (!categoryID) return

        setLoading(true);


        fetch(`${import.meta.env.VITE_API_URL}/api/subcategory?category_id=${categoryID}`)
            .then(r => r.json())
            .then(data => setSubcategory(data))
            .then(() => setLoading(false));

    },[categoryID])

    
    useGSAP(()=>{
        const boxes = gsap.utils.toArray(".box");
        const popText = gsap.utils.toArray(".popText");

        boxes.forEach((box,index) => {
            const text = box.querySelector(".popText");
            const textAnim = gsap.to(text,{
                color: "#fff",
                duration: 0.5,
                paused: true,
            });

            gsap.from(box,{
                y: -40,
                duration: 0.2,
                ease: 'back.in',
                delay: index*0.1,
            })


            const anim = gsap.to(box, {
                y: -15,
                duration: 0.4,
                paused: true,
                ease: 'power4.out',
            });

            box.addEventListener("mouseenter", () => {anim.play(); textAnim.play()});
            box.addEventListener("mouseleave", () => {anim.reverse(); textAnim.reverse()});
        });

        gsap.set('.cat-image-anim',{
            x: -600,
            y: 300,
            duration: 0.5,
        })

        
    },[]);

    useGSAP(() => {
        if (!imageRef.current) return;

        gsap.fromTo(
            imageRef.current,
            {
                x: -600,
                y: 300,
            },
            {
                x: 0,
                y: 0,
                duration: 0.4,
                ease: "sine.in",
            }
        );

        gsap.set(".shopCategoriesRightCard",{
            opacity: 0,
        })

        gsap.set(".shopCategoriesLeftText",{
            opacity: 0,
        })

        gsap.to(".shopCategoriesRightCard",{
            y: 15,
            opacity: 1,
            duration: 1,
            

        })

        gsap.to(".shopCategoriesLeftText",{
            opacity: 1,
            
            duration: 1.5,
            

        })
    }, [subcategory]);

    

    

    

    return(
        <section className="mainShopSection">
            <div className="shopCategoriesLeft">
                <SemiSVG className="shopCategoriesLeftSemi" />
                
                {subcategory.length > 0 && (<div className="shopCategoriesLeftText">
                    <span ref={imageRef} className="cat-image-anim"><img src={subcategory[0].CImg.String} alt="img"/></span>
                    <span>{subcategory[0].CName.toUpperCase()}</span>
                    <span>{subcategory[0].CDescription.String}</span>
                    <span><Link to = {`/product/${subcategory[0].CID}`}>View All {subcategory[0].CName} →</Link></span>
                </div>)}       
            </div>





            <div className="shopCategoriesRight">
                <span className="shopCategoriesRightHeading">Choose A Category</span>


                <div className="shopCategoriesRightRack">
                    <RackSVG />
                    <div className="shopCategoriesRightBox">
                        <div className="box"  onClick={() => setCategoryID("ef6da590-13a4-49db-a7bd-dc554e823f2e")}>
                            <BoxSVG1 pop = {"aColor"} />
                            <span className="popText">TAPS</span>
                            
                        </div>
                        <div className="box" onClick={() => setCategoryID("7bf3ced0-73f8-4ca3-9a74-60215c77a948")}>
                            <BoxSVG2 pop = {"aColor"} />
                            <span className="popText">DRILLS</span>
                        </div>
                        <div className="box" onClick={() => setCategoryID("3ae1b991-f69d-4057-84c6-b7eacfad945f")}>
                            <BoxSVG3 pop = {"aColor"} />
                            <span className="popText">ENDMILLS</span>
                        </div>
                        <div className="box" onClick={() => setCategoryID("6bff7e81-6bf9-4469-88a1-6968144efc46")}>
                            <BoxSVG4 pop = {"aColor"}  />
                            <span className="popText">INSERTS</span>
                        </div>
                    </div>
                </div>


                <div className="shopCategoriesRightText">Explore {subcategory.length > 0 ? subcategory[0].CName.slice(0,-1) : ""} Types</div>

                
                <div className="shopCategoriesRightCard">
                    {
                        subcategory.map(item =>(
                            <Link to={`/product/${item.CID}/${item.ScID}`}>
                                <div className="subcategoryCard" key = {item.ScID}>
                                    <div className="cardImage">
                                        <img src={item.ScImg.String} alt={item.ScName} />
                                    </div>
                                    <div className="cardText">
                                        {item.ScName}
                                    </div>
                                </div>
                            </Link>
                        ))
                    }
                </div>
            </div>

            
        </section>
    )
}