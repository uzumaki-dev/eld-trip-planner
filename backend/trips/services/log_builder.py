"""Translate the planner's flat event timeline into per-day log sheets.

Each daily log is a 24-hour grid (00:00 → 24:00) with four duty-status rows
(Off Duty / Sleeper / Driving / On Duty Not Driving). The frontend draws this
on a canvas; the backend's job is to produce the *segments* the frontend
needs, plus the totals and remarks for the day.
"""
from __future__ import annotations

from dataclasses import dataclass, asdict
from typing import Iterable

from .hos_planner import DutyStatus, Event


MINUTES_PER_DAY = 1440


@dataclass(frozen=True)
class LogSegment:
    start_minute: int          # 0 → 1440 (within the day)
    end_minute: int            # 0 → 1440
    status: str                # DutyStatus value
    label: str


@dataclass(frozen=True)
class LogRemark:
    minute: int                # 0 → 1440 within the day
    text: str


@dataclass(frozen=True)
class DailyLog:
    day_index: int             # 1-based: Day 1, Day 2, ...
    segments: list[LogSegment]
    remarks: list[LogRemark]
    total_off_duty_minutes: int
    total_sleeper_minutes: int
    total_driving_minutes: int
    total_on_duty_minutes: int

    def to_dict(self) -> dict:
        return {
            "day_index": self.day_index,
            "segments": [asdict(s) for s in self.segments],
            "remarks": [asdict(r) for r in self.remarks],
            "totals": {
                "off_duty": self.total_off_duty_minutes,
                "sleeper": self.total_sleeper_minutes,
                "driving": self.total_driving_minutes,
                "on_duty": self.total_on_duty_minutes,
            },
        }


def build_daily_logs(events: Iterable[Event]) -> list[DailyLog]:
    """Slice events at midnight boundaries and bucket them into per-day logs.

    The returned list always starts at Day 1 and contains a contiguous run of
    days, even if the driver was off-duty for the entire 24 hours. Days with
    no recorded activity are filled with an implicit OFF_DUTY block so the
    log sheet still renders end-to-end.
    """
    events = list(events)
    if not events:
        return [_empty_day(1)]

    last_minute = events[-1].end_minute
    last_day = last_minute // MINUTES_PER_DAY + (1 if last_minute % MINUTES_PER_DAY else 0)
    last_day = max(1, last_day)

    by_day: dict[int, list[LogSegment]] = {d: [] for d in range(1, last_day + 1)}
    remarks_by_day: dict[int, list[LogRemark]] = {d: [] for d in range(1, last_day + 1)}

    for event in events:
        for slice_ in _slice_event_by_day(event):
            by_day.setdefault(slice_["day"], []).append(
                LogSegment(
                    start_minute=slice_["start"],
                    end_minute=slice_["end"],
                    status=event.status.value,
                    label=event.label,
                )
            )
            if slice_["start_of_event"] and event.label and _is_remarkable(event):
                remarks_by_day.setdefault(slice_["day"], []).append(
                    LogRemark(minute=slice_["start"], text=event.label)
                )

    result: list[DailyLog] = []
    for day_index in sorted(by_day.keys()):
        segments = _fill_day_with_off_duty(by_day[day_index])
        result.append(_build_daily(day_index, segments, remarks_by_day.get(day_index, [])))
    return result


def _slice_event_by_day(event: Event) -> list[dict]:
    """Split an event that crosses midnight into per-day slices."""
    slices: list[dict] = []
    cursor = event.start_minute
    is_first = True
    while cursor < event.end_minute:
        day = cursor // MINUTES_PER_DAY + 1
        day_end_abs = day * MINUTES_PER_DAY
        end = min(event.end_minute, day_end_abs)
        slices.append({
            "day": day,
            "start": cursor - (day - 1) * MINUTES_PER_DAY,
            "end": end - (day - 1) * MINUTES_PER_DAY,
            "start_of_event": is_first,
        })
        is_first = False
        cursor = end
    return slices


def _is_remarkable(event: Event) -> bool:
    """Decide which events deserve a labelled tick mark on the log."""
    return event.status in (DutyStatus.ON_DUTY,) or event.label in {
        "30-minute break", "10-hour rest", "34-hour cycle restart",
    }


def _fill_day_with_off_duty(segments: list[LogSegment]) -> list[LogSegment]:
    """Pad a day's segments so they cover the full 0-1440 range as OFF_DUTY."""
    if not segments:
        return [LogSegment(0, MINUTES_PER_DAY, DutyStatus.OFF_DUTY.value, "Off duty")]

    segments = sorted(segments, key=lambda s: s.start_minute)
    filled: list[LogSegment] = []
    cursor = 0

    for seg in segments:
        if seg.start_minute > cursor:
            filled.append(LogSegment(cursor, seg.start_minute, DutyStatus.OFF_DUTY.value, "Off duty"))
        filled.append(seg)
        cursor = seg.end_minute

    if cursor < MINUTES_PER_DAY:
        filled.append(LogSegment(cursor, MINUTES_PER_DAY, DutyStatus.OFF_DUTY.value, "Off duty"))

    return filled


def _build_daily(day_index: int, segments: list[LogSegment], remarks: list[LogRemark]) -> DailyLog:
    totals = {DutyStatus.OFF_DUTY.value: 0, DutyStatus.SLEEPER.value: 0,
              DutyStatus.DRIVING.value: 0, DutyStatus.ON_DUTY.value: 0}
    for seg in segments:
        totals[seg.status] = totals.get(seg.status, 0) + (seg.end_minute - seg.start_minute)

    return DailyLog(
        day_index=day_index,
        segments=segments,
        remarks=remarks,
        total_off_duty_minutes=totals[DutyStatus.OFF_DUTY.value],
        total_sleeper_minutes=totals[DutyStatus.SLEEPER.value],
        total_driving_minutes=totals[DutyStatus.DRIVING.value],
        total_on_duty_minutes=totals[DutyStatus.ON_DUTY.value],
    )


def _empty_day(day_index: int) -> DailyLog:
    return _build_daily(
        day_index,
        [LogSegment(0, MINUTES_PER_DAY, DutyStatus.OFF_DUTY.value, "Off duty")],
        [],
    )
