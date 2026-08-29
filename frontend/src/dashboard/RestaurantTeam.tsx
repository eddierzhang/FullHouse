import { useMemo } from 'react'
import type { Shift, Staff } from '../api/client'

type Props = {
  staff: Staff[]
  shifts: Shift[]
  onAskAgent: () => void
}

const roleTone = (role: string) => {
  const normalized = role.toLowerCase()
  if (normalized.includes('cook') || normalized.includes('chef')) return 'coral'
  if (normalized.includes('server')) return 'green'
  if (normalized.includes('host')) return 'purple'
  return 'blue'
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

const formatDay = (value: string) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${value}T12:00:00Z`),
  )

const formatTime = (value: string) => {
  const [hours, minutes] = value.split(':').map(Number)
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2000, 0, 1, hours, minutes),
  )
}

export function RestaurantTeam({ staff, shifts, onAskAgent }: Props) {
  const staffById = useMemo(() => new Map(staff.map((member) => [member.id, member])), [staff])
  const upcoming = useMemo(
    () => [...shifts].sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`)),
    [shifts],
  )
  const scheduledIds = new Set(shifts.map((shift) => shift.staff_id))

  return (
    <section id="team" className="team-section">
      <div className="section-heading">
        <div>
          <p className="kicker">RESTAURANT TEAM</p>
          <h2>Your people</h2>
          <p>{staff.length} team members · {shifts.length} shifts</p>
        </div>
        <button className="secondary-button" type="button" onClick={onAskAgent}>
          Ask scheduling agent
        </button>
      </div>

      <div className="team-layout">
        <div className="team-roster panel">
          {staff.length === 0 ? (
            <div className="empty-state">No staff members have been added yet.</div>
          ) : (
            staff.map((member) => (
              <article className="team-member" key={member.id}>
                <div className={`team-avatar ${roleTone(member.role)}`}>{initials(member.name)}</div>
                <div className="team-member-copy">
                  <strong>{member.name}</strong>
                  <span>{member.role}</span>
                  <small>{member.email ?? 'No email on file'}</small>
                </div>
                <span className={`coverage-pill${scheduledIds.has(member.id) ? '' : ' unscheduled'}`}>
                  {scheduledIds.has(member.id) ? 'Scheduled' : 'No shift'}
                </span>
              </article>
            ))
          )}
        </div>

        <div className="shift-board panel">
          <div className="shift-board-heading">
            <div>
              <strong>Upcoming shifts</strong>
              <small>Next on the schedule</small>
            </div>
            <span>{upcoming.length}</span>
          </div>
          {upcoming.length === 0 ? (
            <div className="empty-state">No upcoming shifts scheduled.</div>
          ) : (
            upcoming.map((shift) => {
              const member = staffById.get(shift.staff_id)
              return (
                <div className="shift-row" key={shift.id}>
                  <div className="shift-date">
                    <strong>{formatDay(shift.date)}</strong>
                    <small>{formatTime(shift.start_time)}–{formatTime(shift.end_time)}</small>
                  </div>
                  <div className="shift-person">
                    <strong>{member?.name ?? 'Unassigned'}</strong>
                    <small>{shift.role}</small>
                  </div>
                  <span className={`shift-dot ${roleTone(shift.role)}`} aria-hidden="true" />
                </div>
              )
            })
          )}
        </div>
      </div>
    </section>
  )
}
