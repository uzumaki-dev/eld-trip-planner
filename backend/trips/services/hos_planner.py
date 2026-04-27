"""Hours-of-Service planner for property-carrying drivers (FMCSA 70hr / 8-day).

Rules applied (49 CFR §395):
  • 11 hours maximum driving after 10 consecutive hours off duty.
  • 14-hour driving window (cannot drive after 14 cumulative hours on duty
    following the last 10-hour off-duty period — off-duty time inside the
    window does NOT extend it).
  • 30-minute break required after 8 cumulative hours of driving without an
    interruption of at least 30 minutes.
  • 70 hours on duty in any 8 consecutive days. We model a 34-hour restart
    when the cycle limit is reached.
  • Pickup and drop-off each consume 1 hour of On-Duty (Not Driving).
  • Fuel stop (15 min On-Duty Not Driving) inserted at every 1,000-mile
    odometer boundary while the trip is still in progress.
  • Average truck speed: 55 mph (configurable).

Output is a flat ordered list of `Event`s with absolute-minute timestamps
counted from the trip's calendar Day 1 at 00:00. The log_builder turns those
into per-day grids, and the view turns them into map markers.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum

# ── Constants ────────────────────────────────────────────────────────────────
AVG_SPEED_MPH = 55.0
MAX_DRIVING_MIN = 11 * 60
MAX_WINDOW_MIN = 14 * 60
BREAK_TRIGGER_MIN = 8 * 60
BREAK_DURATION_MIN = 30
RESET_DURATION_MIN = 10 * 60
CYCLE_LIMIT_MIN = 70 * 60
RESTART_DURATION_MIN = 34 * 60
FUEL_INTERVAL_MILES = 1000.0
FUEL_DURATION_MIN = 15
PICKUP_DROPOFF_MIN = 60
DEFAULT_START_HOUR = 8  # 08:00 on Day 1


class DutyStatus(str, Enum):
    OFF_DUTY = "off_duty"
    SLEEPER = "sleeper"
    DRIVING = "driving"
    ON_DUTY = "on_duty"  # On-Duty (Not Driving)


@dataclass
class Event:
    start_minute: int          # absolute minutes since Day 1 00:00
    end_minute: int
    status: DutyStatus
    label: str                 # human-readable description
    leg: int                   # 1 = current→pickup, 2 = pickup→dropoff, 0 = at start
    leg_position: float        # fraction along that leg [0.0, 1.0]
    miles: float = 0.0         # miles travelled in this event (DRIVING only)

    @property
    def duration_minutes(self) -> int:
        return self.end_minute - self.start_minute


@dataclass
class PlanResult:
    events: list[Event] = field(default_factory=list)
    total_distance_miles: float = 0.0
    total_driving_minutes: int = 0
    total_on_duty_minutes: int = 0
    total_off_duty_minutes: int = 0
    cycle_used_minutes_at_end: int = 0
    days_required: int = 0


@dataclass
class _State:
    now: int                       # absolute minute pointer
    cycle_min: int                 # 70-hr cycle, in minutes
    driving_today: int             # min driven since last 10-hr reset
    driving_since_break: int       # min driven since last 30-min break
    odometer_mi: float
    window_open_at: int | None     # absolute minute the 14-hr window opened, or None


# ── Public entrypoint ────────────────────────────────────────────────────────
def plan_trip(
    leg1_miles: float,
    leg2_miles: float,
    cycle_used_hours: float,
    start_hour: int = DEFAULT_START_HOUR,
) -> PlanResult:
    """Build the duty-status timeline for the entire trip."""
    if leg1_miles < 0 or leg2_miles < 0:
        raise ValueError("Leg distances must be non-negative.")
    if cycle_used_hours < 0 or cycle_used_hours > 70:
        raise ValueError("Cycle hours used must be between 0 and 70.")

    state = _State(
        now=start_hour * 60,
        cycle_min=int(round(cycle_used_hours * 60)),
        driving_today=0,
        driving_since_break=0,
        odometer_mi=0.0,
        window_open_at=None,
    )
    events: list[Event] = []

    _drive_leg(events, state, leg=1, leg_total_miles=leg1_miles)
    _add_event(events, state, PICKUP_DROPOFF_MIN, DutyStatus.ON_DUTY,
               "Pickup", leg=1, leg_position=1.0)
    _drive_leg(events, state, leg=2, leg_total_miles=leg2_miles)
    _add_event(events, state, PICKUP_DROPOFF_MIN, DutyStatus.ON_DUTY,
               "Drop-off", leg=2, leg_position=1.0)

    return _summarise(events, state, leg1_miles + leg2_miles)


# ── Mechanics ────────────────────────────────────────────────────────────────
def _drive_leg(events: list[Event], state: _State, *, leg: int, leg_total_miles: float) -> None:
    """Drive `leg_total_miles` end-to-end, inserting mandatory rests/fuel as needed."""
    if leg_total_miles <= 0:
        return

    miles_done_in_leg = 0.0

    while miles_done_in_leg < leg_total_miles - 1e-6:
        _enforce_mandatory_rests(events, state, leg, miles_done_in_leg / leg_total_miles)

        miles_remaining_in_leg = leg_total_miles - miles_done_in_leg
        next_segment_miles = _next_drivable_segment_miles(state, miles_remaining_in_leg)

        if next_segment_miles <= 1e-6:
            # No legal driving available — force a reset and try again.
            _take_reset(events, state, leg, miles_done_in_leg / leg_total_miles)
            continue

        duration_min = max(1, int(round((next_segment_miles / AVG_SPEED_MPH) * 60)))
        miles_done_in_leg += next_segment_miles
        position_at_end = min(1.0, miles_done_in_leg / leg_total_miles)

        _add_event(
            events, state, duration_min, DutyStatus.DRIVING,
            "Driving", leg=leg, leg_position=position_at_end,
            miles=next_segment_miles,
        )

        # Insert a fuel stop when the odometer crosses a 1000-mile boundary
        # AND we still have trip ahead of us.
        if (state.odometer_mi + 1e-3) >= FUEL_INTERVAL_MILES * (
            int(state.odometer_mi // FUEL_INTERVAL_MILES)
        ) and state.odometer_mi > 0 and _crossed_fuel_boundary(state, next_segment_miles):
            still_more_to_drive = miles_done_in_leg < leg_total_miles - 1e-6
            if still_more_to_drive:
                _add_event(
                    events, state, FUEL_DURATION_MIN, DutyStatus.ON_DUTY,
                    "Fuel stop", leg=leg, leg_position=position_at_end,
                )


def _crossed_fuel_boundary(state: _State, segment_miles: float) -> bool:
    before = state.odometer_mi - segment_miles
    return int(before // FUEL_INTERVAL_MILES) < int(state.odometer_mi // FUEL_INTERVAL_MILES)


def _next_drivable_segment_miles(state: _State, miles_remaining_in_leg: float) -> float:
    """Compute the maximum legally-drivable mileage before the next mandatory stop."""
    minutes_until_break = BREAK_TRIGGER_MIN - state.driving_since_break
    minutes_until_11hr = MAX_DRIVING_MIN - state.driving_today
    minutes_until_14hr = MAX_WINDOW_MIN - _window_minutes(state)
    minutes_until_cycle = CYCLE_LIMIT_MIN - state.cycle_min

    miles_until_fuel = FUEL_INTERVAL_MILES - (state.odometer_mi % FUEL_INTERVAL_MILES)
    if miles_until_fuel <= 1e-6:
        miles_until_fuel = FUEL_INTERVAL_MILES  # we're exactly on a boundary

    candidates = [
        miles_remaining_in_leg,
        max(0.0, minutes_until_break) / 60.0 * AVG_SPEED_MPH,
        max(0.0, minutes_until_11hr) / 60.0 * AVG_SPEED_MPH,
        max(0.0, minutes_until_14hr) / 60.0 * AVG_SPEED_MPH,
        max(0.0, minutes_until_cycle) / 60.0 * AVG_SPEED_MPH,
        miles_until_fuel,
    ]
    return min(candidates)


def _enforce_mandatory_rests(events: list[Event], state: _State, leg: int, leg_position: float) -> None:
    """Insert any rests that are due before the next minute of driving."""
    if state.cycle_min >= CYCLE_LIMIT_MIN:
        _take_restart(events, state, leg, leg_position)

    if state.driving_today >= MAX_DRIVING_MIN or _window_minutes(state) >= MAX_WINDOW_MIN:
        _take_reset(events, state, leg, leg_position)
        return  # reset also clears 30-min break clock

    if state.driving_since_break >= BREAK_TRIGGER_MIN:
        _take_break(events, state, leg, leg_position)


def _take_break(events: list[Event], state: _State, leg: int, leg_position: float) -> None:
    _add_event(events, state, BREAK_DURATION_MIN, DutyStatus.OFF_DUTY,
               "30-minute break", leg=leg, leg_position=leg_position)


def _take_reset(events: list[Event], state: _State, leg: int, leg_position: float) -> None:
    _add_event(events, state, RESET_DURATION_MIN, DutyStatus.SLEEPER,
               "10-hour rest", leg=leg, leg_position=leg_position)


def _take_restart(events: list[Event], state: _State, leg: int, leg_position: float) -> None:
    _add_event(events, state, RESTART_DURATION_MIN, DutyStatus.OFF_DUTY,
               "34-hour cycle restart", leg=leg, leg_position=leg_position)


# ── Event creation + state transitions ──────────────────────────────────────
def _add_event(
    events: list[Event],
    state: _State,
    duration_min: int,
    status: DutyStatus,
    label: str,
    *,
    leg: int,
    leg_position: float,
    miles: float = 0.0,
) -> None:
    if duration_min <= 0:
        return

    event = Event(
        start_minute=state.now,
        end_minute=state.now + duration_min,
        status=status,
        label=label,
        leg=leg,
        leg_position=max(0.0, min(1.0, leg_position)),
        miles=miles,
    )
    events.append(event)
    state.now = event.end_minute

    if status == DutyStatus.DRIVING:
        state.driving_today += duration_min
        state.driving_since_break += duration_min
        state.cycle_min += duration_min
        state.odometer_mi += miles
        if state.window_open_at is None:
            state.window_open_at = event.start_minute
    elif status == DutyStatus.ON_DUTY:
        state.cycle_min += duration_min
        if state.window_open_at is None:
            state.window_open_at = event.start_minute
    elif status in (DutyStatus.OFF_DUTY, DutyStatus.SLEEPER):
        if duration_min >= RESET_DURATION_MIN:
            state.window_open_at = None
            state.driving_today = 0
            state.driving_since_break = 0
        elif duration_min >= BREAK_DURATION_MIN:
            state.driving_since_break = 0
        if duration_min >= RESTART_DURATION_MIN:
            state.cycle_min = 0


def _window_minutes(state: _State) -> int:
    if state.window_open_at is None:
        return 0
    return state.now - state.window_open_at


# ── Aggregation ──────────────────────────────────────────────────────────────
def _summarise(events: list[Event], state: _State, total_miles: float) -> PlanResult:
    driving = sum(e.duration_minutes for e in events if e.status == DutyStatus.DRIVING)
    on_duty = sum(e.duration_minutes for e in events if e.status == DutyStatus.ON_DUTY)
    off_duty = sum(
        e.duration_minutes for e in events
        if e.status in (DutyStatus.OFF_DUTY, DutyStatus.SLEEPER)
    )
    last_minute = events[-1].end_minute if events else 0
    days = max(1, last_minute // 1440 + (1 if last_minute % 1440 else 0))

    return PlanResult(
        events=events,
        total_distance_miles=round(total_miles, 1),
        total_driving_minutes=driving,
        total_on_duty_minutes=on_duty,
        total_off_duty_minutes=off_duty,
        cycle_used_minutes_at_end=state.cycle_min,
        days_required=days,
    )
