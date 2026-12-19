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

export type MealDefault = { weekday: number; member_id: string | null };
export type Meal = { date: string; cook_id: string | null; dish: string | null; notes: string | null; updated_by: string | null };

export type ShoppingList = {
  id: string;
  name: string;
  responsible_id: string | null;
  due_date: string | null;
  done: boolean;
  copied_from: string | null;
  created_by: string | null;
  created_at: string;
};
export type ShoppingItem = {
  id: string;
  list_id: string;
  name: string;
  quantity: string | null;
  checked: boolean;
  checked_by: string | null;
  checked_at: string | null;
  sort_order: number;
};
