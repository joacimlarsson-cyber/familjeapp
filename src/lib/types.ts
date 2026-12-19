export type Member = {
  id: string;
  name: string;
  birth_year: number | null;
  color: string;
  is_admin: boolean;
  email: string | null;
  user_id: string | null;
  sort_order: number;
};

export type CleaningUnit = { id: string; name: string; member_ids: string[]; sort_order: number };
export type CleaningArea = { id: string; name: string; description: string | null; sort_order: number };
export type CleaningTask = { id: string; name: string; sort_order: number };
export type CleaningCheck = {
  id: string;
  week_start: string;
  kind: "day" | "saturday";
  ref_id: string;
  unit_id: string;
  done_by: string;
  done_at: string;
};

export type CalendarEvent = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  member_id: string | null;
  rrule: string | null;
  exdates: string[];
  location: string | null;
  notes: string | null;
  source_uid: string | null;
  created_by: string | null;
};
