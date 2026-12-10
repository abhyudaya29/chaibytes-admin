const BASE_URL = import.meta.env.VITE_API_URL || import.meta.env.VITE_BASE_URL || "http://localhost:8000/api";
export const ARHASOFT_SITE_KEY = "arahasoft";
export const CHAIBYTES_SITE_KEY = "chaibytes";

export interface ApiBlog {
  id: string; // uuid
  site_key?: string;
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  content_html?: string;
  blocks?: any[];
  content_images?: any[];
  cover_image_url?: string;
  tags?: string[];
  seo_title?: string;
  seo_description?: string;
  author_name?: string;
  status: 'draft' | 'published';
  created_at: string;
  updated_at: string;
  published_at?: string;
}

interface ApiBlogListResponse {
  items: ApiBlog[];
  total: number;
}

export interface PublishedBlogList {
  items: ApiBlog[];
  total: number;
}

export function parseMarkdownToBlocksAndHtml(markdown: string) {
  const lines = markdown.split('\n');
  const blocks: any[] = [];
  const contentImages: any[] = [];
  let htmlResult = '';
  
  let currentBlockType: string | null = null;
  let currentBlockText: string[] = [];
  let blockCounter = 0;
  
  const finishBlock = () => {
    if (currentBlockText.length === 0) return;
    const text = currentBlockText.join('\n').trim();
    if (!text) return;
    
    blockCounter++;
    const id = `block-${Date.now()}-${blockCounter}`;
    
    if (currentBlockType === 'paragraph') {
      blocks.push({
        id,
        type: 'paragraph',
        data: { text }
      });
      htmlResult += `<p>${text}</p>`;
    } else if (currentBlockType === 'heading') {
      const match = text.match(/^(#{1,6})\s+(.*)$/);
      const level = match ? match[1].length : 1;
      const cleanText = match ? match[2] : text;
      blocks.push({
        id,
        type: 'header',
        data: { text: cleanText, level }
      });
      htmlResult += `<h${level}>${cleanText}</h${level}>`;
    } else if (currentBlockType === 'image') {
      const match = text.match(/^!\[(.*?)\]\((.*?)(?:\s+"(.*?)"|\s+'(.*?)')?\)$/);
      if (match) {
        const alt = match[1] || '';
        const url = match[2] || '';
        const caption = match[3] || match[4] || '';
        
        blocks.push({
          id,
          type: 'image',
          data: { url, alt, caption }
        });
        
        contentImages.push({
          url,
          alt,
          caption: caption || undefined
        });
        
        htmlResult += `<figure><img src="${url}" alt="${alt}">${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
      }
    } else if (currentBlockType === 'code') {
      blocks.push({
        id,
        type: 'code',
        data: { text }
      });
      htmlResult += `<pre><code>${text}</code></pre>`;
    } else if (currentBlockType === 'list') {
      blocks.push({
        id,
        type: 'list',
        data: { style: 'unordered', items: [text] }
      });
      htmlResult += `<ul><li>${text}</li></ul>`;
    } else if (currentBlockType === 'quote') {
      blocks.push({
        id,
        type: 'quote',
        data: { text }
      });
      htmlResult += `<blockquote>${text}</blockquote>`;
    }
    
    currentBlockText = [];
    currentBlockType = null;
  };
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    
    if (trimmed === '') {
      finishBlock();
      continue;
    }
    
    if (trimmed.startsWith('#')) {
      finishBlock();
      currentBlockType = 'heading';
      currentBlockText.push(line);
      finishBlock();
    } else if (trimmed.startsWith('![') && trimmed.endsWith(')')) {
      finishBlock();
      currentBlockType = 'image';
      currentBlockText.push(trimmed);
      finishBlock();
    } else if (trimmed.startsWith('>')) {
      if (currentBlockType !== 'quote') {
        finishBlock();
        currentBlockType = 'quote';
      }
      currentBlockText.push(trimmed.replace(/^>\s*/, ''));
    } else if (trimmed.startsWith('-') || trimmed.startsWith('*') || trimmed.startsWith('+')) {
      if (currentBlockType !== 'list') {
        finishBlock();
        currentBlockType = 'list';
      }
      currentBlockText.push(trimmed.replace(/^[-*+]\s*/, ''));
    } else if (trimmed.startsWith('```')) {
      if (currentBlockType === 'code') {
        finishBlock();
      } else {
        finishBlock();
        currentBlockType = 'code';
      }
    } else {
      if (currentBlockType !== 'paragraph' && currentBlockType !== 'code') {
        finishBlock();
        currentBlockType = 'paragraph';
      }
      currentBlockText.push(line);
    }
  }
  finishBlock();
  
  return {
    content_html: htmlResult,
    blocks,
    content_images: contentImages
  };
}

export function normalizeMarkdownForPublicSite(markdown: string): string {
  const lines = markdown.split('\n');
  const normalizedLines: string[] = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    
    if (trimmed === '') {
      normalizedLines.push('');
      continue;
    }
    
    if (trimmed.startsWith('#')) {
      if (normalizedLines.length > 0 && normalizedLines[normalizedLines.length - 1] !== '') {
        normalizedLines.push('');
      }
      normalizedLines.push(trimmed);
      normalizedLines.push('');
      continue;
    }
    
    if (trimmed.startsWith('-') || trimmed.startsWith('*') || trimmed.startsWith('+')) {
      normalizedLines.push(trimmed);
      continue;
    }
    
    normalizedLines.push(trimmed);
    if (i < lines.length - 1) {
      const nextLineTrimmed = lines[i + 1].trim();
      if (nextLineTrimmed !== '' && !nextLineTrimmed.startsWith('#') && !nextLineTrimmed.startsWith('-') && !nextLineTrimmed.startsWith('*') && !nextLineTrimmed.startsWith('+')) {
        normalizedLines.push('');
      }
    }
  }
  
  const result: string[] = [];
  for (let i = 0; i < normalizedLines.length; i++) {
    if (normalizedLines[i] === '' && result[result.length - 1] === '') {
      continue;
    }
    result.push(normalizedLines[i]);
  }
  
  return result.join('\n');
}

const getHeaders = () => {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
  };
  const token = localStorage.getItem("CHAIBYTES_INTERNAL_API_TOKEN");
  const configuredToken = token || import.meta.env.VITE_CHAIBYTES_INTERNAL_API_TOKEN;
  if (configuredToken) {
    headers["X-Internal-Api-Token"] = configuredToken;
  }
  return headers;
};

const getCrmHeaders = () => {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
  };
  const token =
    localStorage.getItem("CHAIBYTES_CRM_ACCESS_TOKEN") ||
    localStorage.getItem("access_token") ||
    import.meta.env.VITE_CHAIBYTES_CRM_ACCESS_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
};

