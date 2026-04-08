import {BrowserRouter, Routes, Route, Link} from "react-router-dom"
import MainLayout from "./Layouts/MainLayout"
import Shop from "./Components/Shop"
import Product from "./Components/Product";
import Signup from "./Components/Signup";
import Login from "./Components/Login";
import LoginLayout from "./Layouts/LoginLayout"
import "./Components/Styles/index.css";


export default function App(){
  return(
    <BrowserRouter>
      <Routes>

        <Route path="/" element={<MainLayout />}>
          <Route index element={<Shop />}/>
          <Route path = "shop" element={<Shop/>}/>
          <Route path = "home"/>
          <Route path = "product" element = {<Product/>}/>
          <Route path = "product/:categoryName" element={<Product/>}/>
          <Route path = "product/:categoryName/:subcategoryName" element={<Product/>} />
        </Route>

        <Route path = "/" element={<LoginLayout/>}>
            <Route path = "signup" element={<Signup/>}/>
            <Route path = "login" element={<Login/>} />
        </Route>


      </Routes>
    </BrowserRouter>
  )
}