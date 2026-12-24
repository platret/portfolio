import { m } from 'framer-motion'
import { SignName } from '../components/Bubble'
import Juno from '../components/design/Juno'
import RoleCards from '../components/design/RoleCards'
import { Sheet } from '../components/PageHead'
import { RichText } from '../components/RichText'
import { apps } from '../content/apps'
import { roles, site } from '../content/site'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { DUR, EASE_OUT } from '../lib/motion'
import { asset } from '../lib/paths'
import { navigate } from '../router/router'
import { NowList } from '../sections/Now'
import { Travel } from '../sections/Travel'

const H2 = 'font-display text-[clamp(2.8rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]'

/** The about text in two voices: the first sentence in full, the rest quieter. */
const [LEAD, ...REST] = site.about.text.split(/(?<=\.)\s+/)

/** The jobs, with the logos of what they name. */
const jobs = roles.map((job) => ({
  ...job,
  where: <RichText text={job.where.replace(' · ', ', ')} links={false} />,
  tags: job.tags.map((tag) => <SignName key={tag} name={tag} />),
}))

export default function About() {
  const row = useMediaQuery('(min-width: 768px)')

  return (
    <>
      {/* Construct Design's Juno: the page as a sheet of my notebook. Everything on it can be picked up. */}
      <section className="about-juno" aria-label={`About ${site.name}`}>
        <Juno
          name="ALEX"
          line={['I care how an interface feels,', 'down to the easing curve.']}
          cta="See the apps"
          onCta={() => navigate('/apps')}
          frame="#ff4a17"
          paper="lined"
          portrait={asset(site.portrait.src)}
          street={asset('images/apps/sponsuno/01-home.jpg')}
          desk={asset('images/rochade/mein-umzug.jpg')}
          captions={["that's me", 'Sponsuno, 2026', 'ROCHADE, in 24h']}
          tags={[
            { text: 'Frontend, mostly', tone: '#a9e5c5', hand: false },
            { text: 'Full-stack too', tone: '#f6d667', hand: false },
            { text: 'UBS apprentice', tone: '#f6d667', hand: true },
            { text: 'Zurich, CH', tone: '#a9e5c5', hand: true },
          ]}
          notes={[
            { big: '1st', small: 'ICT Skills Battle', by: '2026', tone: '#ffc2ad' },
            { big: '24h', small: 'idea to working MVP', by: 'ZentralHack', tone: '#f6e3a1' },
            { big: String(apps.length), small: 'apps on this site', by: 'and counting', tone: '#b5e6c9' },
          ]}
          status="Building Sponsuno at Youngpreneurs"
          nav={false}
          sound={false}
        />
      </section>

      <Sheet ground="ink" over="paper" aria-labelledby="story-title" className="px-5 py-16 md:px-12 md:py-[14vh]">
        <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="label text-paper/60">The story</p>
            <h2 id="story-title" className={`mt-5 ${H2}`}>
              Frontend,
              <br />
              <span className="text-paper/45">mostly.</span>
            </h2>
          </div>
          <m.div
            className="md:col-span-6 md:col-start-7 md:self-end"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '0px 0px -10% 0px' }}
            transition={{ duration: DUR.slow, ease: EASE_OUT }}
          >
            <p className="text-pretty font-sans text-[clamp(1.3rem,1.9vw,1.9rem)] font-medium leading-[1.2] tracking-[-0.02em]">
              {LEAD}{' '}
              <span className="text-paper/55">
                <RichText text={REST.join(' ')} />
              </span>
            </p>
            <dl className="mt-12 grid grid-cols-1 gap-6 border-t border-paper/15 pt-6 sm:grid-cols-2">
              {site.facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="label text-paper/60">{fact.label}</dt>
                  <dd className="mt-3 flex flex-wrap gap-2">
                    {fact.list.map((item) => (
                      <span key={item} className="flex min-h-9 items-center rounded-full border border-paper/20 px-3.5 py-1 text-[0.8rem] text-paper/85">
                        <SignName name={item} />
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </m.div>
        </div>
      </Sheet>

      <Sheet ground="paper" over="ink" id="now" aria-labelledby="week-title" className="px-5 py-16 md:px-12 md:py-[14vh]">
        <div>
          <div>
            <p className="label text-ink/60">Where the week goes</p>
            <h2 id="week-title" className={`mt-5 ${H2}`}>
              Three jobs,
              <br />
              <span className="text-ink/45">one person.</span>
            </h2>
          </div>
          {/* Construct Design's Role cards: one open at a time, they take turns while nobody points. */}
          <div className="mt-10 font-sans md:mt-16">
            <RoleCards roles={jobs} accent="#ff4a17" direction={row ? 'row' : 'column'} interval={3.2} sound={false} />
          </div>
        </div>

        <div className="mt-20 md:mt-[14vh]">
          <p className="label text-ink/60">Right now</p>
          <h2 id="now-title" className={`mt-5 ${H2}`}>
            In Zurich,
            <br />
            <span className="text-ink/45">this month.</span>
          </h2>
          <div className="mt-10 md:mt-16">
            <NowList />
          </div>
        </div>

        <Travel />
      </Sheet>
    </>
  )
}
