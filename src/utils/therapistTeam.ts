import type { CrmLead, GoogleCalendarStatus, TherapistTeam, TherapistTeamMember } from '../services/api';

export function isOwnerRole(role?: string) {
  return role === 'owner' || role === 'organization_owner' || role === 'org_owner';
}

export function isTeamOwner(team: TherapistTeam | null) {
  if (team?.current_role) return isOwnerRole(team.current_role);
  return Boolean(team?.members.find(member => member.is_current_user)?.is_owner);
}

export function getAssignee(lead: CrmLead, team: TherapistTeam | null) {
  return team?.members.find(member => member.user_id === String(lead.assigned_user_id));
}

export function assigneeLabel(lead: CrmLead, team: TherapistTeam | null) {
  return getAssignee(lead, team)?.full_name ?? (lead.assigned_user_id == null ? 'Unassigned' : 'Former or unavailable member');
}

export function getBookingMember(lead: CrmLead, team: TherapistTeam | null) {
  return lead.assigned_user_id == null
    ? team?.members.find(member => member.is_owner)
    : getAssignee(lead, team);
}

export function getMemberCalendar(member: TherapistTeamMember | undefined, ownCalendar: GoogleCalendarStatus | null) {
  if (member?.is_current_user && ownCalendar) return ownCalendar;
  return {
    connected: Boolean(member?.calendar_connected),
    availability_authorized: member?.availability_authorized ?? Boolean(member?.calendar_connected),
  };
}
