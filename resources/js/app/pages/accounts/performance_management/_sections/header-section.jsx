import React, { useMemo } from "react";
import moment from "moment";

const getMonthWeeks = (targetDate) => {
    const base = moment(targetDate).startOf("month");
    const lastDay = base.daysInMonth();
    const monthShort = base.format("MMM");

    return [
        {
            id: 1,
            label: "Week 1",
            start: 1,
            end: 7,
            range: `${monthShort} 1–7`,
        },
        {
            id: 2,
            label: "Week 2",
            start: 8,
            end: 14,
            range: `${monthShort} 8–14`,
        },
        {
            id: 3,
            label: "Week 3",
            start: 15,
            end: 21,
            range: `${monthShort} 15–21`,
        },
        {
            id: 4,
            label: "Week 4",
            start: 22,
            end: lastDay,
            range: `${monthShort} 22–${lastDay}`,
        },
    ];
};

const getCurrentWeekId = (day) => {
    if (day <= 7) return 1;
    if (day <= 14) return 2;
    if (day <= 21) return 3;
    return 4;
};

export default function HeaderSection({ selectedMonth, selectedYear }) {
    const now = moment();
    const targetDate = useMemo(() => {
        if (selectedYear && selectedMonth) {
            return moment({
                year: selectedYear,
                month: selectedMonth - 1,
                day: 1,
            });
        }
        return moment().startOf("month");
    }, [selectedYear, selectedMonth]);

    const weeks = useMemo(() => getMonthWeeks(targetDate), [targetDate]);
    const monthLabel = targetDate.format("MMMM YYYY");
    const year = targetDate.format("YYYY");
    const daysInMonth = targetDate.daysInMonth();

    const isCurrentMonth = targetDate.isSame(now, "month");
    const isPastMonth = targetDate.isBefore(now, "month");
    const today = now.date();

    const activeWeek = isCurrentMonth ? getCurrentWeekId(today) : null;
    const activeWeekInfo = weeks.find((w) => w.id === activeWeek);

    const monthProgress = isPastMonth
        ? 100
        : isCurrentMonth
          ? Math.round((today / daysInMonth) * 100)
          : 0;

    return (
        <div className="my-4 rounded-2xl border border-gray-200/80 bg-gradient-to-br from-white via-white to-indigo-50/40 p-5 shadow-sm">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                {/* Title & Status */}
                <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-2xl font-black tracking-tight text-gray-900">
                            Performance Management
                        </h1>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                            {isCurrentMonth && (
                                <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-600" />
                                </span>
                            )}
                            {activeWeekInfo
                                ? `${activeWeekInfo.label} · ${activeWeekInfo.range}, ${year}`
                                : monthLabel}
                        </span>
                    </div>

                    <p className="text-sm text-gray-600">
                        Track weekly reach, coaching progress, and employee
                        evaluations across{" "}
                        <span className="font-semibold text-gray-800">
                            {monthLabel}
                        </span>
                        .
                    </p>

                    {/* Subtle Month Progress Bar */}
                    <div className="mt-1 flex items-center gap-3">
                        <div className="h-1.5 w-44 overflow-hidden rounded-full bg-gray-200/80">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
                                style={{ width: `${monthProgress}%` }}
                            />
                        </div>
                        <span className="text-xs font-medium text-gray-500">
                            {isCurrentMonth
                                ? `Day ${today} of ${daysInMonth} (${monthProgress}%)`
                                : isPastMonth
                                  ? "Month completed"
                                  : "Upcoming month"}
                        </span>
                    </div>
                </div>

                {/* Read-Only Week Cards with Progress & Hover Tooltips */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 select-none">
                    {weeks.map((week) => {
                        const isActive =
                            isCurrentMonth && activeWeek === week.id;
                        const isPast =
                            isPastMonth || (isCurrentMonth && today > week.end);

                        const totalDays = week.end - week.start + 1;
                        const weekProgress = isPast
                            ? 100
                            : isActive
                              ? Math.round(
                                    ((today - week.start + 1) / totalDays) *
                                        100,
                                )
                              : 0;

                        const daysLeft = isActive ? week.end - today : 0;

                        return (
                            <div
                                key={week.id}
                                className={`group relative flex min-w-[116px] flex-col gap-1.5 rounded-xl border p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                                    isActive
                                        ? "border-indigo-300 bg-white shadow-sm ring-1 ring-indigo-500/15"
                                        : isPast
                                          ? "border-gray-200/80 bg-gray-50/80"
                                          : "border-gray-200/70 bg-white/70"
                                }`}
                            >
                                {/* Top Row: Label + Status Badge */}
                                <div className="flex items-center justify-between gap-2">
                                    <span
                                        className={`text-xs font-bold ${
                                            isActive
                                                ? "text-indigo-700"
                                                : isPast
                                                  ? "text-gray-600"
                                                  : "text-gray-500"
                                        }`}
                                    >
                                        {week.label}
                                    </span>

                                    {isActive && (
                                        <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                                            Now
                                        </span>
                                    )}
                                    {isPast && (
                                        <span className="text-[10px] font-semibold text-emerald-600">
                                            ✓ Done
                                        </span>
                                    )}
                                </div>

                                {/* Date Range */}
                                <span
                                    className={`text-[11px] font-medium ${
                                        isActive
                                            ? "text-gray-700"
                                            : "text-gray-400"
                                    }`}
                                >
                                    {week.range}
                                </span>

                                {/* Per-Week Progress Bar */}
                                <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-gray-200/80">
                                    <div
                                        className={`h-full rounded-full transition-all duration-500 ${
                                            isActive
                                                ? "bg-indigo-600"
                                                : isPast
                                                  ? "bg-emerald-500"
                                                  : "bg-transparent"
                                        }`}
                                        style={{ width: `${weekProgress}%` }}
                                    />
                                </div>

                                {/* Hover Tooltip (Read-Only) */}
                                <div className="pointer-events-none absolute -top-9 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-all duration-150 group-hover:-top-10 group-hover:opacity-100">
                                    {isActive
                                        ? daysLeft === 0
                                            ? "Last day of this week"
                                            : `${daysLeft} day${daysLeft > 1 ? "s" : ""} left in week`
                                        : isPast
                                          ? `Completed · ${totalDays} days`
                                          : `Starts ${targetDate.format("MMM")} ${week.start}`}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
