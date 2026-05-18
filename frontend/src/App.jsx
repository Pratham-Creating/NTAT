import {BrowserRouter, Routes, Route, Link} from "react-router-dom"
import MainLayout from "./Layouts/MainLayout"
import Shop from "./Components/Shop"
import Product from "./Components/Product";
import Signup from "./Components/Signup";
import Login from "./Components/Login";
import LoginLayout from "./Layouts/LoginLayout"
import "./Components/Styles/index.css";
import {useState, useEffect} from "react";
import PDetail from "./Components/PDetail";
import Profile from "./Components/Profile";
import Admin from "./Components/Admin";
import Home from "./Components/HomePage/Home";
import ContactUs from "./Components/ContactUs";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";
import {Toaster} from "react-hot-toast";


gsap.registerPlugin(ScrollTrigger);



export default function App(){



  const [user, setUser] = useState(null);

  useEffect(() => {
      fetch(`${import.meta.env.VITE_API_URL}/auth/me`, {
          credentials: "include"
      })
      .then(res => {
          if (!res.ok) throw new Error();
          return res.json();
      })
      .then(data => {
          setUser(data);
      })
      .catch(() => {
          setUser(null);
      });

  }, []);





  return(
    <BrowserRouter>
      <Toaster position="top-right" />
      <Routes>

        <Route path="/" element={<MainLayout user = {user} />}>
          <Route index element={<Home />}/>
          <Route path = "home" element={<Home/>}/>
          <Route path = "shop" element={<Shop/>}/>
          <Route path = "product" element = {<Product/>}/>
          <Route path = "product/:categoryId" element={<Product/>}/>
          <Route path = "product/:categoryId/:subcategoryId" element={<Product/>} />
          <Route path = "product/id/:productId" element={<PDetail user={user}/>} />
          <Route path = "profile" element={<Profile/>} />
          <Route path = "edit" element={<Admin/>} />
          <Route path = "contactus" element = {<ContactUs/>} />

        </Route>

        <Route path = "/" element={<LoginLayout/>}>
            <Route path = "signup" element={<Signup/>}/>
            <Route path = "login" element={<Login/>} />
        </Route>


      </Routes>
    </BrowserRouter>
  )
}