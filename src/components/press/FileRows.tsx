import { fileFacts, type PressFile } from '../../content/press'
import { asset } from '../../lib/paths'
import { Arrow } from '../Arrow'

/** Files to download, one per line: what it is, then what kind of file and how large. */
export function FileRows({ files, label }: { files: PressFile[]; label: string }) {
  return (
    <ul aria-label={label} className="press-files">
      {files.map((file) => (
        <li key={file.file}>
          <a href={asset(file.file)} download={file.name} data-cursor="hover" className="press-file">
            <span className="press-file__name">
              <span className="sr-only">Download: </span>
              {file.label}
            </span>
            <span className="press-file__facts">{fileFacts(file)}</span>
            <Arrow to="down" className="h-4 w-4" />
          </a>
          {file.note && <p className="press-file__note">{file.note}</p>}
        </li>
      ))}
    </ul>
  )
}
