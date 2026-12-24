import { formatKm, homeCity, type TravelRow } from '../../content/travel'

/** The kilometres at the end of a row or pill. The eye gets the number, a screen reader the sentence around it, so the
 *  button is named by what it shows: whoever steers by voice can say what they read. */
export function TravelKm({ row, home, className }: { row: TravelRow; home: string; className: string }) {
  if (row.place.status === 'home') return <span className={className}><span className="sr-only">, </span>{home}</span>
  return (
    <span className={className}>
      <span className="sr-only">, about </span>
      {formatKm(row.km)}
      <span className="sr-only"> km from {homeCity.name}</span>
    </span>
  )
}
