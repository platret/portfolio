import { RichText } from '../components/RichText'
import { roles, site } from '../content/site'
import { Link } from '../router/router'
import { Clock } from '../sections/Now'
import { StackList } from './AppBody'
import { Portrait } from './Portrait'
import { Travel } from './Travel'
import { HEADING, NAME, PhoneHead, QUIET } from './ui'
import { PAPER, usePageGround } from './usePageGround'

const tools = [...new Set(site.facts.flatMap((fact) => fact.list))]

export default function About() {
  usePageGround(PAPER)

  return (
    <div className="phone ground-paper pb-14">
      {/* The home page says "I'm Alex" beside a small picture that leads here: the page answers with the same words and the big picture. */}
      <PhoneHead title={`Hi, I’m ${site.name}.`} />

      <div className="px-5">
        <Portrait />
        {/* What used to be the page name now heads the text it is about, on one line. */}
        <h2 className={`mt-8 ${HEADING}`}>
          {site.about.heading[0]} <span className="text-ink/45">{site.about.heading[1]}</span>
        </h2>
        <p className="mt-5 text-pretty text-[1.375rem] font-semibold leading-[1.32] tracking-[-0.03em]">
          <RichText text={site.about.text} />
        </p>
        <h2 className="sr-only">What I use</h2>
        <StackList items={tools} />

        <section aria-labelledby="week-title" className="mt-20">
          <h2 id="week-title" className={HEADING}>
            Three jobs,
            <span className="block text-ink/45">one person.</span>
          </h2>
          <ul className="mt-7 border-b border-ink/15">
            {roles.map((job) => (
              <li key={job.role} className="border-t border-ink/15 py-5">
                <div className="flex items-baseline justify-between gap-x-4 max-[16rem]:flex-wrap">
                  <h3 className={NAME}>{job.role}</h3>
                  <p className={`flex-none text-[0.9375rem] ${QUIET}`}>{job.years}</p>
                </div>
                <p className="mt-1.5 text-[1.0625rem] leading-[1.45]">
                  <RichText text={job.where.replace(' · ', ', ')} />
                </p>
                <StackList items={job.tags} />
              </li>
            ))}
          </ul>
        </section>

        <section id="now" aria-labelledby="now-title" className="mt-20">
          <h2 id="now-title" className={HEADING}>
            Right now.
          </h2>
          <dl className="mt-7 border-b border-ink/15">
            {site.now.map((item) => (
              <div key={item.label} className="border-t border-ink/15 py-4">
                <dt className={`text-[0.9375rem] ${QUIET}`}>{item.label}</dt>
                <dd className="mt-1 text-pretty text-[1.1875rem] font-semibold leading-[1.3] tracking-[-0.03em]">
                  {item.to ? (
                    <Link to={item.to} className="hit phone-link">
                      {item.value}
                    </Link>
                  ) : (
                    <RichText text={item.value} />
                  )}
                  {item.clock && (
                    <>
                      {' '}
                      <Clock zone={item.clock} className={QUIET} />
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <Travel />
      </div>
    </div>
  )
}
