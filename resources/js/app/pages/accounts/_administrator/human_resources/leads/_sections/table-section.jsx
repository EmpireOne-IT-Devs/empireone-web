import Table from "@/app/_components/table";
import { Link } from "@inertiajs/react";
import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import EditLeadSection from "./edit-lead-section";
import DeleteLeaderSection from "./delete-leader-section";

const getEmployeeCompletion = (emp) => {
    if (!emp) return { percent: 0, missingFields: [] };

    const hasSignature =
        emp?.has_signature !== undefined && emp?.has_signature !== null
            ? Number(emp.has_signature) === 1
            : Boolean(emp?.signature && String(emp.signature).trim() !== "");

    const fieldChecks = [
        { label: "Employee ID", value: emp?.employee_id },
        { label: "Department", value: emp?.department_id },
        { label: "Location", value: emp?.location_id },
        { label: "Site", value: emp?.site_id },
        { label: "Account", value: emp?.account_id },
        { label: "Position", value: emp?.position },
        { label: "EOGS Email", value: emp?.eogs_email },
        { label: "First Name", value: emp?.personal_information?.first_name },
        { label: "Last Name", value: emp?.personal_information?.last_name },
        { label: "Contact Number", value: emp?.personal_information?.contact },
        { label: "Department Manager", value: emp?.department_manager_id },
        { label: "Signature", value: hasSignature ? "signed" : null },
    ];

    const missingFields = fieldChecks
        .filter(
            (item) =>
                item.value === null ||
                item.value === undefined ||
                String(item.value).trim() === "",
        )
        .map((item) => item.label);

    const filledCount = fieldChecks.length - missingFields.length;
    const percent = Math.round((filledCount / fieldChecks.length) * 100);

    return { percent, missingFields };
};

const getSubordinatesCompletion = (leader) => {
    const subs = Array.isArray(leader?.subordinates_completion)
        ? leader.subordinates_completion
        : Array.isArray(leader?.subordinates)
          ? leader.subordinates
          : [];

    if (subs.length === 0) {
        return {
            percent: 0,
            incompleteSubs: [],
            hasSubordinatesList: false,
        };
    }

    let totalPercent = 0;
    const incompleteSubs = [];

    subs.forEach((sub) => {
        const name =
            [
                sub?.personal_information?.first_name,
                sub?.personal_information?.last_name,
            ]
                .filter(Boolean)
                .join(" ")
                .trim() ||
            sub?.employee_id ||
            `Employee #${sub?.id}`;

        const { percent, missingFields } = getEmployeeCompletion(sub);
        totalPercent += percent;

        if (percent < 100) {
            incompleteSubs.push({ id: sub?.id, name, percent, missingFields });
        }
    });

    const rawAverage = totalPercent / subs.length;
    const percent =
        incompleteSubs.length > 0 && Math.round(rawAverage) === 100
            ? 99
            : Math.round(rawAverage);

    return {
        percent,
        incompleteSubs,
        hasSubordinatesList: true,
    };
};

