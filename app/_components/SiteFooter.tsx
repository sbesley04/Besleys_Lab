import FooterNavs from "./FooterNavs";
import GridText from "./eggs/GridText";
import ThemeAtmosphere from "./ThemeAtmosphere";

// Site-wide footer (Server Component). Styling lives in globals.css under
// "Site footer" so it re-skins with the nine themes and the Grid for free.
export default function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="site-footer-signoff">
        <span>
          <GridText
            paper={<>Besley&rsquo;s Lab — built by hand, one commit at a time.</>}
            grid="BESLEY'S LAB // COMPILED BY HAND — END OF LINE"
          />
        </span>
        <span className="margin-note">
          <ThemeAtmosphere />
          <GridText paper="thanks for stopping by ✌︎" grid="end of line ▮" />
        </span>
        <span className="site-footer-copyright">© {year} Samuel Besley</span>
      </div>
      <FooterNavs />
    </footer>
  );
}
