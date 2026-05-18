import { Outlet, useLocation } from "react-router-dom";
import Header from "../Components/Header";
import Footer from "../Components/Footer";
import { useEffect, useState } from "react";
import { useLoader } from "../Layouts/LoaderProvider";
import LoadingScreen from "../Components/LoadingScreen";

export default function MainLayout(props) {
    const [headerBg, setHeaderBg] = useState({
        bg: "rgba(249, 254, 255, 1)",
        tx: "rgba(81, 59, 60, 1)"
    });

    const location = useLocation();

    const { loading, setLoading } = useLoader();

    useEffect(() => {
        setLoading(true);

        const timer = setTimeout(() => {
            setLoading(false);
        }, 500);

        return () => clearTimeout(timer);

    }, [location.pathname]);

    return (
        <>
            {loading && <LoadingScreen />}

            <div className="mainLayout">
                <div className="headerWrapper">
                    <Header bg={headerBg} user={props.user} />
                </div>

                <main>
                    <Outlet context={{ setHeaderBg }} />
                </main>

                <Footer />
            </div>
        </>
    );
}