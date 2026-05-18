import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import LoaderProvider from "./Layouts/LoaderProvider.jsx"

createRoot(document.getElementById('root')).render(
    <LoaderProvider>
        <App />
    </LoaderProvider>
)
