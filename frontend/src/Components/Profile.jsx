const handleLogout = async () => {
    await fetch(`${import.meta.env.VITE_API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include"
    });

    window.location.href = "/login";
};


export default function Profile(){
    return(
        <button onClick={handleLogout}>LOGOUT</button>
    )
}