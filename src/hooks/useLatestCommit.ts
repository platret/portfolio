import { useEffect, useState } from 'react'
import { apps } from '../content/apps'
import { GITHUB_URL } from '../content/site'

export type Commit = { title: string; project: string; url: string; date: string }

type GitHubCommit = { html_url: string; commit: { message: string; committer: { date: string } } }

const KEY = 'latest-commit'
const FRESH = 10 * 60 * 1000
const OWNER = GITHUB_URL.slice('https://github.com/'.length)

/** The projects on this site that have a public repository, and the site itself. */
const mine = apps.flatMap((app) => (app.repoUrl?.startsWith(`${GITHUB_URL}/`) ? [{ repo: app.repoUrl.slice(GITHUB_URL.length + 1), name: app.name, fork: Boolean(app.basedOn) }] : []))
const projects = [{ repo: 'portfolio', name: 'This site', fork: false }, ...mine]

async function get<T>(path: string): Promise<T> {
  const answer = await fetch(`https://api.github.com/${path}`, { headers: { Accept: 'application/vnd.github+json' } })
  if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`)
  return answer.json() as Promise<T>
}

/** One search covers every repository except forks, which GitHub leaves out of it. Those are asked one by one. */
async function ask(): Promise<Commit | null> {
  const query = [`author:${OWNER}`, 'merge:false', ...projects.filter((p) => !p.fork).map((p) => `repo:${OWNER}/${p.repo}`)].join(' ')
  const answers = await Promise.allSettled([
    get<{ items: GitHubCommit[] }>(`search/commits?${new URLSearchParams({ q: query, sort: 'committer-date', order: 'desc', per_page: '1' })}`).then((found) => found.items),
    ...projects.filter((p) => p.fork).map((p) => get<GitHubCommit[]>(`repos/${OWNER}/${p.repo}/commits?author=${OWNER}&per_page=1`)),
  ])
  const [latest] = answers
    .flatMap((answer) => (answer.status === 'fulfilled' ? answer.value : []))
    .sort((a, b) => Date.parse(b.commit.committer.date) - Date.parse(a.commit.committer.date))
  const project = latest && projects.find((p) => latest.html_url.startsWith(`${GITHUB_URL}/${p.repo}/`))
  if (!project) return null
  return { title: latest.commit.message.split('\n')[0], project: project.name, url: latest.html_url, date: latest.commit.committer.date }
}

let asked: Promise<Commit | null> | undefined

/** From this visit's storage when it is fresh, so moving through the site asks GitHub once. */
async function latestCommit(): Promise<Commit | null> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { at: number; commit: Commit } | null
    if (kept && Date.now() - kept.at < FRESH) return kept.commit
  } catch {
    // No storage, or a broken value: ask.
  }
  const commit = await ask()
  try {
    if (commit) sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), commit }))
  } catch {
    // Nothing to do: the next page asks again.
  }
  return commit
}

/** The newest public commit, once `wanted` is true. Null until then, and when GitHub does not answer. */
export function useLatestCommit(wanted: boolean): Commit | null {
  const [commit, setCommit] = useState<Commit | null>(null)

  useEffect(() => {
    if (!wanted) return
    let here = true
    asked ??= latestCommit().catch(() => null)
    void asked.then((found) => here && setCommit(found))
    return () => {
      here = false
    }
  }, [wanted])

  return commit
}
