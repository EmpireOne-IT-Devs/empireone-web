import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSelector } from "react-redux";
import Table from "@/app/_components/table";
import { router } from "@inertiajs/react";

const DECISION_STYLES = {
    regularized: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
    pending: "bg-amber-100 text-amber-800 ring-1 ring-amber-200",
    extended: "bg-blue-100 text-blue-800 ring-1 ring-blue-200",
    "non-regularized": "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
};

const DECISION_OPTIONS = [
    { label: "All Decisions", value: "" },
    { label: "Regularized", value: "Regularize" },
    { label: "Non-Regularized", value: "None-Regularize" },
    { label: "Extended", value: "Extend" },
];

const normalizeDecision = (decision) =>
    (decision || "pending").trim().toLowerCase().replace(/_/g, "-");

const getDecisionBadgeClass = (decision) =>
    DECISION_STYLES[normalizeDecision(decision)] ||
    "bg-slate-100 text-slate-800 ring-1 ring-slate-200";

const ApprovalPill = ({ label, approved, urgent = false, title }) => {
    const styleClass = approved
        ? "bg-emerald-100 text-emerald-800 ring-emerald-200"
        : urgent
          ? "bg-red-100 text-red-700 ring-red-400 animate-pulse"
          : "bg-slate-100 text-slate-500 ring-slate-200";

    return (
        <span
            title={title}
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full ring-1 ${styleClass}`}
        >
            {!approved && urgent ? (
                <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-600" />
                </span>
            ) : (
                <span
                    className={`h-1.5 w-1.5 rounded-full ${
                        approved ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                />
            )}
            {label}
        </span>
    );
};

