import FooterLogo from "../SVGComp/FooterLogoSVG";
import DividerLine from "../SVGComp/DividerLine";
import mail from "../assets/mailLogo.png";
import github from "../assets/githubLogo.png";
import linkedin from "../assets/linkedinLogo.png";
import "./Styles/Footer.css";

export default function Footer() {
  return (
    <footer id="footer">
      
      {/* Main Footer Content */}
      <div className="footer-data">

        {/* Logo + Location */}
        <div className="footer-section footer-logo">
          <FooterLogo />
          <span>Location: —</span>
        </div>

        {/* Categories */}
        <div className="footer-section footer-category">
          <span>Categories</span>
        </div>

        {/* Links */}
        <div className="footer-section footer-links">
          <span>Links</span>
        </div>

        {/* Divider */}
        <div className="footer-divider-line">
          <DividerLine />
        </div>

        {/* Other Links */}
        <div className="footer-section footer-other-links">
          <span>About Us</span>
          <span>Contact Us</span>
          <span>FAQ's</span>
        </div>

      </div>

      {/* Copyright */}
      <div className="footer-copyright">
        <span>© {new Date().getFullYear()} All rights reserved.</span>
      </div>

      {/* Creator Info */}
      <div className="footer-creator">
        
        <span>
          Created By <span className="underline">Pratham Chitkara</span>
        </span>

        <span className="footer-contact">
          Contact:

          <a
            href="https://github.com/Pratham-Creating"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              className="footer-creator-link-image"
              src={github}
              alt="GitHub"
            />
          </a>

          <a href="mailto:prathamlinux@gmail.com">
            <img
              className="footer-creator-link-image"
              src={mail}
              alt="Email"
            />
          </a>

          <a
            href="https://www.linkedin.com/in/pratham-chitkara-8782a1338/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              className="footer-creator-link-image"
              src={linkedin}
              alt="LinkedIn"
            />
          </a>

        </span>

      </div>

    </footer>
  );
}