const getCrmUrl = (path: string) => {
  const url = new URL(`${BASE_URL}${path}`);
  const orgToken = localStorage.getItem("CHAIBYTES_CRM_ORG_TOKEN");
  if (orgToken) url.searchParams.set("org_token", orgToken);
  return url.toString();
};

const getApiErrorMessage = async (res: Response, fallback: string) => {
  try {
    const payload = await res.json();
    const detail = payload?.detail ?? payload?.message ?? payload?.error;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return fallback;
  } catch {
    // Fall back to the response status below when the body is not JSON.
  }
  return `${fallback} (${res.status})`;
};

export class CrmRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function bookingRequest(path: string, fallback: string, options: RequestInit = {}) {
  const headers = getCrmHeaders();
  const orgToken = localStorage.getItem("CHAIBYTES_CRM_ORG_TOKEN");
  if (orgToken) headers["X-Org-Token"] = orgToken;
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (res.status === 401 && getCrmHeaders().Authorization === headers.Authorization) {
    window.dispatchEvent(new Event("crm-session-expired"));
  }
  if (!res.ok) throw new CrmRequestError(await getApiErrorMessage(res, fallback), res.status);
  return res;
}

async function superAdminRequest(path: string, fallback: string, options: RequestInit = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { ...getCrmHeaders(), ...options.headers },
  });
  if (res.status === 401) window.dispatchEvent(new Event("crm-session-expired"));
  if (!res.ok) throw new CrmRequestError(await getApiErrorMessage(res, fallback), res.status);
  return res;
}

async function superAdminListRequest<T>(path: string, fallback: string) {
  const res = await superAdminRequest(path, fallback);
  return normalizeCrmList<T>(await res.json() as T[] | CrmListResponse<T>);
}

export interface ApiEmailTemplate {
  id: string; // uuid
  name: string;
  description?: string;
  category: string;
  resend_template_id: string;
  thumbnail_url?: string;
  status?: string; // active/inactive
}

export interface ApiSubscriber {
  id: string; // uuid
  email: string;
  name?: string;
  status: string;
  source: string;
  tags?: string[];
  created_at: string;
}

export interface ApiCampaign {
  id: string; // uuid
  name: string;
  subject: string;
  template_id: string; // uuid template reference
  variables: Record<string, any>;
  status: string;
  created_at: string;
  scheduled_at?: string;
  sent_at?: string;
  sent_count: number;
  open_rate: number;
  click_rate: number;
}

export interface ApiEmailLog {
  id: string; // uuid
  campaign_id?: string;
  recipient: string;
  message_id?: string;
  status: string;
  reason?: string;
  created_at: string;
}

export type CrmLeadStatus = "new" | "contacted" | "booked" | "closed" | "lost";
export type CrmEmailStatus = "queued" | "sent" | "delivered" | "opened" | "clicked" | "bounced" | "complained" | "failed";

