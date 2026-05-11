import "./Styles/Shop.css"
import SemiSVG from "../SVGComp/SemiSVG"
import Semi2SVG from "../SVGComp/Semi2SVG"
import RackSVG from "../SVGComp/RackSVG"
import BoxSVG1 from "../SVGComp/BoxSVG1"
import BoxSVG2 from "../SVGComp/BoxSVG2"
import BoxSVG3 from "../SVGComp/BoxSVG3"
import BoxSVG4 from "../SVGComp/BoxSVG4"

import {Link} from "react-router-dom";
import gsap from "gsap"
import { useEffect, useState } from "react"

export default function Shop(){


    //Storing Category ID
    const [categoryID,setCategoryID] = useState("ef6da590-13a4-49db-a7bd-dc554e823f2e");

    //Storing Subcategory Data
    const [subcategory, setSubcategory]  = useState([]);

    useEffect(() =>{
        if (!categoryID) return

        fetch(`${import.meta.env.VITE_API_URL}/api/subcategory?category_id=${categoryID}`)
            .then(r => r.json())
            .then(data => setSubcategory(data))
    },[categoryID])



    return(
        <section className="mainShopSection">
            <div className="shopCategoriesLeft">
                <SemiSVG className="shopCategoriesLeftSemi" />
                
                {subcategory.length > 0 && (<div className="shopCategoriesLeftText">
                    <span className=""><img src={subcategory[0].CImg.String} alt="img"/></span>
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
                        <div onClick={() => setCategoryID("ef6da590-13a4-49db-a7bd-dc554e823f2e")}>
                            <BoxSVG1/>
                            <span>TAPS</span>
                        </div>
                        <div onClick={() => setCategoryID("7bf3ced0-73f8-4ca3-9a74-60215c77a948")}>
                            <BoxSVG2/>
                            <span>DRILLS</span>
                        </div>
                        <div onClick={() => setCategoryID("3ae1b991-f69d-4057-84c6-b7eacfad945f")}>
                            <BoxSVG3/>
                            <span>ENDMILLS</span>
                        </div>
                        <div onClick={() => setCategoryID("6bff7e81-6bf9-4469-88a1-6968144efc46")}>
                            <BoxSVG4/>
                            <span>INSERTS</span>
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