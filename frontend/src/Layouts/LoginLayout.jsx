
import {Outlet} from "react-router-dom"
import Header from "../Components/Header"

export default function MainLayout(){
    return(
        <div className="mainLayout">
            <main>
                <Outlet/>
            </main>
        </div>
    )
    
}