export default function TableSection({ isloading }) {
    // Adjust slice/key name to match your Redux store
    const { evaluations } = useSelector((store) => store.human_resources);

    const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : "",
    );
    const urlSearch = params.get("search") || "";
    const urlDecision = params.get("decision") || "";
    const search_terms = urlSearch.toLowerCase();

    const [searchInput, setSearchInput] = useState(urlSearch);
    const [decisionFilter, setDecisionFilter] = useState(urlDecision);
    const isMounted = useRef(false);

    useEffect(() => {
        setSearchInput(urlSearch);
    }, [urlSearch]);

    useEffect(() => {
        setDecisionFilter(urlDecision);
    }, [urlDecision]);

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

    useEffect(() => {
        if (!isMounted.current) {
            isMounted.current = true;
            return;
        }

        const timer = setTimeout(() => {
            updateQuery({ search: searchInput.trim() });
        }, 800);

        return () => clearTimeout(timer);
    }, [searchInput, updateQuery]);

    const handleDecisionChange = (e) => {
        const nextDecision = e.target.value;
        setDecisionFilter(nextDecision);
        updateQuery({ decision: nextDecision });
    };

    const employeeHeaderContent = (
        <div
            className="flex flex-col gap-1.5"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
        >
            <span>Employee Name</span>
            <input
                type="text"
                aria-label="Search employee"
                placeholder="Search employee..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-40 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-normal normal-case text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
        </div>
    );

    const decisionHeaderContent = (
        <div
            className="flex flex-col gap-1.5"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
        >
            <span>Decision</span>
            <select
                aria-label="Filter by decision"
                value={decisionFilter}
                onChange={handleDecisionChange}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-normal normal-case text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
                {DECISION_OPTIONS.map((opt) => (
                    <option key={opt.value || "all"} value={opt.value}>
                        {opt.label}
                    </option>
                ))}
            </select>
        </div>
    );

    const columns = [
        { header: "ID", accessor: "id" },
        {
            header: employeeHeaderContent,
            accessor: "employee_name",
        },
        { header: "Evaluation Type", accessor: "evaluation_type" },
        { header: "Average Score", accessor: "average_score" },
        { header: "Leadership", accessor: "leadership" },
        { header: "Approvals", accessor: "approvals" },
        {
            header: decisionHeaderContent,
            accessor: "decision",
        },
        { header: "Action", accessor: "action" },
    ];

    const rawData = Array.isArray(evaluations?.data)
        ? evaluations.data
        : Array.isArray(evaluations?.data?.data)
          ? evaluations.data.data
          : Array.isArray(evaluations)
            ? evaluations
            : [];

    const formattedEvaluations = rawData
        .filter((item) => {
            if (decisionFilter) {
                if (
                    normalizeDecision(item?.decision) !==
                    normalizeDecision(decisionFilter)
                ) {
                    return false;
                }
            }

            if (!search_terms) return true;
            const empName = (item?.name || "").toLowerCase();
            const empId = String(item?.employee_id || "").toLowerCase();
            const position = (item?.position || "").toLowerCase();
            const supName = (item?.supervisor_name || "").toLowerCase();
            const mgrName = (item?.manager_name || "").toLowerCase();
            const evalType = (item?.evaluation_type || "").toLowerCase();

            return (
                empName.includes(search_terms) ||
                empId.includes(search_terms) ||
                position.includes(search_terms) ||
                supName.includes(search_terms) ||
                mgrName.includes(search_terms) ||
                evalType.includes(search_terms)
            );
        })
        .map((item) => {
            const isThirdMonth =
                String(item?.evaluation_type || "")
                    .trim()
                    .toLowerCase() === "3rd month";
            const isHrApproved = Boolean(item?.is_hr_approved);
            const needsHrAck = !isThirdMonth && !isHrApproved;
            const hrFullName =
                [item?.hr_first_name, item?.hr_last_name]
                    .filter(Boolean)
                    .join(" ") || "N/A";
            const decisionText = item?.decision || "PENDING";

            return {
                id: item?.id,
                employee_name: (
                    <div>
                        <div className="font-semibold text-slate-800">
                            {item?.name || "N/A"}
                        </div>
                        <div className="text-xs text-slate-500">
                            {item?.position || "N/A"}
                        </div>
                        <div className="text-xs text-slate-400">
                            ID: {item?.employee_id || "N/A"}
                        </div>
                    </div>
                ),
                evaluation_type: (
                    <div className="font-medium text-slate-700 capitalize">
                        {item?.evaluation_type || "N/A"}
                    </div>
                ),
                average_score: (
                    <div className="font-bold text-sky-700">
                        {item?.average_score !== null &&
                        item?.average_score !== undefined
                            ? Number(item.average_score).toFixed(2)
                            : "N/A"}
                    </div>
                ),
                leadership: (
                    <div className="text-xs space-y-0.5">
                        <div className="font-medium text-slate-700">
                            Sup: {item?.supervisor_name || "N/A"}
                        </div>
                        <div className="text-slate-500">
                            Mgr: {item?.manager_name || "N/A"}
                        </div>
                        <div className="text-slate-400">HR: {hrFullName}</div>
                    </div>
                ),
                approvals: (
                    <div className="flex flex-wrap gap-1">
                        <ApprovalPill
                            label="Sup"
                            approved={Boolean(item?.is_supervisor_approved)}
                            title={`Supervisor: ${item?.supervisor_name || "N/A"}`}
                        />
                        <ApprovalPill
                            label="Mgr"
                            approved={Boolean(item?.is_manager_approved)}
                            title={`Manager: ${item?.manager_name || "N/A"}`}
                        />
                        {!isThirdMonth && (
                            <ApprovalPill
                                label="HR"
                                approved={isHrApproved}
                                urgent={needsHrAck}
                                title={
                                    needsHrAck
                                        ? `Awaiting HR acknowledgement: ${hrFullName}`
                                        : `HR: ${hrFullName}`
                                }
                            />
                        )}
                    </div>
                ),
                decision: (
                    <span
                        className={`inline-block px-2.5 py-1 text-xs font-bold rounded-full ${getDecisionBadgeClass(
                            decisionText,
                        )}`}
                    >
                        {decisionText}
                    </span>
                ),
                action: (
                    <a
                        href={`/human-resources/evaluation/${item.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline font-medium"
                    >
                        View
                    </a>
                ),
            };
        });

    return (
        <div className="w-full">
            <Table
                isloading={isloading}
                columns={columns}
                data={formattedEvaluations}
            />
        </div>
    );
}
