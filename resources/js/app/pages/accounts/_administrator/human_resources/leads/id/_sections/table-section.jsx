import Table from "@/app/_components/table";
import React, { useMemo, useState } from "react";
import { useSelector } from "react-redux";

const getCompletionDetails = (res) => {
    if (!res) return { percent: 0, missingFields: [] };

    const fieldChecks = [
        { label: "Employee ID", value: res?.employee_id },
        { label: "Department", value: res?.department_id },
        { label: "Account", value: res?.account_id },
        { label: "Position", value: res?.position },
        { label: "EOGS Email", value: res?.eogs_email },
        { label: "First Name", value: res?.personal_information?.first_name },
        { label: "Last Name", value: res?.personal_information?.last_name },
        { label: "Contact Number", value: res?.personal_information?.contact },
        { label: "Department Manager", value: res?.department_manager_id },
        { label: "Signature", value: res?.signature },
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

function ProfileCompletionCell({ employeeName, percent, missingFields }) {
    const [tooltipPos, setTooltipPos] = useState(null);

    const handleMouseEnter = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const openUpward =
            typeof window !== "undefined" &&
            rect.bottom + 220 > window.innerHeight;

        setTooltipPos({
            left: rect.left,
            top: openUpward ? rect.top - 8 : rect.bottom + 6,
            openUpward,
        });
    };

    const handleMouseLeave = () => {
        setTooltipPos(null);
    };

    return (
        <div
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            className="flex items-center gap-2 w-32 md:ml-0 ml-auto cursor-pointer"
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
                className={`text-[11px] font-bold w-7 text-right ${
                    percent === 100 ? "text-emerald-600" : "text-purple-600"
                }`}
            >
                {percent}%
            </span>

            {tooltipPos && (
                <div
                    style={{
                        left: `${tooltipPos.left}px`,
                        top: `${tooltipPos.top}px`,
                        transform: tooltipPos.openUpward
                            ? "translateY(-100%)"
                            : "none",
                    }}
                    className="pointer-events-none fixed z-[9999] w-60 rounded-lg border border-slate-700 bg-slate-900 p-3 text-left text-xs text-white shadow-xl"
                >
                    <div className="border-b border-slate-700 pb-1.5 mb-2">
                        <div className="font-semibold text-white truncate">
                            {employeeName}
                        </div>
                        <div className="text-[11px] text-slate-300">
                            Profile Completion:{" "}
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

                    {missingFields.length > 0 ? (
                        <>
                            <div className="mb-1 text-[11px] font-semibold text-amber-300">
                                Lacking ({missingFields.length}):
                            </div>
                            <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-200">
                                {missingFields.map((field) => (
                                    <li key={field}>{field}</li>
                                ))}
                            </ul>
                        </>
                    ) : (
                        <div className="text-[11px] font-semibold text-emerald-400">
                            Complete — No lacking information
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function TableSection() {
    const { leader } = useSelector((store) => store.human_resources);
    const subordinates = leader?.data?.subordinates ?? [];

    const columns = [
        { header: "Employee ID", accessor: "employee_id" },
        { header: "Profile Completion", accessor: "completion" },
        { header: "Fullname", accessor: "name" },
        { header: "Position", accessor: "position" },
        { header: "Department", accessor: "department" },
        { header: "Immediate Supervisor", accessor: "immediate_supervisor" },
        { header: "Next Level Manager", accessor: "second_level_manager" },
        { header: "Account", accessor: "account" },
    ];

    const groupedBySupervisor = useMemo(() => {
        const groups = subordinates.reduce((acc, res) => {
            const supInfo = res?.er_leader?.employee?.personal_information;
            const supervisorName =
                [supInfo?.first_name, supInfo?.last_name]
                    .filter(Boolean)
                    .join(" ") || "Unassigned Supervisor";

            const groupKey = res?.er_leader?.employee?.id ?? supervisorName;

            if (!acc[groupKey]) {
                acc[groupKey] = {
                    supervisorName,
                    rows: [],
                };
            }

            const fullName =
                [
                    res?.personal_information?.first_name,
                    res?.personal_information?.middle_name,
                    res?.personal_information?.last_name,
                ]
                    .filter(Boolean)
                    .join(" ") || "N/A";

            const { percent, missingFields } = getCompletionDetails(res);

            acc[groupKey].rows.push({
                ...res,
                employee_id: <>{res?.employee_id}</>,
                completion: (
                    <ProfileCompletionCell
                        employeeName={fullName}
                        percent={percent}
                        missingFields={missingFields}
                    />
                ),
                name: fullName,
                position: res?.position ?? "",
                department: res?.department?.name ?? "N/A",
                account: res?.account?.name ?? "N/A",
                immediate_supervisor: supervisorName,
                second_level_manager: [
                    res?.department_manager?.personal_information?.first_name,
                    res?.department_manager?.personal_information?.last_name,
                ]
                    .filter(Boolean)
                    .join(" "),
            });

            return acc;
        }, {});

        return Object.entries(groups);
    }, [subordinates]);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between border-b pb-2">
                <h2 className="text-lg font-bold">
                    Overall Total: {subordinates.length}
                </h2>
                <span className="text-sm text-gray-600">
                    Supervisors: {groupedBySupervisor.length}
                </span>
            </div>

            {groupedBySupervisor.map(([key, { supervisorName, rows }]) => (
                <div key={key} className="space-y-2">
                    <h3 className="text-base font-semibold">
                        Immediate Supervisor: {supervisorName} ({rows.length})
                    </h3>
                    <Table columns={columns} data={rows} />
                </div>
            ))}
        </div>
    );
}
