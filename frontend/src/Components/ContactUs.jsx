export default function ContactUs(){

    return(
        <section>
            <section>
                <div>Ask Us Anything!</div>
                <div>Location</div>
                <span>218/B NIT 1 <br />Faridabad, Haryana</span>
            </section>
            <section>
                <div>Contact Us Here</div>
                <form action="">
                    <label>
                        Name:-
                        <input type="text" />
                    </label>

                    <label>
                        Mobile Number:- 
                        <input type="tel" />
                    </label>

                    <label >
                        Email:- 
                        <input type="email" />
                    </label>

                    <label>
                        Your Question/Doubt
                        <input type="textBox" />
                    </label>

                    <button type="Submit">SUBMIT</button>
                </form>
            </section>
        </section>
    )

}