function SubordinatesCompletionCell({
    leaderName,
    percent,
    incompleteSubs,
    hasSubordinatesList,
    subordinatesCount = 0,
}) {
    const [tooltipPos, setTooltipPos] = useState(null);
    const triggerRef = useRef(null);
    const tooltipRef = useRef(null);
    const closeTimeoutRef = useRef(null);
    const isPointerDownRef = useRef(false);

    const openTooltip = () => {
        if (closeTimeoutRef.current) {
            clearTimeout(closeTimeoutRef.current);
            closeTimeoutRef.current = null;
        }
        if (!triggerRef.current) return;

        const rect = triggerRef.current.getBoundingClientRect();
        const openUpward =
            typeof window !== "undefined" &&
            rect.bottom + 240 > window.innerHeight;

        setTooltipPos({
            left: rect.left,
            top: openUpward ? rect.top - 4 : rect.bottom + 4,
            openUpward,
        });
    };

    const scheduleCloseTooltip = () => {
        if (isPointerDownRef.current) return;

        closeTimeoutRef.current = setTimeout(() => {
            if (!isPointerDownRef.current) {
                setTooltipPos(null);
            }
        }, 120);
    };

    useEffect(() => {
        if (!tooltipPos) return;

        const handleScroll = (e) => {
            // Keep open when scrolling inside the tooltip list itself
            if (
                tooltipRef.current &&
                e.target instanceof Node &&
                tooltipRef.current.contains(e.target)
            ) {
                return;
            }
            setTooltipPos(null);
        };

        const handleMouseUp = () => {
            if (!isPointerDownRef.current) return;
            isPointerDownRef.current = false;

            const hoveringTrigger = triggerRef.current?.matches(":hover");
            const hoveringTooltip = tooltipRef.current?.matches(":hover");
            if (!hoveringTrigger && !hoveringTooltip) {
                setTooltipPos(null);
            }
        };

        window.addEventListener("scroll", handleScroll, true);
        window.addEventListener("mouseup", handleMouseUp);

        return () => {
            window.removeEventListener("scroll", handleScroll, true);
            window.removeEventListener("mouseup", handleMouseUp);
        };
    }, [tooltipPos]);

    useEffect(() => {
        return () => {
            if (closeTimeoutRef.current) {
                clearTimeout(closeTimeoutRef.current);
            }
        };
    }, []);

    return (
        <div
            ref={triggerRef}
            onMouseEnter={openTooltip}
            onMouseLeave={scheduleCloseTooltip}
            className="flex items-center gap-2 w-32 md:ml-0 ml-auto cursor-pointer py-1"
        >
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden flex-1 shadow-inner">
                <div
                    className={`h-full rounded-full transition-all duration-500 ${
                        percent === 100 ? "bg-emerald-500" : "bg-purple-500"
                    }`}
                    style={{ width: `${percent}%` }}
                />
            </div>
            <span
                className={`text-[11px] font-bold w-8 text-right ${
                    percent === 100 ? "text-emerald-600" : "text-purple-600"
                }`}
            >
                {percent}%
            </span>

            {tooltipPos && (
                <div
                    ref={tooltipRef}
                    onMouseEnter={openTooltip}
                    onMouseLeave={scheduleCloseTooltip}
                    onMouseDown={(e) => {
                        e.stopPropagation();
                        isPointerDownRef.current = true;
                    }}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        left: `${tooltipPos.left}px`,
                        top: `${tooltipPos.top}px`,
                        transform: tooltipPos.openUpward
                            ? "translateY(-100%)"
                            : "none",
                    }}
                    className="fixed z-[9999] w-64 rounded-lg border border-slate-700 bg-slate-900 p-3 text-left text-xs text-white shadow-xl"
                >
                    <div className="border-b border-slate-700 pb-1.5 mb-2">
                        <div className="font-semibold text-white truncate">
                            {leaderName}
                        </div>
                        <div className="text-[11px] text-slate-300">
                            Subordinates Completion:{" "}
                            <span
                                className={`font-bold ${
                                    percent === 100
                                        ? "text-emerald-400"
                                        : "text-amber-300"
                                }`}
                            >
                                {percent}%
                            </span>
                        </div>
                    </div>

                    {!hasSubordinatesList ? (
                        <div className="text-[11px] text-slate-300">
                            {Number(subordinatesCount) > 0
                                ? "Subordinate details not loaded"
                                : "No subordinates assigned"}
                        </div>
                    ) : incompleteSubs.length > 0 ? (
                        <>
                            <div className="mb-1 text-[11px] font-semibold text-amber-300">
                                Incomplete Subordinates ({incompleteSubs.length}
                                ):
                            </div>
                            <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1 text-[11px] text-slate-200">
                                {incompleteSubs.map((sub) => (
                                    <li key={sub.id || sub.name}>
                                        <div className="font-medium text-white">
                                            {sub.name} ({sub.percent}%)
                                        </div>
                                        {sub.missingFields.length > 0 && (
                                            <div className="text-[10px] text-slate-400">
                                                Lacking:{" "}
                                                {sub.missingFields.join(", ")}
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </>
                    ) : (
                        <div className="text-[11px] font-semibold text-emerald-400">
                            All subordinates at 100% completion
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function TableSection({ loading }) {
    const { leaders } = useSelector((store) => store.human_resources);
console.log('leadersssssss',leaders)
    const columns = [
        { header: "ID", accessor: "id" },
        { header: "Employee ID", accessor: "employee_id" },
        {
            header: "Subordinates Completion",
            accessor: "subordinates_completion",
        },
        { header: "Fullname", accessor: "name" },
        { header: "Location", accessor: "location" },
        { header: "Position", accessor: "position" },
        { header: "Department", accessor: "department" },
        { header: "Immediate Supervisor", accessor: "immediate_supervisor" },
        { header: "Next Level Manager", accessor: "second_level_manager" },
        { header: "Account", accessor: "account" },
        { header: "Member handled", accessor: "subordinates_count" },
        { header: "Action", accessor: "action" },
    ];

    const leadersList = Array.isArray(leaders)
        ? leaders
        : Array.isArray(leaders?.data)
          ? leaders.data
          : [];

    return (
        <div>
            <Table
                isloading={loading}
                columns={columns}
                data={leadersList.map((res) => {
                    const leaderName = [
                        res?.user?.personal_information?.first_name,
                        res?.user?.personal_information?.middle_name,
                        res?.user?.personal_information?.last_name,
                    ]
                        .filter(Boolean)
                        .join(" ")
                        .trim();

                    const { percent, incompleteSubs, hasSubordinatesList } =
                        getSubordinatesCompletion(res);

                    return {
                        ...res,
                        employee_id: (
                            <Link
                                target="_blank"
                                className="underline text-blue-500 hover:text-blue-600"
                                disabled
                                href={`/accounts/administrator/human_resources/leaders/${res.id}`}
                            >
                                {res?.user?.account_employee?.employee_id}
                            </Link>
                        ),

                        subordinates_completion: (
                            <SubordinatesCompletionCell
                                leaderName={leaderName || `Leader #${res.id}`}
                                percent={percent}
                                incompleteSubs={incompleteSubs}
                                hasSubordinatesList={hasSubordinatesList}
                                subordinatesCount={res?.subordinates_count}
                            />
                        ),
                        location: res?.location?.name ,
                        name: leaderName,
                        position: res?.user?.account_employee?.position ?? "",
                        department:
                            res?.user?.account_employee?.department?.name,
                        immediate_supervisor: `${res?.user?.account_employee?.er_leader?.employee?.personal_information?.first_name ?? ""} ${res?.user?.account_employee?.er_leader?.employee?.personal_information?.last_name ?? ""}`,
                        second_level_manager: `${res?.employee?.department_manager?.personal_information?.first_name ?? ""} ${res?.employee?.department_manager?.personal_information?.last_name ?? ""}`,
                        account:
                            res?.user?.account_employee?.account?.name ?? "N/A",
                        subordinates_count: res?.subordinates_count,
                        action: <div className="flex gap-3">
                                <DeleteLeaderSection props_data={res} />
                            <EditLeadSection props_data={res} />
                        </div>,
                    };
                })}
            />
        </div>
    );
}
