
import {Outlet} from "react-router-dom"
import Header from "../Components/Header"

export default function MainLayout(){
    return(
        <div className="mainLayout">
            <Header/>
            <main>
                <Outlet/>
            </main>
        </div>
    )
    
}