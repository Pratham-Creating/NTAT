import { useEffect, useState } from "react";
import { useParams } from "react-router-dom"
import "./Styles/PDetail.css"
import toast from "react-hot-toast";



export default function PDetail(props){

    const {productId} = useParams();
    const [productDetail, setProductDetail] = useState(null);

    const[quantity, setQuantity] = useState(1);
    const [enqData, setEnqData] = useState([]);





    useEffect(() =>{
        if (!productId) return
        
        fetch(`${import.meta.env.VITE_API_URL}/api/product/id/${productId}`)
            .then(r => r.json())
            .then(data => setProductDetail(data))
    },[productId])


    const handleEnquiry = async () =>{
        
        if(!props.user?.user_id){
            alert("Sign In First");
            window.location.href = "/signup";
            return;
        }

        const res = await fetch(`${import.meta.env.VITE_API_URL}/api/enquiry`,{
            method : "POST",
            headers : {
                "Content-Type" : "application/json"
            },
            credentials: "include",
            body : JSON.stringify({
                id: props.user.user_id,
                p_id: productId,
                quant: quantity
            })
        });
        
        if (res.ok){
            const msgRes = await fetch(`${import.meta.env.VITE_API_URL}/api/sendmsg/${props.user.user_id}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                }
            })

            toast.success("Enquiry Received (Please Check your WhatsApp)",{
                style: {
                    width: '30rem',
                    height: '15rem',
                    fontSize: '1.8rem',
                }
            });
        }




    }

    



    return (
        <>
            {productDetail && (
                <section className="productDetail">
                    <div className="productImage">
                        <div className="PImage">
                            <img src={productDetail.PImg} alt={productDetail.PName} />
                        </div>
                    </div>
                    <div className="productText">

                        <span className="productTitle">{productDetail.PName}</span>


                        <span className="productDescription">
                            Category:    {productDetail.CName}<br></br>
                            SubCategory: {productDetail.ScName}<br></br>
                            Material:    {productDetail.PDescription}<br></br>
                            Condition:  <span>{productDetail.PCondition.String}</span>
                        </span>

                        <hr/>

                        <span className="productQuantity">
                            <span>Select Quantity: </span>
                            <select
                                value={quantity}
                                onChange={(e) => setQuantity(Number(e.target.value))}
                            >
                                {[...Array(productDetail.PStock)].map((_, i) => (
                                    <option key={i + 1} value={i + 1}>
                                        {i + 1}
                                    </option>
                                ))}
                            </select>
                        </span>


                        


                        <span className="productButton">
                            <div className="enquireButton">
                                <button onClick={handleEnquiry}>Enquire Now</button>
                                <span>Get Update Directly On Whatsapp<i id="whatsappLogo" className="fa-brands fa-whatsapp"></i></span>
                            </div>
                            
                            <div className="addButton">
                                <button>Add To Box</button>
                                <span>Add Now Enquire Later</span>
                            </div>
                        </span>

                    </div>

                </section>
            )}
        </>
    );
}
