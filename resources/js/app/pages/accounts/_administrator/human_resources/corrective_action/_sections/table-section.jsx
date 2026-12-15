import React, { useState, useEffect, useCallback } from "react";
import { useSelector } from "react-redux";
import Table from "@/app/_components/table";
import { router } from "@inertiajs/react";
// import MenuSection from "./menu-section";

const STATUS_OPTIONS = [
    { label: "All Statuses", value: "" },
    { label: "PENDING", value: "PENDING" },
    {
        label: "PENDING EMPLOYEE EXPLANATION",
        value: "PENDING EMPLOYEE EXPLANATION",
    },
    { label: "PENDING FINAL SANCTION", value: "PENDING FINAL SANCTION" },
    {
        label: "PENDING EMPLOYEE COMMITMENT",
        value: "PENDING EMPLOYEE COMMITMENT",
    },
    { label: "COMPLETED", value: "COMPLETED" },
    { label: "DISMISSED", value: "DISMISSED" },
];

const STATUS_STYLES = {
    pending: "bg-amber-100 text-amber-800",
    "pending employee explanation": "bg-orange-100 text-orange-800",
    "pending final sanction": "bg-purple-100 text-purple-800",
    "pending employee commitment": "bg-blue-100 text-blue-800",
    completed: "bg-emerald-100 text-emerald-800",
    acknowledged: "bg-emerald-100 text-emerald-800",
    dismissed: "bg-rose-100 text-rose-800",
};

const getStatusBadgeClass = (status) => {
    const normalized = (status || "PENDING").trim().toLowerCase();
    return STATUS_STYLES[normalized] || "bg-slate-100 text-slate-700";
};

