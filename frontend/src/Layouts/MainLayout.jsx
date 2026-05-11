
import {Outlet} from "react-router-dom"
import Header from "../Components/Header"
import Footer from "../Components/Footer"
import { useState } from "react"

export default function MainLayout(props){
    const [headerBg, setHeaderBg] = useState({
        bg : "rgba(249, 254, 255, 1)",
        tx : "rgba(81, 59, 60, 1)"
    });

    return(
        <div className="mainLayout">
            <div className="headerWrapper">
                <Header bg = {headerBg} user = {props.user}/>
            </div>
            <main>
                <Outlet context={{setHeaderBg}}/>
            </main>
            <Footer/>
        </div>
    )
    
}