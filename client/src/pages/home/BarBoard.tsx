// Ownership: Member 1 (project owner) — UI/UX.
//
// The cellar, shown like a lit display cabinet: a few of the bottles we are
// proud of, each with its age or vintage and where it comes from. No prices
// here; those live on the menu. The back bar sits behind it, darkened so the
// cabinet stays easy to read. "See the collection" opens the full cellar
// page, where a bottle can be reserved with a table. The pieces slide in
// from the right (useSlideIn).
import { Link } from "react-router-dom";

import { Photo } from "../../components/ui/Photo";
import { CELLAR } from "../../data/home";
import { PHOTOS } from "../../data/photos";
import "./BarBoard.css";

export function BarBoard() {
  return (
    <section className="bar" data-surface="dark" aria-labelledby="bar-title">
      <div className="bar__backdrop" aria-hidden="true">
        <Photo photo={PHOTOS.barShelf} sizes="100vw" decorative />
      </div>
      <div className="bar__inner container">
        <div className="bar__intro">
          <p className="bar__eyebrow label">From behind the bar</p>
          <h2 id="bar-title" className="bar__title">
            {CELLAR.title}
          </h2>
          <p className="bar__text">{CELLAR.text}</p>
          <Link className="button bar__more" to="/cellar">
            See the collection
          </Link>
        </div>

        <ul className="cabinet" role="list">
          {CELLAR.pieces.map((piece) => (
            <li key={piece.name} className="cabinet__piece" data-slide="right">
              <p className="cabinet__mark numerals">{piece.mark}</p>
              <h3 className="cabinet__name">{piece.name}</h3>
              <p className="cabinet__from label">{piece.from}</p>
              <p className="cabinet__note">{piece.note}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