export default function TableSection({ isloading }) {
    const { corrective_actions } = useSelector(
        (store) => store.human_resources,
    );

    // Get search & status params from URL
    const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : "",
    );
    const search_terms = params.get("search")?.toLowerCase() || "";
    const urlStatus = params.get("status") || "";

    const [statusFilter, setStatusFilter] = useState(urlStatus);

    useEffect(() => {
        setStatusFilter(urlStatus);
    }, [urlStatus]);

    const updateQuery = useCallback((updates) => {
        if (typeof window === "undefined") return;

        const nextParams = Object.fromEntries(
            new URLSearchParams(window.location.search),
        );

        Object.entries(updates).forEach(([key, val]) => {
            if (val) {
                nextParams[key] = val;
            } else {
                delete nextParams[key];
            }
        });

        delete nextParams.page;

        router.get(window.location.pathname, nextParams, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }, []);

    const handleStatusChange = (e) => {
        const nextStatus = e.target.value;
        setStatusFilter(nextStatus);
        updateQuery({ status: nextStatus });
    };

    const statusHeaderContent = (
        <div
            className="flex flex-col gap-1.5"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
        >
            <span>STATUS</span>
            <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={handleStatusChange}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-normal normal-case text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
                {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value || "all"} value={opt.value}>
                        {opt.label}
                    </option>
                ))}
            </select>
        </div>
    );

    const columns = [
        { header: "CA ID", accessor: "ca_id" },
        { header: "DATE ISSUED", accessor: "date_issued" },
        { header: "EMPLOYEE NAME", accessor: "employee_name" },
        { header: "ACCOUNT", accessor: "account" },
        { header: "SUPERVISOR", accessor: "supervisor" },
        { header: "ACTION MATRIX", accessor: "action_matrix" },
        { header: statusHeaderContent, accessor: "status" },
        {
            header: "WORKFLOW TARGET ACTIONS",
            accessor: "workflow_target_actions",
        },
    ];

    // Extract array from corrective_actions (handles array directly or paginated object)
    const rawData = corrective_actions?.data || [];

    // Filter & Format Data
    const formattedCorrective_actions = rawData
        .filter((item) => {
            if (statusFilter) {
                const itemStatus = (item?.status || "PENDING")
                    .trim()
                    .toLowerCase();
                if (itemStatus !== statusFilter.trim().toLowerCase()) {
                    return false;
                }
            }

            if (!search_terms) return true;

            const personal = item?.personal_information;
            const empName =
                `${personal?.first_name || item?.first_name || ""} ${personal?.last_name || item?.last_name || ""}`.toLowerCase();
            const supName =
                `${item?.er_leader?.name || item?.supervisor_first_name || ""} ${item?.supervisor_last_name || ""}`.toLowerCase();
            const caId = String(item?.ca_id || item?.id || "").toLowerCase();
            const account = (item?.employee?.account?.name || "").toLowerCase();

            return (
                empName.includes(search_terms) ||
                supName.includes(search_terms) ||
                caId.includes(search_terms) ||
                account.includes(search_terms)
            );
        })
        .map((item) => {
            // Employee details fallback
            const personal = item?.personal_information;
            const firstName = personal?.first_name || item?.first_name || "";
            const lastName = personal?.last_name || item?.last_name || "";
            const empFullName =
                [firstName, lastName].filter(Boolean).join(" ") || "N/A";
            const employeeEmail =
                item?.eogs_email || item?.employee_email || "";

            // Supervisor details fallback
            const leader = item?.er_leader?.employee || item?.er_leader;
            const leaderInfo = leader?.personal_information;
            const supervisorName = leaderInfo
                ? `${leaderInfo.first_name || ""} ${leaderInfo.last_name || ""}`.trim()
                : item?.er_leader?.name ||
                  [item?.supervisor_first_name, item?.supervisor_last_name]
                      .filter(Boolean)
                      .join(" ") ||
                  "N/A";
            const supervisorEmail =
                leader?.eogs_email || item?.supervisor_email || "";

            // Date Issued fallback (date_issued or date_of_session or created_at)
            const dateIssuedRaw =
                item?.date_issued || item?.date_of_session || item?.created_at;
            const dateIssued = dateIssuedRaw
                ? new Date(dateIssuedRaw).toLocaleDateString()
                : "N/A";

            const isSigned = (val) => val === true || val === 1 || val === "1";

            const getPendingSignatories = (item) => {
                // Check if it's in the sanction signing phase
                const isSanctionPhase = Boolean(item?.final_sanction);

                const pending = [];

                if (!isSanctionPhase) {
                    if (!isSigned(item?.is_employee_acknowledge))
                        pending.push("Employee");
                    if (!isSigned(item?.is_supervisor_acknowledge))
                        pending.push("Supervisor");
                    if (!isSigned(item?.is_manager_acknowledge))
                        pending.push("Manager");
                    if (!isSigned(item?.is_hr_acknowledge)) pending.push("HR");
                } else {
                    if (!isSigned(item?.is_supervisor_sanction_acknowledge))
                        pending.push("Supervisor (Sanction)");
                    if (!isSigned(item?.is_manager_sanction_acknowledge))
                        pending.push("Manager (Sanction)");
                    if (!isSigned(item?.is_hr_sanction_acknowledge))
                        pending.push("HR (Sanction)");
                }

                return pending;
            };
            const pendingSignatories = getPendingSignatories(item);
            return {
                id: item?.id,
                ca_id: (
                    <span className="font-semibold text-slate-700">
                        {item?.ca_id || item?.id || "N/A"}
                    </span>
                ),
                date_issued: (
                    <span className="text-sm text-slate-700">{dateIssued}</span>
                ),
                employee_name: (
                    <div>
                        <div className="font-semibold text-slate-800">
                            {empFullName}
                        </div>
                        {employeeEmail && (
                            <div className="text-xs text-slate-500">
                                {employeeEmail}
                            </div>
                        )}
                    </div>
                ),
                account: (
                    <span className="font-medium text-slate-700">
                        {item?.employee?.account?.name ?? "N/A"}
                    </span>
                ),
                supervisor: (
                    <div>
                        <div className="font-medium text-slate-700">
                            {supervisorName}
                        </div>
                        {supervisorEmail && (
                            <div className="text-xs text-slate-500">
                                {supervisorEmail}
                            </div>
                        )}
                    </div>
                ),
                action_matrix: (
                    <span className="text-sm text-slate-700 font-medium">
                        {item?.final_sanction || "N/A"}
                    </span>
                ),
                status: (
                    <div className="flex flex-col items-start gap-1">
                        <span
                            className={`inline-block px-2.5 py-1 text-xs font-bold rounded-full ${
                                item?.status === "ACKNOWLEDGED" ||
                                item?.status === "COMPLETED"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : item?.status === "PENDING"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-slate-100 text-slate-700"
                            }`}
                        >
                            {item?.status || "PENDING"}
                        </span>

                        {pendingSignatories.length > 0 ? (
                            <span className="text-[11px] text-amber-700 font-medium">
                                Pending: {pendingSignatories.join(", ")}
                            </span>
                        ) : (
                            <span className="text-[11px] text-emerald-700 font-medium">
                                All Signed
                            </span>
                        )}
                    </div>
                ),
                workflow_target_actions: (
                    <div className="flex items-center gap-2">
                        <a
                            target="_blank"
                            rel="noopener noreferrer"
                            href={`/human-resources/corrective-actions/${item.id}/acknowledge`}
                        >
                            {item?.workflow_target_actions ||
                                item?.task_name || (
                                    <span className="text-slate-500 text-xs">
                                        View
                                    </span>
                                )}
                        </a>
                        {/* If you have action buttons or a menu dropdown: */}
                        {/* <MenuSection props_data={item} /> */}
                    </div>
                ),
            };
        });

    return (
        <div className="w-full">
            <Table
                isloading={isloading}
                columns={columns}
                data={formattedCorrective_actions}
            />
        </div>
    );
}
