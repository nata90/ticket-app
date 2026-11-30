export type UserRole = 'requester' | 'technician' | 'admin';
export type TeamSpecialty = 'application' | 'hardware' | 'both';
export type TicketType = 'application' | 'hardware';
export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';
export type TicketStatus = 'open' | 'in_progress' | 'pending_user' | 'resolved' | 'closed';

export interface Department {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface ApplicationItem {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface HardwareType {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface LocationItem {
  id: string;
  name: string;
  building_floor: string | null;
  is_active: boolean;
  created_at: string;
}

export interface TicketSubcategory {
  id: string;
  ticket_type: TicketType;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  team_specialty: TeamSpecialty | null;
  department_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  department?: { id: string; name: string } | null;
}

export interface SlaPolicy {
  priority: TicketPriority;
  first_response_minutes: number;
  resolution_minutes: number;
  warning_threshold_percent: number;
  updated_at: string;
}

export interface SystemSetting {
  key: string;
  value: string;
  updated_at: string;
}

export interface Ticket {
  id: string;
  ticket_number: string;
  title: string;
  description: string;
  ticket_type: TicketType;
  subcategory_id: string;
  priority: TicketPriority;
  status: TicketStatus;
  requester_id: string;
  assignee_id: string | null;

  application_id: string | null;
  app_module: string | null;
  app_environment: string | null;
  error_message: string | null;

  hardware_type_id: string | null;
  location_id: string | null;
  asset_code: string | null;

  sla_response_due_at: string;
  sla_resolution_due_at: string;
  first_responded_at: string | null;
  sla_paused_at: string | null;
  sla_paused_seconds: number;
  sla_response_breached: boolean;
  sla_resolution_breached: boolean;
  sla_warning_notified: boolean;
  sla_breach_notified: boolean;

  resolution_summary: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  reopen_count: number;

  created_at: string;
  updated_at: string;
}

export interface TicketWithRelations extends Ticket {
  requester?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'department_id'> & {
    department?: { id: string; name: string } | null;
  };
  assignee?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'team_specialty'> | null;
  subcategory?: Pick<TicketSubcategory, 'id' | 'name' | 'ticket_type'> | null;
  application?: Pick<ApplicationItem, 'id' | 'name' | 'code'> | null;
  hardware_type?: Pick<HardwareType, 'id' | 'name'> | null;
  location?: Pick<LocationItem, 'id' | 'name' | 'building_floor'> | null;
}

export interface TicketComment {
  id: string;
  ticket_id: string;
  author_id: string;
  body: string;
  is_internal: boolean;
  created_at: string;
  author?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'team_specialty'>;
}

export interface TicketActivity {
  id: string;
  ticket_id: string;
  actor_id: string | null;
  action: string;
  old_value: string | null;
  new_value: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  actor?: Pick<Profile, 'id' | 'full_name' | 'role'> | null;
}

export interface CannedResponse {
  id: string;
  title: string;
  body: string;
  ticket_type: TicketType | null;
  is_global: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  creator?: Pick<Profile, 'id' | 'full_name'> | null;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  ticket_id: string | null;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface ActionResult<T = void> {
  success: boolean;
  error?: string;
  message?: string;
  data?: T;
}
