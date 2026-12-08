// Ownership: Member 1 (project owner) — UI/UX.
//
// The footer sits beneath the page and is uncovered as the last section scrolls
// away (CSS sticky, no JS). Holds the visit details and the photo credit line.
import { Link } from "react-router-dom";

import { BRAND } from "../../config/brand";
import { NAV_LINKS } from "../../config/navigation";
import { SERVICES } from "../../data/home";
import { PHOTO_CREDITS } from "../../data/photos";
import "./Footer.css";

const YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="site-footer" data-surface="dark">
      <div className="site-footer__inner container">
        <p className="site-footer__brand" aria-hidden="true">
          {BRAND.short}
          <span className="site-footer__brand-kind">Restaurant · Colombo</span>
        </p>

        <div className="site-footer__cols">
          <section aria-labelledby="footer-hours">
            <h2 id="footer-hours" className="site-footer__heading label">
              Hours
            </h2>
            <dl className="site-footer__hours">
              {SERVICES.map((service) => (
                <div key={service.id}>
                  <dt>{service.name}</dt>
                  <dd className="numerals">{service.hours}</dd>
                </div>
              ))}
            </dl>
          </section>

          <nav aria-labelledby="footer-nav">
            <h2 id="footer-nav" className="site-footer__heading label">
              Visit
            </h2>
            <ul className="site-footer__links">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="link-draw">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <section aria-labelledby="footer-find">
            <h2 id="footer-find" className="site-footer__heading label">
              Find us
            </h2>
            {/* TODO(Member 1): the real address and phone once confirmed. */}
            <p className="site-footer__address">Colombo, Sri Lanka</p>
          </section>
        </div>

        <div className="site-footer__base">
          <p>
            © {YEAR} {BRAND.name}
          </p>
          <p className="site-footer__credits">
            Placeholder photographs on Unsplash by {PHOTO_CREDITS.join(", ")}.
          </p>
        </div>
      </div>
    </footer>
  );
}
