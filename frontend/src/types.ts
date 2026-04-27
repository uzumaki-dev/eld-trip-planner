export type StopKind =
  | "origin"
  | "pickup"
  | "dropoff"
  | "fuel"
  | "break"
  | "rest"
  | "restart"
  | "destination"
  | "stop";

export interface GeoPoint {
  label: string;
  display_name: string;
  latitude: number;
  longitude: number;
}

export interface RouteLeg {
  label: string;
  distance_miles: number;
  duration_seconds: number;
  /** [latitude, longitude] pairs */
  geometry: [number, number][];
}

export interface Stop {
  kind: StopKind;
  label: string;
  subtitle: string;
  minute: number;
  duration_minutes: number;
  /** [latitude, longitude] */
  coordinates: [number, number];
}

export type DutyStatus = "off_duty" | "sleeper" | "driving" | "on_duty";

export interface LogSegment {
  start_minute: number;
  end_minute: number;
  status: DutyStatus;
  label: string;
}

export interface LogRemark {
  minute: number;
  text: string;
}

export interface DailyLog {
  day_index: number;
  segments: LogSegment[];
  remarks: LogRemark[];
  totals: {
    off_duty: number;
    sleeper: number;
    driving: number;
    on_duty: number;
  };
}

export interface TripPlan {
  inputs: {
    current_location: string;
    pickup_location: string;
    dropoff_location: string;
    cycle_used_hours: number;
    start_hour: number;
  };
  locations: {
    current: GeoPoint;
    pickup: GeoPoint;
    dropoff: GeoPoint;
  };
  route: {
    legs: RouteLeg[];
    total_distance_miles: number;
    provider: string;
  };
  summary: {
    total_distance_miles: number;
    driving_minutes: number;
    on_duty_minutes: number;
    off_duty_minutes: number;
    cycle_used_minutes_at_end: number;
    days_required: number;
    trip_duration_minutes: number;
  };
  stops: Stop[];
  daily_logs: DailyLog[];
}

export interface TripFormValues {
  current_location: string;
  pickup_location: string;
  dropoff_location: string;
  cycle_used_hours: number;
  start_hour: number;
}
