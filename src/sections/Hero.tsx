import Kron from '../components/design/Kron'
import { site } from '../content/site'

/** The first screen: Construct Design's Kron hero on the site's orange. The chrome form flies
 *  over the name and the letters lean out of its way. The site header stands in for Kron's own
 *  nav, which stays in the layout (Kron measures it) but is hidden in index.css. */
export function Hero() {
  return (
    <section className="home-hero" aria-label="Intro">
      <Kron
        name={site.name}
        rows={['Alex Zurich', 'Frontend', '& Full-stack', 'Developer']}
        links={[]}
        label={`${site.name}, frontend and full-stack developer in Zurich`}
        note="Apprentice at UBS by day. Building Sponsuno, Tabbit, iPhone apps and hackathon prototypes the rest of the time."
        ground="#ff4a17"
        ink="#0b0b0b"
      />
    </section>
  )
}
