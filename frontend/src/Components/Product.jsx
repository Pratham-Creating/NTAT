import {useParams,Link} from "react-router-dom";
import { useEffect, useState } from "react";
import "./Styles/Product.css"
import bannerBG from "../assets/BannerBG.png"
import gsap from "gsap"
import { useGSAP } from "@gsap/react";

export default function Product(){
    const {categoryId, subcategoryId} = useParams();
    const [productData,setProductData] = useState([]);
    const [sortValue, setSortValue] = useState([]);

    const handleSort = (e) => {
    const options = [...e.target.selectedOptions];
    const values = options.map(option => option.value);
    setSortValue(values);
    };



    useEffect(()=>{
        if(!categoryId) return
        
        if(subcategoryId == null){
            fetch(`${import.meta.env.VITE_API_URL}/api/product/category/${categoryId}`)
                .then(r => r.json())
                .then(data => setProductData(data))
        }else{
            fetch(`${import.meta.env.VITE_API_URL}/api/product/subcategory/${subcategoryId}`)
            .then(r => r.json())
            .then(data => setProductData(data))
        }
            
    },[])



    useGSAP(() =>{
        gsap.to('.productCondition',{
            scale: 1.1,
            duration: 2,
            ease: 'power1.out',
            yoyo: true,
            repeat: -1,
        })
    },[productData])

        
    return(
        <section className="productPage">

            {/* Banner Image */}
            <div className="banner">
                <img src= {bannerBG} alt="banner" />
                <div className="bannerImage"><img src = {productData.length> 0 ? productData[0].ScBanner : ""} alt = "" /></div>
                <div className="bannerText">{productData.length > 0 ? productData[0].ScName: ""}</div>
            </div>


            {/* Filter Options */}
            <div className="filters">
                <label htmlFor="">Search: <input id="search" name="search" type="text" /></label>

                <label htmlFor=""> Sort By:
                    <select multiple={false} value={sortValue} onChange={handleSort}>
                        <option value="Relevance">Relevance</option>
                        <option value="LtoH">Low to High</option>
                        <option value="HtoL">High to Low</option>
                        <option value="Newest">Newest</option>

                    </select>
                </label>
            </div>



            {/* Products */}
            <div className="products">
                {productData.map(item =>(
                    <Link key={item.PID} to={`/product/id/${item.PID}`}>
                        <section >
                            <div className="productCard">
                                <div className="cardImageHolder">
                                    <img src={item.PImg} alt={item.PName} />
                                </div>

                                <div className="cardTextHolder">
                                    <span className="productName">{item.PName}</span>
                                    <span className="productType">Category: {item.ScName}</span>
                                    <span className="productMaterial">Material: {item.PDescription}</span>
                                    <span className="condition" >Condition: <span className="productCondition">{item.PCondition.String}</span></span>

                                    <button className="addToBox">+ Add To Box 
                                        <svg width="40" height="35" viewBox="0 0 40 35" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M18.4727 13.0747V33.0747M18.4727 13.0747L34.9727 7.07471M18.4727 13.0747L21.9727 19.0747L34.9727 14.0747M18.4727 13.0747L4.47266 7.07471M18.4727 13.0747L15.4727 18.5747L4.10902 13.0747M18.4727 33.0747L34.9727 26.5747V14.0747M18.4727 33.0747L4.10902 27.5747V13.0747M34.9727 14.0747L38.4727 12.5747L34.9727 7.07471M34.9727 7.07471L19.9727 1.07471L4.47266 7.07471M4.47266 7.07471L1.47266 12.0747L4.10902 13.0747" stroke="#513B3C" stroke-width="2"/>
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </section>
                    </Link>
                ))}
            </div>
        </section>
    )
} 