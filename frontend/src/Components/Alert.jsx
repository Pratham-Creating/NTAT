import "./Styles/Alert.css"


export default function Alert(props){
    return(
        <section className="alert-container">
            <div className="alert-heading">New Notification:-</div>
            <div className="alert-message">{props.message}</div>
        </section>
    )
}