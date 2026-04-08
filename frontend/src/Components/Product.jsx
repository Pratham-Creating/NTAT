import {useParams} from "react-router-dom";




export default function Product(){
    const {categoryName, subcategoryName} = useParams();
    console.log(categoryName);
    console.log(subcategoryName);
    return(
        <div>
        </div>
    )
} 