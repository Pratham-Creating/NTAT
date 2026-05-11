import { useEffect, useState, useRef } from "react"
import { jsx } from "react/jsx-runtime";
import "./Styles/Admin.css";


export default function Admin(){

    const [view,setView] = useState("");
    const [subList,setSubList] =useState([]);
    const [catList,setCatList] = useState([]);

    const [catValue,setCatValue] = useState("");
    const [subValue,setSubValue] = useState("");


    const [image, setImage] = useState(null);
    const [preview, setPreview] = useState("");


    const [productList,setProductList]  = useState([]);
    const [productData,setProductData] = useState({
        p_name: "",
        p_stock: "",
        p_price: "",
        p_description: ""
    })
    const fileRef = useRef(null);


    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setProductData(prev => ({ ...prev, [name]: value }));
    };

    useEffect(() =>{
        fetch(`${import.meta.env.VITE_API_URL}/api/category`)
        .then(r => r.json())
        .then(data => setCatList(data));
    },[])

    useEffect(() => {
        if (!catValue) return;

        fetch(`${import.meta.env.VITE_API_URL}/api/subcategory?category_id=${catValue}`)
            .then(r => r.json())
            .then(data => setSubList(data));
    }, [catValue]);



    useEffect(() =>{
        fetch(`${import.meta.env.VITE_API_URL}/api/product`)
        .then(r => r.json())
        .then(data => setProductList(data));
    },[productData])



    const handleSubmit = async (e) =>{
        e.preventDefault();

        if(!image) {
            alert("Select Image");
            return;
        }

        const formData = new FormData();
        formData.append("image",image);

        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/product/image`,{
            method: "POST",
            body: formData,
        });
        
        if (!res.ok) {
            const text = await res.text();
            console.error(text);
            alert("Upload failed");
            return;
        }

        const data = await res.json();

        const productRes = await fetch(`${import.meta.env.VITE_API_URL}/admin/product`,{
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                sc_id : subValue,
                p_name : productData.p_name,
                p_stock : Number(productData.p_stock),
                p_price : Number(productData.p_price),
                p_img : data.image_url,
                p_description: productData.p_description,
            })
        })

        if(!productRes.ok){
            alert("Product Not Added");
            return;
        }

        //Reseting the Form...
        setProductData({
            p_name: "",
            p_stock: "",
            p_price: "",
            p_description: ""
        });

        setCatValue("");
        setSubValue("");
        setSubList([]);

        setImage(null);
        setPreview("");
        if (fileRef.current) {
            fileRef.current.value = "";
        }

    }



    


    return(
        <section id="adminPage">
            <button id="productButton" onClick={() => setView("products")}>Add New Product</button>


            {view === "products" && 
                <section >
                    <form id="adminProductForm" onSubmit={handleSubmit}>

                        <div>
                            <label htmlFor="">Select Category</label>
                            <select 
                                value= {catValue} 
                                onChange={(e) => setCatValue(e.target.value) } 
                            >   
                                <option value="" disabled>Select Category:-</option>
                                {catList.map(item =>(
                                    <option value={item.CID} key={item.CID}>{item.CName}</option>
                                ))}

                            </select>
                        </div>

                        
                        <div>
                            <label htmlFor="sc_id">Select SubCategory</label>
                            <select 
                                name="sc_id"
                                id="sc_id"
                                value= {subValue} 
                                onChange={(e) => setSubValue(e.target.value) }
                            >
                                <option value="" disabled>Select SubCategory:-</option>
                                {subList.map(item =>(
                                    <option key={item.ScID} value={item.ScID}>{item.ScName}</option>
                                ))}

                            </select>
                        </div>

                        <div>
                            <label htmlFor="p_name">Product Name:</label>
                            <input value={productData.p_name} id="p_name" name="p_name" type="text" onChange={handleInputChange} />
                        </div>


                        <div>
                            <label htmlFor="p_stock">Total Stock:</label>
                            <input value={productData.p_stock} id="p_stock" name="p_stock" type="number" onChange={handleInputChange} />
                        </div>


                        <div>
                            <label htmlFor="p_price">Price: </label>
                            <input value={productData.p_price} id="p_price" name="p_price" type="number" onChange={handleInputChange} />
                        </div>
                        
                        
                        <div>
                            <label htmlFor="p_description">Material</label>
                            <input value={productData.p_description} id="p_description" name="p_description" type="text" onChange={handleInputChange}/>
                        </div>


                        <div>
                            <label htmlFor="p_img">Upload Image</label>

                            <input
                                ref={fileRef}
                                type="file"
                                accept="image/png, image/jpeg, image/jpg"
                                name="p_img"
                                onChange={(e) => {
                                    const file = e.target.files[0];
                                    if (!file) return;

                                    setImage(file);
                                    setPreview(URL.createObjectURL(file));
                                }}
                            />
                        </div>


                            {preview && (
                                <div style={{ position: "relative", width: "120px" }}>
                                    <img
                                        src={preview}
                                        alt="preview"
                                        style={{
                                            width: "120px",
                                            height: "120px",
                                            border: "0.1rem black solid",
                                            margin: "0.2rem",
                                            objectFit: "cover"
                                        }}
                                    />

                                    <button
                                        id="crossButton"
                                        type="button"
                                        onClick={() => {
                                            setImage(null);
                                            setPreview(null);

                                            if (fileRef.current) {
                                                fileRef.current.value = "";
                                            }
                                        }}
                                    >
                                        ✕
                                    </button>
                                </div>
                            )}

                        <button id="addButton" type="submit">Add</button>

                    </form>
                </section>
            }


            <section id="adminProductList">
                <table>
                    <thead>
                    <tr>
                        <th>Product Name</th>
                        <th>Category</th>
                        <th>SubCategory</th>
                        <th>Stock</th>
                        <th>Price</th>
                        <th>Material</th>
                        <th>Image</th>
                        <th>Actions</th>
                    </tr>
                    </thead>

                    {productList.map(item =>(
                        <tbody id="productTableBody" key={item.PID}>
                            <tr>
                                <td>{item.PName}</td>
                                <td>{item.CName}</td>
                                <td>{item.ScName}</td>
                                <td>{item.PStock}</td>
                                <td>{item.PPrice}</td>
                                <td>{item.PDescription}</td>
                                <td><img src={item.PImg} style={{width: "15rem"}}/></td>
                                <td>
                                    <button>Edit</button>
                                    <button>Delete</button>
                                </td>
                            </tr>

                            
                            
                        </tbody>
                    ))}
                </table>
            </section>
        </section>
    )
}