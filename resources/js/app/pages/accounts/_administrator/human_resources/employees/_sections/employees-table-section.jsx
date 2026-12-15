import React, { useState } from "react";
import { useSelector } from "react-redux";
import Table from "@/app/_components/table";
import EmployeeActionSection from "./employee-action-section";
import ShowEmployeeDetailsSection from "./show-employee-details-section";
import TransferSupervisorSection from "./transfer-supervisor-section";

const getSupervisorName = (sup) => {
    if (!sup) return "N/A";
    if (typeof sup === "string") return sup;

    const info =
        sup?.leader?.user?.personal_information ||
        sup?.personal_information ||
        sup?.user?.personal_information ||
        sup?.er_leader?.personal_information ||
        sup?.department_manager?.personal_information;

    const fullName = [info?.first_name, info?.last_name]
        .filter(Boolean)
        .join(" ")
        .trim();

    return (
        fullName ||
        sup?.leader?.user?.name ||
        sup?.user?.name ||
        sup?.name ||
        "N/A"
    );
};

const getCompletionDetails = (res) => {
    if (!res) return { percent: 0, missingFields: [] };

    const fieldChecks = [
        { label: "Employee ID", value: res?.employee_id },
        { label: "Department", value: res?.department_id },
        { label: "Site", value: res?.site_id },
        { label: "Location", value: res?.location_id },
        { label: "Account", value: res?.account_id },
        { label: "Position", value: res?.position },
        { label: "EOGS Email", value: res?.eogs_email },
        { label: "First Name", value: res?.personal_information?.first_name },
        { label: "Last Name", value: res?.personal_information?.last_name },
        { label: "Contact Number", value: res?.personal_information?.contact },
        {
            label: "Immediate Supervisor",
            value: res?.reporting_to?.er_leader_id || res?.reporting_to?.id,
        },
        {
            label: "Second Level",
            value: res?.department_manager?.second_level_manager?.id,
        },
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

export default function EmployeesTableSection({ loading }) {
    const { employees } = useSelector((store) => store.human_resources);
    const [selectedIds, setSelectedIds] = useState([]);

    const rows = employees?.data || [];
    const allSelected =
        rows.length > 0 && rows.every((row) => selectedIds.includes(row.id));

    const toggleSelectAll = () => {
        if (allSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(rows.map((row) => row.id));
        }
    };

    const toggleSelectRow = (id) => {
        setSelectedIds((prev) =>
            prev.includes(id)
                ? prev.filter((item) => item !== id)
                : [...prev, id],
        );
    };

    const columns = [
        {
            header: (
                <input
                    type="checkbox"
                    aria-label="Select all employees"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
            ),
            accessor: "select",
            render: (row) => (
                <input
                    type="checkbox"
                    aria-label={`Select employee ${row?.employee_id}`}
                    checked={selectedIds.includes(row.id)}
                    onChange={() => toggleSelectRow(row.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
            ),
        },
        {
            header: "ID",
            accessor: "employee_id",
            render: (row) => (
                <ShowEmployeeDetailsSection
                    props_data={row}
                    trigger={
                        <button className="font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer transition-colors">
                            #{row?.employee_id}
                        </button>
                    }
                />
            ),
        },
        {
            header: "Profile Completion",
            render: (row) => {
                const { percent, missingFields } = getCompletionDetails(row);
                const employeeName =
                    [
                        row?.personal_information?.first_name,
                        row?.personal_information?.middle_name,
                        row?.personal_information?.last_name,
                    ]
                        .filter(Boolean)
                        .join(" ")
                        .trim() ||
                    row?.user?.name ||
                    `Employee #${row?.employee_id || row?.id}`;

                return (
                    <ProfileCompletionCell
                        employeeName={employeeName}
                        percent={percent}
                        missingFields={missingFields}
                    />
                );
            },
        },
        {
            header: "Fullname",
            render: (row) =>
                `${row?.personal_information?.first_name || ""} ${row?.personal_information?.middle_name ?? ""} ${row?.personal_information?.last_name || ""}`.trim(),
        },
        {
            header: "Email",
            render: (row) => (
                <span
                    title={row?.user?.email || row?.eogs_email}
                    className="truncate max-w-[180px] block"
                >
                    {row?.user?.email || row?.eogs_email}
                </span>
            ),
        },
        {
            header: "Department",
            render: (row) => row?.department?.name,
        },
        {
            header: "Account",
            render: (row) =>
                row?.account?.name || row?.account?.description || row?.account,
        },
        {
            header: "Site",
            render: (row) => row?.location?.name,
        },
        {
            header: "Immediate Supervisor",
            render: (row) => (
                <span className="text-slate-700 font-medium">
                    {getSupervisorName(row?.reporting_to)}
                </span>
            ),
        },
        {
            header: "Second Level",
            render: (row) => (
                <span className="text-slate-700 font-medium">
                    {getSupervisorName(
                        row?.department_manager?.second_level_manager,
                    )}
                </span>
            ),
        },
        {
            header: "Actions",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <EmployeeActionSection props_data={row} />
                </div>
            ),
        },
    ];

    return (
        <div className="w-full space-y-3">
            {selectedIds.length > 0 && (
                <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5">
                    <span className="text-sm font-medium text-blue-800">
                        {selectedIds.length} employee
                        {selectedIds.length > 1 ? "s" : ""} selected
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setSelectedIds([])}
                            className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-blue-100 transition-colors cursor-pointer"
                        >
                            Clear
                        </button>
                        <TransferSupervisorSection
                            selectedIds={selectedIds}
                            rows={rows}
                        />
                    </div>
                </div>
            )}

            <Table isloading={loading} columns={columns} data={rows} />
        </div>
    );
}
