
import {Outlet, useLocation} from "react-router-dom"
import Header from "../Components/Header"
import { useLoader } from "../Layouts/LoaderProvider";
import LoadingScreen from "../Components/LoadingScreen";
import { useEffect } from "react";

export default function MainLayout(){
    const { loading, setLoading } = useLoader();
    const location = useLocation();

    useEffect(() => {
            setLoading(true);
    
            const timer = setTimeout(() => {
                setLoading(false);
            }, 500);
    
            return () => clearTimeout(timer);
    
        }, [location.pathname]);

    return(
        <>
            {loading && <LoadingScreen />}
            <div className="mainLayout">
                <main>
                    <Outlet/>
                </main>
            </div>
        </>
    )
    
}