export interface CrmLead {
  id: string;
  name: string;
  email: string;
  phone?: string;
  source: string;
  status: CrmLeadStatus;
  notes?: string;
  requested_start_time?: string | null;
  requested_end_time?: string | null;
  requested_timezone?: string | null;
  booking_hold_until?: string | null;
  assigned_user_id?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface TherapistTeamMember {
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  is_owner: boolean;
  is_active: boolean;
  is_current_user: boolean;
  calendar_connected: boolean;
  availability_authorized?: boolean;
  google_email?: string;
}

export interface TherapistTeam {
  organization_name?: string;
  current_user_id?: string;
  current_role?: string;
  members: TherapistTeamMember[];
}

export interface TeamInvitation {
  id: string;
  email: string;
  expires_at: string;
}

export interface TeamInvitationVerification {
  organization_name: string;
  email: string;
}

export interface BookingHours {
  weekday: number;
  start: string;
  end: string;
}

export interface BookingSettings {
  timezone: string;
  slot_duration_minutes: number;
  gap_minutes: number;
  max_slots_per_day: number | null;
  hold_minutes: number;
  weekly_hours: BookingHours[];
}

export interface GoogleCalendarStatus {
  connected: boolean;
  availability_authorized?: boolean;
  google_email?: string;
  calendar_id?: string;
  connected_at?: string;
}

export interface GoogleCalendarBooking {
  id: string;
  organization_id: number;
  lead_id: string;
  assigned_user_id?: string | null;
  google_event_id: string;
  google_calendar_id: string;
  meet_url: string;
  calendar_html_link: string | null;
  start_time: string;
  end_time: string;
  timezone: string;
  created_at?: string;
  updated_at?: string;
}

export interface GoogleUpcomingMeeting {
  event_id: string;
  title: string;
  start: string | null;
  end: string | null;
  meet_url?: string | null;
  html_link?: string | null;
  attendees: unknown[];
}

export interface GoogleUpcomingMeetingsResponse {
  calendar_id: string;
  days: number;
  meetings: GoogleUpcomingMeeting[];
}

export interface BookingAvailabilityBusyItem {
  start_time: string;
  end_time: string;
  source: "booking" | "google_calendar" | string;
  lead_id: string | null;
  booking_id: string | null;
}

export interface BookingAvailabilityResponse {
  organization_id: number;
  calendar_connected: boolean;
  start_time: string;
  end_time: string;
  timezone: string;
  busy: BookingAvailabilityBusyItem[];
}

export interface CreateGoogleCalendarBookingPayload {
  start_time: string;
  end_time: string;
  timezone: string;
  title?: string;
  description?: string;
}

export interface CrmEmailConfig {
  id?: string;
  provider: "resend";
  api_key?: string;
  from_email: string;
  from_name: string;
  reply_to?: string;
  sending_domain?: string;
  status: "active" | "inactive";
  created_at?: string;
  updated_at?: string;
}

export interface CrmEmailTemplate {
  id: string;
  name: string;
  resend_template_id: string;
  template_type: string;
  variable_mappings?: Record<string, string>;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CrmEmailAutomation {
  id: string;
  name: string;
  trigger: "new_lead" | string;
  template_id: string;
  delay_minutes: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CrmEmailMessage {
  id: string;
  lead_id?: string;
  template_id?: string;
  automation_id?: string;
  provider_message_id?: string;
  to_email?: string;
  recipient_email?: string;
  recipient?: string;
  subject?: string;
  template_name?: string;
  template_type?: string;
  status: CrmEmailStatus;
  created_at: string;
  sent_at?: string;
  delivered_at?: string;
  opened_at?: string;
  clicked_at?: string;
  bounced_at?: string;
  complained_at?: string;
  error_message?: string;
  failed_reason?: string;
}

export interface ResendIntegration {
  configured: boolean;
  provider?: "resend";
  status?: "connected" | "not_connected" | "expired" | "error" | string;
  masked_key?: string;
  from_email?: string;
  from_name?: string;
  reply_to?: string;
  sending_domain?: string;
  last_verified_at?: string;
  updated_at?: string;
}

export interface ConnectResendPayload {
  api_key: string;
  from_email: string;
  from_name: string;
  reply_to?: string;
  sending_domain?: string;
}

export interface SyncedEmailTemplate {
  id: string;
  name: string;
  provider_template_id?: string;
  resend_template_id?: string;
  template_type?: string;
  status?: "published" | "draft" | "unavailable" | string;
  variables?: string[];
  required_variables?: string[];
  variable_mappings?: Record<string, string>;
  mappings?: TemplateVariableMapping[];
  mapping_complete?: boolean;
  last_synced_at?: string;
  updated_at?: string;
}

export interface TemplateVariableMapping {
  variable_name: string;
  source_type: "lead" | "organization" | "user" | "booking" | "static";
  source_field: string;
  static_value?: string;
}

export interface EmailActivityMessage extends CrmEmailMessage {
  recipient_email?: string;
  recipient?: string;
  template?: string;
  template_label?: string;
  related_lead_name?: string;
  lead_name?: string;
  last_event_at?: string;
  last_event?: string;
}

export interface CrmListResponse<T> {
  items: T[];
  total?: number;
}

export interface CrmSignupPayload {
  full_name: string;
  phone_number: string;
  email: string;
  password: string;
  domain: string;
  organization_type: string;
}

export interface CrmAuthResponse {
  access_token?: string;
  token?: string;
  org_token?: string;
  org_id?: string;
  org_identifier?: string;
  organization?: {
    id?: string;
    org_id?: string;
    org_token?: string;
    slug?: string;
    org_identifier?: string;
    [key: string]: any;
  };
  [key: string]: any;
}

export interface SuperAdminOrganization {
  id?: string | number;
  organization_id?: string | number;
  name?: string;
  domain?: string;
  slug?: string;
  type?: string;
  organization_type?: string;
  created_at?: string;
}

export interface SuperAdminUser {
  id?: string | number;
  user_id?: string | number;
  full_name?: string;
  name?: string;
  email?: string;
  phone_number?: string;
  organization_id?: string | number;
  is_superadmin?: boolean;
  is_super_admin?: boolean;
}

export interface SuperAdminAuditLog {
  id?: string | number;
  organization_id?: string | number;
  actor_user_id?: string | number;
  target_user_id?: string | number;
  action?: string;
  created_at?: string;
  details?: string;
  metadata?: Record<string, unknown>;
}

const normalizeList = <T,>(payload: T[] | CrmListResponse<T>): T[] => {
  return Array.isArray(payload) ? payload : payload.items;
};

const normalizeCrmList = <T,>(payload: T[] | CrmListResponse<T>): CrmListResponse<T> => {
  return Array.isArray(payload) ? { items: payload, total: payload.length } : payload;
};

type JsonRecord = Record<string, unknown>;

const asRecord = (value: unknown): JsonRecord =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};

const asString = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

const normalizeTherapistTeam = (payload: JsonRecord): TherapistTeam => {
  const teamData = asRecord(payload.team);
  const data = Object.keys(teamData).length ? teamData : payload;
  const organization = Object.keys(asRecord(payload.organization)).length
    ? asRecord(payload.organization)
    : asRecord(data.organization);
  const currentUser = Object.keys(asRecord(payload.current_user)).length
    ? asRecord(payload.current_user)
    : asRecord(data.current_user);
  const currentUserData = api.getCrmUserData();
  const currentUserId = asString(
    payload.current_user_id ?? payload.current_member_id ?? payload.user_id ??
    data.current_user_id ?? currentUser.user_id ?? currentUser.id ?? currentUserData.id,
  );
  const currentEmail = asString(currentUser.email ?? currentUserData.email).toLowerCase();
  const source = Array.isArray(data.members) ? data.members : Array.isArray(data.items) ? data.items : [];
  const rows = source.map(asRecord);
  const members: TherapistTeamMember[] = rows.map(row => {
    const user = asRecord(row.user);
    const userId = asString(row.user_id ?? user.user_id ?? user.id ?? row.id);
    const role = (asString(row.role ?? row.organization_role) || (row.is_owner ? "owner" : "therapist")).trim().toLowerCase();
    const email = asString(row.email ?? user.email);
    const calendar = asRecord(row.calendar ?? row.google_calendar);
    const authorized = row.availability_authorized ?? row.calendar_authorized ?? row.google_calendar_authorized ?? calendar.availability_authorized;
    const userIsSelf = row.is_current_user;
    return {
      user_id: userId,
      full_name: asString(row.full_name ?? row.display_name ?? row.name ?? user.full_name) || email,
      email,
      role,
      is_owner: Boolean(row.is_owner || ["owner", "organization_owner", "org_owner"].includes(role)),
      is_active: row.is_active !== false && row.active !== false && row.status !== "inactive",
      is_current_user: typeof userIsSelf === "boolean"
        ? userIsSelf
        : Boolean((currentUserId && userId === currentUserId) || (currentEmail && email.toLowerCase() === currentEmail)),
      calendar_connected: Boolean(row.calendar_connected ?? row.google_calendar_connected ?? row.connected ?? calendar.connected),
      availability_authorized: typeof authorized === "boolean" ? authorized : undefined,
      google_email: asString(row.google_email ?? row.calendar_email ?? row.google_calendar_email ?? calendar.google_email) || undefined,
    };
  });
  const currentMember = members.find(member => member.is_current_user);
  return {
    organization_name: asString(payload.organization_name ?? data.organization_name ?? organization.name) || undefined,
    current_user_id: currentUserId || currentMember?.user_id,
    current_role: asString(
      payload.current_role ?? payload.current_user_role ?? payload.user_role ?? payload.role ?? data.current_role ??
      currentUser.role ?? (currentMember?.is_owner ? "owner" : currentMember?.role) ?? currentUserData.role ??
      (currentUserData.is_owner ? "owner" : undefined),
    ).trim().toLowerCase() || undefined,
    members,
  };
};

const isSuperAdminResponse = (payload: CrmAuthResponse) => {
  const user = payload.user && typeof payload.user === "object"
    ? payload.user
    : payload.current_user && typeof payload.current_user === "object"
      ? payload.current_user
      : {};
  const flags = [payload.is_superadmin, payload.is_super_admin, user.is_superadmin, user.is_super_admin];
  const explicitFlag = flags.find(value => typeof value === "boolean");
  if (typeof explicitFlag === "boolean") return explicitFlag;
  if (typeof payload.role === "string") return payload.role === "superadmin";
  if (typeof user.role === "string") return user.role === "superadmin";
  return undefined;
};
export const api = {
  crmTokenStorageKey: "CHAIBYTES_CRM_ACCESS_TOKEN",
  crmOrgTokenStorageKey: "CHAIBYTES_CRM_ORG_TOKEN",
  crmOrgIdentifierStorageKey: "CHAIBYTES_CRM_ORG_IDENTIFIER",
  crmOrgDataStorageKey: "CHAIBYTES_CRM_ORG_DATA",
  crmUserDataStorageKey: "CHAIBYTES_CRM_USER_DATA",

  setCrmAccessToken(token: string) {
    localStorage.setItem("CHAIBYTES_CRM_ACCESS_TOKEN", token.trim());
  },

  getCrmAccessToken() {
    return localStorage.getItem("CHAIBYTES_CRM_ACCESS_TOKEN") || "";
  },

  setCrmOrgData(payload: CrmAuthResponse) {
    const orgToken = payload.org_token || payload.organization?.org_token;
    if (orgToken) {
      localStorage.setItem("CHAIBYTES_CRM_ORG_TOKEN", orgToken);
    } else {
      localStorage.removeItem("CHAIBYTES_CRM_ORG_TOKEN");
    }
    const orgIdentifier = payload.org_identifier || payload.org_id || payload.organization?.org_identifier || payload.organization?.org_id || payload.organization?.id || payload.organization?.slug;
    if (orgIdentifier) {
      localStorage.setItem("CHAIBYTES_CRM_ORG_IDENTIFIER", orgIdentifier);
    } else {
      localStorage.removeItem("CHAIBYTES_CRM_ORG_IDENTIFIER");
    }
    const user = asRecord(payload.user);
    const currentUser = asRecord(payload.current_user);
    const organizationData = asRecord(payload.organization);
    const userOrganization = asRecord(user.organization);
    const currentUserOrganization = asRecord(currentUser.organization);
    const rawOrganizationType = asString(
      organizationData.organization_type ?? organizationData.type ?? organizationData.org_type ??
      payload.organization_type ?? payload.org_type ??
      user.organization_type ?? user.org_type ?? userOrganization.organization_type ?? userOrganization.type ??
      currentUser.organization_type ?? currentUser.org_type ?? currentUserOrganization.organization_type ?? currentUserOrganization.type,
    ).trim();
    const organization = {
      ...payload.organization,
      organization_type: rawOrganizationType || organizationData.organization_type || organizationData.type,
    };
    localStorage.setItem("CHAIBYTES_CRM_ORG_DATA", JSON.stringify({
      ...organization,
      org_token: orgToken || "",
      org_identifier: orgIdentifier || "",
    }));
    const userData = {
      id: user.id || user.user_id || currentUser.id || currentUser.user_id || payload.user_id || payload.current_user_id,
      email: user.email || currentUser.email || payload.email,
      full_name: user.full_name || user.name || currentUser.full_name || payload.full_name,
      role: user.role || user.organization_role || currentUser.role || currentUser.organization_role || payload.role || payload.organization_role,
      is_owner: user.is_owner ?? currentUser.is_owner ?? payload.is_owner,
    };
    localStorage.setItem("CHAIBYTES_CRM_USER_DATA", JSON.stringify(userData));
  },

  getCrmOrgToken() {
    return localStorage.getItem("CHAIBYTES_CRM_ORG_TOKEN") || "";
  },

  getCrmOrgIdentifier() {
    return localStorage.getItem("CHAIBYTES_CRM_ORG_IDENTIFIER") || "";
  },

  getCrmOrgData() {
    try {
      return JSON.parse(localStorage.getItem("CHAIBYTES_CRM_ORG_DATA") || "{}") as Record<string, unknown>;
    } catch {
      return {};
    }
  },

  getCrmUserData() {
    try {
      return JSON.parse(localStorage.getItem("CHAIBYTES_CRM_USER_DATA") || "{}") as {
        id?: string | number;
        email?: string;
        full_name?: string;
        role?: string;
        is_owner?: boolean;
      };
    } catch {
      return {};
    }
  },

  isTherapistOrganization() {
    const organization = this.getCrmOrgData();
    const type = asString(organization.organization_type ?? organization.type)
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
    return type === "therapist" || type === "therapist_organization";
  },

  clearCrmAuth() {
    localStorage.removeItem("CHAIBYTES_CRM_ACCESS_TOKEN");
    localStorage.removeItem("CHAIBYTES_CRM_ORG_TOKEN");
    localStorage.removeItem("CHAIBYTES_CRM_ORG_IDENTIFIER");
    localStorage.removeItem("CHAIBYTES_CRM_ORG_DATA");
    localStorage.removeItem("CHAIBYTES_CRM_USER_DATA");
    localStorage.removeItem("CHAIBYTES_CRM_SUPERADMIN");
  },

  async registerCrm(payload: CrmSignupPayload): Promise<CrmAuthResponse> {
    const res = await fetch(`${BASE_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to create account"));
    const data: CrmAuthResponse = await res.json();
    const token = data.access_token || data.token;
    if (token) this.setCrmAccessToken(token);
    this.setCrmOrgData(data);
    const superAdminStatus = isSuperAdminResponse(data);
    if (superAdminStatus === undefined) localStorage.removeItem("CHAIBYTES_CRM_SUPERADMIN");
    else localStorage.setItem("CHAIBYTES_CRM_SUPERADMIN", String(superAdminStatus));
    return data;
  },

  async loginCrm(email: string, password: string): Promise<CrmAuthResponse> {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to login"));
    const payload: CrmAuthResponse = await res.json();
    const token = payload.access_token || payload.token;
    if (token) this.setCrmAccessToken(token);
    this.setCrmOrgData({ ...payload, email: payload.email || email });
    const superAdminStatus = isSuperAdminResponse(payload);
    if (superAdminStatus === undefined) localStorage.removeItem("CHAIBYTES_CRM_SUPERADMIN");
    else localStorage.setItem("CHAIBYTES_CRM_SUPERADMIN", String(superAdminStatus));
    return payload;
  },

  getSuperAdminStatus(): boolean | null {
    const status = localStorage.getItem("CHAIBYTES_CRM_SUPERADMIN");
    if (status === "true") return true;
    if (status === "false") return false;
    return null;
  },

  async getSuperAdminOrganizations(limit = 100, offset = 0) {
    const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    return superAdminListRequest<SuperAdminOrganization>(
      `/superadmin/organizations?${query.toString()}`,
      "Could not load organizations",
    );
  },

  async getSuperAdminUsers(organizationId: string | number, limit = 100, offset = 0) {
    const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    return superAdminListRequest<SuperAdminUser>(
      `/superadmin/organizations/${encodeURIComponent(organizationId)}/users?${query.toString()}`,
      "Could not load organization users",
    );
  },

  async requestSuperAdminPasswordReset(userId: string | number) {
    await superAdminRequest(
      `/superadmin/users/${encodeURIComponent(userId)}/password-reset`,
      "Could not send password reset email",
      { method: "POST" },
    );
  },

  async getSuperAdminAuditLogs(organizationId?: string | number, limit = 100, offset = 0) {
    const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (organizationId !== undefined) query.set("organization_id", String(organizationId));
    return superAdminListRequest<SuperAdminAuditLog>(
      `/superadmin/audit-logs?${query.toString()}`,
      "Could not load audit activity",
    );
  },

  async confirmPasswordReset(token: string, newPassword: string) {
    const res = await fetch(`${BASE_URL}/auth/password-reset/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, new_password: newPassword }),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Could not reset password"));
    return res;
  },

