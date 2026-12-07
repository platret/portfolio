import { m } from 'framer-motion'
import { PageHead, Sheet } from '../components/PageHead'
import { site } from '../content/site'
import { DUR, EASE_OUT } from '../lib/motion'
import { Link } from '../router/router'
import { Clock, NowList, Portrait } from '../sections/Now'

const H2 = 'font-display text-[clamp(2.8rem,5.6vw,6.5rem)] leading-[0.86] tracking-[-0.05em]'

/** Where the week goes. Written as it is: no titles the work does not carry. */
const ROLES = [
  {
    years: '2024 – now',
    role: 'Apprentice, application development',
    place: 'UBS, Zurich',
    text: 'Frontend in React and TypeScript, backends in Java and Spring Boot. Real teams, real reviews.',
    tags: ['React', 'TypeScript', 'Java', 'Spring Boot'],
  },
  {
    years: '2026 – now',
    role: 'Looking after the technology',
    place: 'Sponsuno, at Youngpreneurs',
    text: 'A sponsoring startup with a team of four. I built sponsuno.ch, its design system and the pipeline that ships it.',
    tags: ['Design system', 'Workers', 'Product'],
    to: '/apps/sponsuno',
  },
  {
    years: '2022 – now',
    role: 'Building on the side',
    place: 'Evenings and weekends',
    text: 'iPhone apps, web apps, browser games and developer tools, plus a hackathon whenever there is one.',
    tags: ['SwiftUI', 'Vite', 'AI workflows'],
    to: '/apps',
  },
]

/** The about text in two voices: the first sentence in full ink, the rest quieter. */
const [LEAD, ...REST] = site.about.text.split(/(?<=\.)\s+/)

export default function About() {
  return (
    <>
      <PageHead
        left="About"
        right={
          <>
            Zurich <Clock zone="Europe/Zurich" />
          </>
        }
        title={['Hi, I’m', 'Alex.']}
        lead={<p className="max-w-[34ch] text-pretty text-[0.85rem] leading-[1.7] text-ink/80 md:text-sm">Frontend developer and UBS apprentice in Zurich. On the side: a startup, iPhone apps and hackathons.</p>}
      />

      <Sheet ground="paper" aria-labelledby="story-title" className="px-5 py-16 md:px-12 md:py-[12vh]">
        <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-12">
          <m.figure
            className="md:col-span-5"
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '0px 0px -10% 0px' }}
            transition={{ duration: DUR.slow, ease: EASE_OUT }}
          >
            <Portrait />
            <figcaption className="label mt-4 text-ink/60">Away from the screen: DJ sets, the gym, a good game</figcaption>
          </m.figure>

          <div className="md:col-span-6 md:col-start-7 md:self-center">
            <p className="label text-ink/60">The story</p>
            <h2 id="story-title" className={`mt-5 ${H2}`}>
              Frontend,
              <br />
              <span className="text-ink/45">mostly.</span>
            </h2>
            <p className="mt-10 text-pretty font-sans text-[clamp(1.3rem,1.9vw,1.9rem)] font-medium leading-[1.2] tracking-[-0.02em]">
              {LEAD}{' '}
              <span className="text-ink/55">{REST.join(' ')}</span>
            </p>

            <dl className="mt-12 grid grid-cols-1 gap-6 border-t border-ink/15 pt-6 sm:grid-cols-2">
              {site.facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="label text-ink/60">{fact.label}</dt>
                  <dd className="mt-3 flex flex-wrap gap-2">
                    {fact.list.map((item) => (
                      <span key={item} className="rounded-full bg-ink px-3.5 py-1.5 text-[0.8rem] text-[#f2f0eb]">
                        {item}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Sheet>

      <Sheet ground="ink" over="paper" aria-labelledby="week-title" className="px-5 py-16 md:px-12 md:py-[12vh]">
        <p className="label text-paper/60">Where the week goes</p>
        <h2 id="week-title" className={`mt-5 ${H2}`}>
          Three jobs,
          <br />
          <span className="text-paper/45">one person.</span>
        </h2>
        <ol className="mt-12 grid grid-cols-1 gap-4 md:mt-16 md:grid-cols-3">
          {ROLES.map((role, i) => {
            const body = (
              <>
                <div className="flex items-center justify-between">
                  <span className="label text-paper/60">{role.years}</span>
                  <span className="label text-accent">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="mt-16 font-display text-[clamp(1.7rem,2.3vw,2.4rem)] leading-[1] tracking-[-0.04em] md:mt-24">{role.role}</h3>
                <p className="label mt-3 text-paper/60">{role.place}</p>
                <p className="mt-6 text-[0.85rem] leading-[1.7] text-paper/70">{role.text}</p>
                <ul className="mt-6 flex flex-wrap gap-2" aria-label="Tags">
                  {role.tags.map((tag) => (
                    <li key={tag} className="rounded-full border border-paper/15 px-3 py-1 text-[0.75rem] text-paper/70">
                      {tag}
                    </li>
                  ))}
                </ul>
                {role.to && (
                  <span className="label mt-auto inline-flex items-center gap-2 pt-8 text-paper">
                    Open <span aria-hidden="true" className="transition-transform duration-500 ease-out-expo group-hover:translate-x-1.5">→</span>
                  </span>
                )}
              </>
            )
            const card = 'group flex h-full flex-col rounded-[1.5rem] bg-white/[0.04] p-6 ring-1 ring-inset ring-paper/10 transition-[background-color,transform] duration-500 ease-out-expo md:p-8'
            return (
              <m.li
                key={role.role}
                initial={{ opacity: 0, y: 32 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px -10% 0px' }}
                transition={{ duration: DUR.base, ease: EASE_OUT, delay: i * 0.08 }}
              >
                {role.to ? (
                  <Link to={role.to} data-cursor="hover" className={`${card} hover:-translate-y-1 hover:bg-white/[0.07]`}>
                    {body}
                  </Link>
                ) : (
                  <div className={card}>{body}</div>
                )}
              </m.li>
            )
          })}
        </ol>
      </Sheet>

      <Sheet ground="paper" over="ink" id="now" aria-labelledby="now-title" className="px-5 py-16 md:px-12 md:py-[12vh]">
        <p className="label text-ink/60">Now</p>
        <h2 id="now-title" className={`mt-5 ${H2}`}>
          Right now,
          <br />
          <span className="text-ink/45">in Zurich.</span>
        </h2>
        <div className="mt-10 md:mt-16">
          <NowList />
        </div>
      </Sheet>
    </>
  )
}
