import React, { useState } from "react";
import { useSelector } from "react-redux";
import Table from "@/app/_components/table";
import EmployeeActionSection from "./employee-action-section";
import ShowEmployeeDetailsSection from "./show-employee-details-section";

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

export default function EmployeesTableSection({ loading }) {
    const { employees } = useSelector((store) => store.human_resources);

    const columns = [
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
            header: "Actions",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <EmployeeActionSection props_data={row} />
                </div>
            ),
        },
    ];

    return (
        <div className="w-full">
            <Table
                isloading={loading}
                columns={columns}
                data={employees?.data}
            />
        </div>
    );
}