  async createCrmLead(lead: Omit<CrmLead, "id" | "created_at" | "updated_at">): Promise<CrmLead> {
    const res = await bookingRequest("/crm/leads", "Could not create lead", {
      method: "POST",
      body: JSON.stringify(lead),
    });
    return res.json();
  },

  async createPublicCrmLead(
    orgIdentifier: string,
    lead: Pick<CrmLead, "name" | "email"> & Partial<Pick<CrmLead, "phone" | "source" | "notes" | "assigned_user_id">>,
  ): Promise<CrmLead> {
    const res = await fetch(`${BASE_URL}/crm/public/${encodeURIComponent(orgIdentifier)}/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: "landing_website", ...lead }),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to submit public lead"));
    return res.json();
  },

  async getBookingAvailability(params: {
    orgIdentifier: string;
    start_time: string;
    end_time: string;
    timezone?: string;
    include_google_busy?: boolean;
  }): Promise<BookingAvailabilityResponse> {
    const query = new URLSearchParams({
      start_time: params.start_time,
      end_time: params.end_time,
      timezone: params.timezone ?? "Asia/Kolkata",
    });
    if (params.include_google_busy !== undefined) {
      query.set("include_google_busy", String(params.include_google_busy));
    }

    const res = await fetch(`${BASE_URL}/crm/public/${encodeURIComponent(params.orgIdentifier)}/availability?${query.toString()}`);
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch booking availability"));
    return res.json();
  },

  async getCrmLeads(filters: {
    search?: string;
    status?: string;
    source?: string;
    assigned_user_id?: string;
    unassigned?: boolean;
    limit?: number;
    offset?: number;
  } = {}): Promise<CrmLead[]> {
    return (await this.getCrmLeadPage(filters)).items;
  },

  async getCrmLeadPage(filters: {
    search?: string;
    status?: string;
    source?: string;
    assigned_user_id?: string;
    unassigned?: boolean;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ items: CrmLead[]; total: number }> {
    if (filters.assigned_user_id && filters.unassigned) {
      throw new Error("Choose either a therapist or unassigned leads, not both.");
    }
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.status) params.set("status", filters.status);
    if (filters.source) params.set("source", filters.source);
    if (filters.assigned_user_id) params.set("assigned_user_id", filters.assigned_user_id);
    if (filters.unassigned) params.set("unassigned", "true");
    if (filters.limit) params.set("limit", String(filters.limit));
    if (filters.offset !== undefined) params.set("offset", String(filters.offset));
    const res = await bookingRequest(`/crm/leads?${params}`, "Could not load leads");
    const payload = await res.json() as CrmLead[] | CrmListResponse<CrmLead>;
    const page = normalizeCrmList(payload);
    return { items: page.items, total: page.total ?? page.items.length };
  },

  async getPendingBookings(offset: number, limit = 50): Promise<{ items: CrmLead[]; total: number }> {
    const res = await bookingRequest(`/crm/leads?pending_booking=true&limit=${limit}&offset=${offset}`, "Could not load booking requests");
    return res.json();
  },

  async getTherapistTeam(): Promise<TherapistTeam> {
    const res = await bookingRequest("/team", "Could not load therapist team");
    const payload = await res.json() as JsonRecord | TherapistTeamMember[];
    const team = normalizeTherapistTeam(Array.isArray(payload) ? { members: payload } : payload);
    if (!this.isTherapistOrganization()) {
      localStorage.setItem(this.crmOrgDataStorageKey, JSON.stringify({
        ...this.getCrmOrgData(),
        organization_type: "therapist",
      }));
      window.dispatchEvent(new Event("crm-organization-updated"));
    }
    return team;
  },

  async getTeamInvitations(): Promise<TeamInvitation[]> {
    const res = await bookingRequest("/team/invitations", "Could not load invitations");
    const payload = await res.json() as TeamInvitation[] | CrmListResponse<TeamInvitation> | { invitations?: TeamInvitation[] };
    const wrapped = payload as { items?: TeamInvitation[]; invitations?: TeamInvitation[] };
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(wrapped.items)
        ? wrapped.items
        : wrapped.invitations ?? [];
    return rows.map(invitation => ({
      id: String(invitation.id ?? (invitation as TeamInvitation & { invitation_id?: string }).invitation_id ?? ""),
      email: invitation.email,
      expires_at: invitation.expires_at,
    })).filter(invitation => invitation.id && Date.parse(invitation.expires_at) > Date.now());
  },

  async inviteTherapist(email: string): Promise<{ email: string; expires_at: string; acceptance_url: string }> {
    const res = await bookingRequest("/team/invitations", "Could not send invitation", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    const invitation = await res.json() as { email?: string; expires_at?: string; acceptance_url?: string };
    if (!invitation.acceptance_url || !invitation.email || !invitation.expires_at) {
      throw new Error("The invitation response was incomplete. Refresh invitations before trying again.");
    }
    return {
      email: invitation.email,
      expires_at: invitation.expires_at,
      acceptance_url: invitation.acceptance_url,
    };
  },

  async revokeTeamInvitation(invitationId: string): Promise<void> {
    await bookingRequest(`/team/invitations/${encodeURIComponent(invitationId)}`, "Could not revoke invitation", {
      method: "DELETE",
    });
  },

  async deactivateTherapist(userId: string): Promise<void> {
    await bookingRequest(`/team/members/${encodeURIComponent(userId)}`, "Could not deactivate therapist", {
      method: "DELETE",
    });
  },

  async verifyTeamInvitation(token: string, signal?: AbortSignal): Promise<TeamInvitationVerification> {
    const query = new URLSearchParams({ token });
    const res = await fetch(`${BASE_URL}/team/invitations/verify?${query}`, {
      signal, cache: "no-store", referrerPolicy: "no-referrer",
    });
    if (!res.ok) throw new CrmRequestError("Could not verify the invitation.", res.status);
    const payload = await res.json() as TeamInvitationVerification & { organization?: { name?: string }; org_name?: string; invited_email?: string };
    const invitation = {
      organization_name: payload.organization_name || payload.organization?.name || payload.org_name || "",
      email: payload.email || payload.invited_email || "",
    };
    if (!invitation.organization_name || !invitation.email) {
      throw new Error("This invitation link is no longer valid.");
    }
    return invitation;
  },

  async acceptTeamInvitation(payload: {
    token: string;
    full_name: string;
    phone_number: string;
    password: string;
  }, invitation: TeamInvitationVerification): Promise<CrmAuthResponse> {
    const res = await fetch(`${BASE_URL}/team/invitations/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new CrmRequestError("Could not accept this invitation.", res.status);
    const response = await res.json() as CrmAuthResponse;
    const token = response.access_token || response.token;
    if (!token) throw new Error("The invitation was accepted, but no sign-in token was returned.");
    this.clearCrmAuth();
    this.setCrmAccessToken(token);
    this.setCrmOrgData({
      ...response,
      organization_type: "therapist",
      organization: { name: invitation.organization_name, ...response.organization, organization_type: "therapist" },
      user: {
        ...response.current_user,
        ...response.user,
        email: invitation.email,
        full_name: payload.full_name,
        role: "therapist",
        is_owner: false,
      },
    });
    const superAdminStatus = isSuperAdminResponse(response);
    if (superAdminStatus === undefined) localStorage.removeItem("CHAIBYTES_CRM_SUPERADMIN");
    else localStorage.setItem("CHAIBYTES_CRM_SUPERADMIN", String(superAdminStatus));
    return response;
  },

  async getBookingSettings(): Promise<BookingSettings | null> {
    const res = await bookingRequest("/crm/booking-settings", "Could not load weekly hours");
    return res.json();
  },

  async saveBookingSettings(settings: BookingSettings): Promise<BookingSettings> {
    const res = await bookingRequest("/crm/booking-settings", "Could not save weekly hours", {
      method: "PUT",
      body: JSON.stringify(settings),
    });
    return res.json();
  },

  async getCrmLead(id: string): Promise<CrmLead> {
    const res = await bookingRequest(`/crm/leads/${encodeURIComponent(id)}`, "Could not load lead");
    return res.json();
  },

  async updateCrmLead(id: string, updates: Partial<Pick<CrmLead, "status" | "notes" | "name" | "email" | "phone" | "source" | "assigned_user_id">>): Promise<CrmLead> {
    const res = await bookingRequest(`/crm/leads/${encodeURIComponent(id)}`, "Could not update lead", {
      method: "PUT",
      body: JSON.stringify(updates),
    });
    return res.json();
  },

  async getGoogleCalendarStatus(): Promise<GoogleCalendarStatus> {
    const res = await bookingRequest("/google/status", "Could not load Google Calendar status");
    return res.json();
  },

  async getGoogleCalendarAuthorizationUrl(): Promise<string> {
    const res = await bookingRequest("/google/connect", "Could not start Google connection");
    const payload: { authorization_url?: string } = await res.json();
    if (!payload.authorization_url) throw new Error("Google did not return an authorization URL.");
    return payload.authorization_url;
  },

  async disconnectGoogleCalendar(): Promise<void> {
    await bookingRequest("/google", "Could not disconnect Google Calendar", { method: "DELETE" });
  },

  async getGoogleUpcomingMeetings(filters: { days?: number; limit?: number } = {}): Promise<GoogleUpcomingMeetingsResponse> {
    const params = new URLSearchParams({
      days: String(filters.days ?? 7),
      limit: String(filters.limit ?? 50),
    });
    const res = await bookingRequest(`/google/upcoming?${params}`, "Could not load upcoming events");
    return res.json();
  },

  async getCrmLeadBooking(id: string): Promise<GoogleCalendarBooking | null> {
    try {
      const res = await bookingRequest(`/crm/leads/${encodeURIComponent(id)}/booking`, "Could not load booking");
      return await res.json();
    } catch (error) {
      if (error instanceof CrmRequestError && error.status === 404) return null;
      throw error;
    }
  },

  async bookCrmLead(id: string, payload?: CreateGoogleCalendarBookingPayload): Promise<GoogleCalendarBooking> {
    const res = await bookingRequest(`/crm/leads/${encodeURIComponent(id)}/book`, "Could not confirm booking", {
      method: "POST",
      body: payload ? JSON.stringify(payload) : undefined,
    });
    return res.json();
  },

  async rescheduleCrmLeadBooking(id: string, payload: CreateGoogleCalendarBookingPayload): Promise<GoogleCalendarBooking> {
    const res = await bookingRequest(`/crm/leads/${encodeURIComponent(id)}/booking`, "Could not reschedule booking", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async cancelCrmLeadBooking(id: string): Promise<void> {
    await bookingRequest(`/crm/leads/${encodeURIComponent(id)}/booking`, "Could not cancel booking", {
      method: "DELETE",
    });
  },

  async triggerCrmLeadAutomations(id: string, trigger = "new_lead"): Promise<{ message: string }> {
    const res = await bookingRequest(`/crm/leads/${encodeURIComponent(id)}/trigger-automations?trigger=${encodeURIComponent(trigger)}`, "Could not restart lead automations", {
      method: "POST",
    });
    return res.json();
  },

  async sendCrmLeadEmail(id: string, payload: { template_id: string; variables?: Record<string, any> }): Promise<CrmEmailMessage> {
    const res = await bookingRequest(`/crm/leads/${encodeURIComponent(id)}/send-email`, "Could not send lead email", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async getCrmEmailConfig(): Promise<CrmEmailConfig | null> {
    const res = await fetch(getCrmUrl("/crm/email-config"), { headers: getCrmHeaders() });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch email config"));
    return res.json();
  },

  async saveCrmEmailConfig(config: CrmEmailConfig): Promise<CrmEmailConfig> {
    const res = await fetch(getCrmUrl("/crm/email-config"), {
      method: "POST",
      headers: getCrmHeaders(),
      body: JSON.stringify(config),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to save email config"));
    return res.json();
  },

  async patchCrmEmailConfig(config: Partial<CrmEmailConfig>): Promise<CrmEmailConfig> {
    const res = await fetch(getCrmUrl("/crm/email-config"), {
      method: "PATCH",
      headers: getCrmHeaders(),
      body: JSON.stringify(config),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to update email config"));
    return res.json();
  },

  async getCrmTemplates(includeInactive = false): Promise<CrmEmailTemplate[]> {
    const query = includeInactive ? "?include_inactive=true" : "?include_inactive=false";
    const res = await fetch(getCrmUrl(`/crm/email-templates${query}`), { headers: getCrmHeaders() });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch CRM templates"));
    return normalizeList(await res.json());
  },

  async createCrmTemplate(template: Omit<CrmEmailTemplate, "id" | "created_at" | "updated_at">): Promise<CrmEmailTemplate> {
    const res = await fetch(getCrmUrl("/crm/email-templates"), {
      method: "POST",
      headers: getCrmHeaders(),
      body: JSON.stringify(template),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to create CRM template"));
    return res.json();
  },

  async updateCrmTemplate(id: string, template: Partial<Omit<CrmEmailTemplate, "id" | "created_at" | "updated_at">>): Promise<CrmEmailTemplate> {
    const res = await fetch(getCrmUrl(`/crm/email-templates/${encodeURIComponent(id)}`), {
      method: "PUT",
      headers: getCrmHeaders(),
      body: JSON.stringify(template),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to update CRM template"));
    return res.json();
  },

  async getCrmAutomations(): Promise<CrmEmailAutomation[]> {
    const res = await fetch(getCrmUrl("/crm/email-automations"), { headers: getCrmHeaders() });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch automations"));
    return normalizeList(await res.json());
  },

  async createCrmAutomation(automation: Omit<CrmEmailAutomation, "id" | "created_at" | "updated_at">): Promise<CrmEmailAutomation> {
    const res = await fetch(getCrmUrl("/crm/email-automations"), {
      method: "POST",
      headers: getCrmHeaders(),
      body: JSON.stringify(automation),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to create automation"));
    return res.json();
  },

  async updateCrmAutomation(id: string, automation: Partial<Omit<CrmEmailAutomation, "id" | "created_at" | "updated_at">>): Promise<CrmEmailAutomation> {
    const res = await fetch(getCrmUrl(`/crm/email-automations/${encodeURIComponent(id)}`), {
      method: "PUT",
      headers: getCrmHeaders(),
      body: JSON.stringify(automation),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to update automation"));
    return res.json();
  },

  async getCrmEmailMessages(filters: { lead_id?: string; status?: string; limit?: number; offset?: number } = {}): Promise<CrmEmailMessage[]> {
    const params = new URLSearchParams();
    if (filters.lead_id) params.set("lead_id", filters.lead_id);
    if (filters.status) params.set("status", filters.status);
    if (filters.limit) params.set("limit", String(filters.limit));
    if (filters.offset) params.set("offset", String(filters.offset));
    const query = params.toString() ? `?${params.toString()}` : "";
    const res = await bookingRequest(`/crm/email-messages${query}`, "Could not load email messages");
    return normalizeList(await res.json());
  },

  async getResendIntegration(): Promise<ResendIntegration> {
    const res = await fetch(getCrmUrl("/email/integrations/resend"), { headers: getCrmHeaders() });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch Resend integration"));
    return res.json();
  },

  async connectResend(payload: ConnectResendPayload): Promise<ResendIntegration> {
    const res = await fetch(getCrmUrl("/email/integrations/resend/connect"), {
      method: "POST",
      headers: getCrmHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to connect Resend"));
    return res.json();
  },

  async testResendConnection(): Promise<{ message?: string; status?: string }> {
    const res = await fetch(getCrmUrl("/email/integrations/resend/test"), {
      method: "POST",
      headers: getCrmHeaders(),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Test email failed"));
    return res.json();
  },

  async disconnectResend(): Promise<{ message?: string }> {
    const res = await fetch(getCrmUrl("/email/integrations/resend"), {
      method: "DELETE",
      headers: getCrmHeaders(),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to disconnect Resend"));
    return res.json();
  },

  async syncEmailTemplates(): Promise<{ synced?: number; count?: number; templates?: SyncedEmailTemplate[]; message?: string }> {
    const res = await fetch(getCrmUrl("/email/templates/sync"), {
      method: "POST",
      headers: getCrmHeaders(),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Unable to sync templates. Try again."));
    return res.json();
  },

  async getEmailTemplates(): Promise<SyncedEmailTemplate[]> {
    const res = await fetch(getCrmUrl("/email/templates"), { headers: getCrmHeaders() });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch email templates"));
    return normalizeList(await res.json());
  },

  async getEmailTemplate(id: string): Promise<SyncedEmailTemplate> {
    const res = await fetch(getCrmUrl(`/email/templates/${encodeURIComponent(id)}`), { headers: getCrmHeaders() });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Template no longer exists in Resend."));
    return res.json();
  },

  async updateEmailTemplatePurpose(id: string, templateType: string): Promise<SyncedEmailTemplate> {
    const res = await fetch(getCrmUrl(`/email/templates/${encodeURIComponent(id)}/purpose`), {
      method: "PATCH",
      headers: getCrmHeaders(),
      body: JSON.stringify({ template_type: templateType }),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to update template purpose"));
    return res.json();
  },

  async updateEmailTemplateMappings(id: string, mappings: TemplateVariableMapping[]): Promise<SyncedEmailTemplate> {
    const res = await fetch(getCrmUrl(`/email/templates/${encodeURIComponent(id)}/mappings`), {
      method: "PUT",
      headers: getCrmHeaders(),
      body: JSON.stringify({ mappings }),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to save variable mappings"));
    return res.json();
  },

  async sendEmailTemplateTest(id: string, recipient: string, variables: Record<string, any> = {}): Promise<{ message?: string }> {
    const res = await fetch(getCrmUrl(`/email/templates/${encodeURIComponent(id)}/test`), {
      method: "POST",
      headers: getCrmHeaders(),
      body: JSON.stringify({ recipient, email: recipient, variables }),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Test email failed."));
    return res.json();
  },

  async getEmailActivity(filters: { status?: string; template_id?: string; search?: string; date_from?: string; date_to?: string; limit?: number; offset?: number } = {}): Promise<EmailActivityMessage[]> {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.template_id) params.set("template_id", filters.template_id);
    if (filters.search) params.set("search", filters.search);
    if (filters.date_from) params.set("date_from", filters.date_from);
    if (filters.date_to) params.set("date_to", filters.date_to);
    if (filters.limit) params.set("limit", String(filters.limit));
    if (filters.offset) params.set("offset", String(filters.offset));
    const query = params.toString() ? `?${params.toString()}` : "";
    const res = await fetch(getCrmUrl(`/email/messages${query}`), { headers: getCrmHeaders() });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch email activity"));
    return normalizeList(await res.json());
  },

  async getEmailActivityMessage(id: string): Promise<EmailActivityMessage> {
    const res = await fetch(getCrmUrl(`/email/messages/${encodeURIComponent(id)}`), { headers: getCrmHeaders() });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch email details"));
    return res.json();
  },

  // Email Templates
  async getTemplates(includeInactive = false): Promise<ApiEmailTemplate[]> {
    const query = includeInactive ? "?include_inactive=true" : "";
    const res = await fetch(`${BASE_URL}/email-templates${query}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch templates");
    return res.json();
  },

  async createTemplate(template: Omit<ApiEmailTemplate, 'id'>): Promise<ApiEmailTemplate> {
    const res = await fetch(`${BASE_URL}/email-templates`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(template),
    });
    if (!res.ok) throw new Error("Failed to create template");
    return res.json();
  },

  async updateTemplate(uuid: string, template: Partial<ApiEmailTemplate>): Promise<ApiEmailTemplate> {
    const res = await fetch(`${BASE_URL}/email-templates/${uuid}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(template),
    });
    if (!res.ok) throw new Error("Failed to update template");
    return res.json();
  },

  async deleteTemplate(uuid: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/email-templates/${uuid}`, {
      method: "DELETE",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to delete template");
    return res.json();
  },

  // Subscribers
  async getSubscribers(search = ""): Promise<ApiSubscriber[]> {
    const query = search ? `?search=${encodeURIComponent(search)}` : "";
    const res = await fetch(`${BASE_URL}/subscribers${query}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch subscribers");
    return res.json();
  },

  async subscribe(email: string, name: string, status = "active", source = "website"): Promise<ApiSubscriber> {
    const res = await fetch(`${BASE_URL}/subscribers`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ email, name, status, source }),
    });
    if (!res.ok) throw new Error("Failed to subscribe");
    return res.json();
  },

  async deleteSubscriber(uuid: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/subscribers/${uuid}`, {
      method: "DELETE",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to delete subscriber");
    return res.json();
  },

  async importSubscribers(subscribers: { email: string; name?: string; status?: string; source?: string }[]): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/subscribers/import`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ subscribers }),
    });
    if (!res.ok) throw new Error("Failed to import subscribers");
    return res.json();
  },

  // Campaigns
  async getCampaigns(status?: string): Promise<ApiCampaign[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const res = await fetch(`${BASE_URL}/campaigns${query}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch campaigns");
    return res.json();
  },

  async createCampaign(campaign: {
    name: string;
    subject: string;
    template_id: string;
    variables?: Record<string, any>;
  }): Promise<ApiCampaign> {
    const res = await fetch(`${BASE_URL}/campaigns`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(campaign),
    });
    if (!res.ok) throw new Error("Failed to create campaign");
    return res.json();
  },

  async updateCampaign(uuid: string, campaign: Partial<ApiCampaign>): Promise<ApiCampaign> {
    const res = await fetch(`${BASE_URL}/campaigns/${uuid}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(campaign),
    });
    if (!res.ok) throw new Error("Failed to update campaign");
    return res.json();
  },

  async deleteCampaign(uuid: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/campaigns/${uuid}`, {
      method: "DELETE",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to delete campaign");
    return res.json();
  },

  async sendCampaign(uuid: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/campaigns/${uuid}/send`, {
      method: "POST",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to send campaign");
    return res.json();
  },

  async scheduleCampaign(uuid: string, scheduledAt: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/campaigns/${uuid}/schedule`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ scheduled_at: scheduledAt }),
    });
    if (!res.ok) throw new Error("Failed to schedule campaign");
    return res.json();
  },

  async sendTestEmail(
    uuid: string,
    email: string,
    variables: Record<string, any> = {},
    attachments?: { filename: string; content: string }[]
  ): Promise<{ message: string }> {
    const payload: Record<string, any> = { email, variables };
    if (attachments && attachments.length > 0) {
      payload.attachments = attachments;
    }
    const res = await fetch(`${BASE_URL}/campaigns/${uuid}/test`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Failed to send test email");
    return res.json();
  },

  // Logs
  async getEmailLogs(): Promise<ApiEmailLog[]> {
    const res = await fetch(`${BASE_URL}/email-logs`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch email logs");
    return res.json();
  },

  // Dashboard Analytics
  async getDashboardAnalytics(): Promise<any> {
    const res = await fetch(`${BASE_URL}/email-dashboard/analytics`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch analytics");
    return res.json();
  },

  async getBlogs(includeDrafts = false, search?: string, tag?: string, siteKey = ARHASOFT_SITE_KEY): Promise<ApiBlog[]> {
    const params = new URLSearchParams();
    params.append("site_key", siteKey);
    if (includeDrafts) params.append("include_drafts", "true");
    if (search) params.append("search", search);
    if (tag) params.append("tag", tag);
    const query = params.toString() ? `?${params.toString()}` : "";
    const res = await fetch(`${BASE_URL}/portfolio/blogs${query}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch blogs"));
    const payload: ApiBlog[] | ApiBlogListResponse = await res.json();
    return Array.isArray(payload) ? payload : payload.items;
  },

  async getPublishedBlogs(limit = 20, offset = 0, siteKey = ARHASOFT_SITE_KEY): Promise<PublishedBlogList> {
    const params = new URLSearchParams({
      site_key: siteKey,
      limit: String(limit),
      offset: String(offset),
    });
    const res = await fetch(`${BASE_URL}/portfolio/blogs?${params.toString()}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch published blogs"));
    return res.json();
  },

  async getPublishedBlog(slug: string, siteKey = ARHASOFT_SITE_KEY): Promise<ApiBlog> {
    const params = new URLSearchParams({ site_key: siteKey });
    const res = await fetch(`${BASE_URL}/portfolio/blogs/${encodeURIComponent(slug)}?${params.toString()}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to fetch blog"));
    return res.json();
  },

  async createBlog(blog: Omit<ApiBlog, 'id' | 'created_at' | 'updated_at'>, siteKey = ARHASOFT_SITE_KEY): Promise<ApiBlog> {
    const res = await fetch(`${BASE_URL}/portfolio/blogs`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ ...blog, site_key: siteKey }),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to create blog"));
    return res.json();
  },

  async updateBlog(uuid: string, blog: Partial<Omit<ApiBlog, 'id' | 'created_at' | 'updated_at'>>, siteKey = ARHASOFT_SITE_KEY): Promise<ApiBlog> {
    const res = await fetch(`${BASE_URL}/portfolio/blogs/${uuid}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify({ ...blog, site_key: siteKey }),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to update blog"));
    return res.json();
  },

  async publishBlog(uuid: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/portfolio/blogs/${uuid}/publish`, {
      method: "POST",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to publish blog"));
    return res.json();
  },

  async unpublishBlog(uuid: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/portfolio/blogs/${uuid}/unpublish`, {
      method: "POST",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to unpublish blog"));
    return res.json();
  },

  async deleteBlog(uuid: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/portfolio/blogs/${uuid}`, {
      method: "DELETE",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res, "Failed to delete blog"));
    return res.json();
  },
};
