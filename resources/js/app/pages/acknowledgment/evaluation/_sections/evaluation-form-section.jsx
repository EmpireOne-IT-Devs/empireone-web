import { get_performance_evaluation_by_id_thunk } from "@/app/redux/employee-relation-thunk";
import store from "@/app/store/store";
import { Link } from "@inertiajs/react";
import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";

const MAX_SCORE = 4; // Adjust if your rating scale ceiling differs
const PASS_THRESHOLD = 2.5; // Matches your controller condition (update to 3.0 if needed)

const DECISION_OPTIONS = [
    { value: "Regularize", label: "Regularize" },
    { value: "Extend-Probation", label: "Extend-Probation" },
    { value: "None-Regularize", label: "None-Regularize" },
];

const PRINT_STYLES = `
@page {
    size: A4 portrait;
    margin: 12mm;
}

@media print {
    html,
    body {
        background: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
    }

    * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
    }
}
`;

function formatTitle(text) {
    return String(text)
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatSentence(text) {
    const cleaned = String(text).replace(/[_-]+/g, " ").trim();
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function formatDate(value) {
    if (!value) return "N/A";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString("en-PH", {
        year: "numeric",
        month: "long",
        day: "numeric",
    });
}

function formatDateTime(value) {
    if (!value) return "N/A";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleString("en-PH", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

function getScoreBadgeClass(score, maxScore = MAX_SCORE) {
    if (score >= 3.5) return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (score >= PASS_THRESHOLD) return "bg-blue-50 text-blue-700 border-blue-200";
    if (score >= maxScore * 0.5) return "bg-amber-50 text-amber-800 border-amber-200";
    return "bg-rose-50 text-rose-700 border-rose-200";
}

function CheckIcon({ className = "h-3.5 w-3.5" }) {
    return (
        <svg
            className={className}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
            />
        </svg>
    );
}

function ChevronIcon({ open }) {
    return (
        <svg
            className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 9l-7 7-7-7"
            />
        </svg>
    );
}

export default function EvaluationFormSection() {
    const { evaluation } = useSelector((state) => state.human_resources);

    const [overrides, setOverrides] = useState({});
    const [expanded, setExpanded] = useState({});
    const [decision, setDecision] = useState("");
    const [remarks, setRemarks] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [confirmAction, setConfirmAction] = useState(null); // 'approve' | 'return' | null
    const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: string }

    // Sync local form/accordion state whenever Redux loads a record
    useEffect(() => {
        if (!evaluation?.id) return;
        setOverrides({});
        setDecision(evaluation.decision || "");
        const allKeys = Object.keys(evaluation.scores || {});
        const initialOpen = {};
        allKeys.forEach((key) => {
            initialOpen[key] = true;
        });
        setExpanded(initialOpen);
    }, [evaluation]);

    // Close confirmation modal on Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && confirmAction && !submitting) {
                setConfirmAction(null);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [confirmAction, submitting]);

    const data = useMemo(
        () => ({ ...(evaluation || {}), ...overrides }),
        [evaluation, overrides],
    );

    const isFifthMonth =
        String(data.evaluation_type || "")
            .trim()
            .toLowerCase() === "5th month";
    const showHrStep =
        isFifthMonth || Boolean(data.hr_email) || Boolean(data.is_hr_approved);

    const normalizedStatus = String(data.status || "").trim().toLowerCase();
    const isPassed = normalizedStatus === "passed";
    const isFailed = normalizedStatus === "failed";

    const avgScore = Number(data.average_score || 0);
    const hrName = [data.hr_first_name, data.hr_last_name]
        .filter(Boolean)
        .join(" ");

    const categories = useMemo(() => {
        const entries = Object.entries(data.scores || {});
        return entries.map(([name, items]) => {
            if (items && typeof items === "object" && !Array.isArray(items)) {
                const subItems = Object.entries(items).map(([k, v]) => ({
                    key: k,
                    label: formatSentence(k),
                    score: Number.isFinite(Number(v)) ? Number(v) : null,
                    raw: v,
                }));
                const numeric = subItems
                    .filter((s) => s.score !== null)
                    .map((s) => s.score);
                const avg = numeric.length
                    ? numeric.reduce((a, b) => a + b, 0) / numeric.length
                    : null;
                return {
                    name,
                    title: formatTitle(name),
                    subItems,
                    avg,
                    isNested: true,
                };
            }
            return {
                name,
                title: formatTitle(name),
                subItems: [],
                avg: Number.isFinite(Number(items)) ? Number(items) : null,
                isNested: false,
            };
        });
    }, [data.scores]);

    const currentStage = useMemo(() => {
        if (!data.is_supervisor_approved) return "supervisor";
        if (!data.is_manager_approved) return "manager";
        if (showHrStep && !data.is_hr_approved) return "hr";
        return "completed";
    }, [
        data.is_supervisor_approved,
        data.is_manager_approved,
        data.is_hr_approved,
        showHrStep,
    ]);

    const allExpanded =
        categories.length > 0 && categories.every((c) => expanded[c.name]);

    const toggleAll = () => {
        if (allExpanded) {
            setExpanded({});
        } else {
            const next = {};
            categories.forEach((c) => {
                next[c.name] = true;
            });
            setExpanded(next);
        }
    };

    const toggleCategory = (name) => {
        setExpanded((prev) => ({ ...prev, [name]: !prev[name] }));
    };

    const openActionModal = (action) => {
        setFeedback(null);
        if (action === "approve" && currentStage === "manager" && !decision) {
            setFeedback({
                type: "error",
                message:
                    "Please select a recommendation / decision before approving.",
            });
            return;
        }
        if (action === "return" && !remarks.trim()) {
            setFeedback({
                type: "error",
                message:
                    "Please provide remarks explaining why this evaluation is being returned.",
            });
            return;
        }
        setConfirmAction(action);
    };

    const handleConfirmSubmit = async () => {
        setSubmitting(true);
        setFeedback(null);

        try {
            // TODO: Replace with your real Redux thunk / API call, e.g.:
            // await store.dispatch(review_performance_evaluation_thunk({
            //     id: data.id,
            //     action: confirmAction,
            //     stage: currentStage,
            //     decision,
            //     remarks,
            // })).unwrap();
            // await store.dispatch(get_performance_evaluation_by_id_thunk(data.id));
            await new Promise((resolve) => setTimeout(resolve, 600));

            if (confirmAction === "approve") {
                setOverrides((prev) => ({
                    ...prev,
                    decision: decision || data.decision,
                    is_manager_approved:
                        currentStage === "manager"
                            ? true
                            : data.is_manager_approved,
                    is_hr_approved:
                        currentStage === "hr" ? true : data.is_hr_approved,
                }));
                setFeedback({
                    type: "success",
                    message:
                        currentStage === "manager"
                            ? "Evaluation approved by Manager and routed for the next step."
                            : "Evaluation approved by HR and marked complete.",
                });
            } else {
                setOverrides((prev) => ({
                    ...prev,
                    is_supervisor_approved:
                        currentStage === "manager"
                            ? false
                            : data.is_supervisor_approved,
                    is_manager_approved:
                        currentStage === "hr"
                            ? false
                            : data.is_manager_approved,
                }));
                setFeedback({
                    type: "success",
                    message: "Evaluation returned with remarks for revision.",
                });
            }
            setRemarks("");
        } catch {
            setFeedback({
                type: "error",
                message:
                    "Something went wrong while submitting your action. Please try again.",
            });
        } finally {
            setSubmitting(false);
            setConfirmAction(null);
        }
    };

    const activeDecision = decision || data.decision || "";
    const statusPillClass = isPassed
        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
        : isFailed
          ? "border-amber-300 bg-amber-50 text-amber-800"
          : "border-slate-300 bg-slate-50 text-slate-700";

    const statusBadgeText = isPassed
        ? `Passed — Meets Expectations (${avgScore.toFixed(2)})`
        : isFailed
          ? `Below Expectations — Action Required (${avgScore.toFixed(2)})`
          : `Pending Review (${avgScore.toFixed(2)})`;

    const approvers = [
        {
            role: "HR Representative",
            name: hrName || "Unassigned",
            approved: Boolean(data.is_hr_approved),
            signature: data.hr_signature || null,
        },
        {
            role: "Immediate Supervisor",
            name: data.supervisor_name || "Unassigned",
            approved: Boolean(data.is_supervisor_approved),
            signature: data.supervisor_signature || null,
        },
        {
            role: "Next Level Manager",
            name: data.manager_name || "Unassigned",
            approved: Boolean(data.is_manager_approved),
            signature: data.manager_signature || null,
        },
    ];

    return (
        <>
            <style>{PRINT_STYLES}</style>

            <div className="min-h-screen bg-slate-100 px-3 py-6 text-slate-900 sm:px-6 print:min-h-0 print:bg-white print:p-0">
                {/* Non-printing Action Toolbar */}
                <div className="mx-auto mb-4 flex max-w-[820px] flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm print:hidden">
                    <div className="flex flex-wrap items-center gap-3">
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-slate-900"
                        >
                            <svg
                                className="h-3.5 w-3.5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={2}
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M15 19l-7-7 7-7"
                                />
                            </svg>
                            Back
                        </Link>
                        <span className="h-4 w-px bg-slate-200" />
                        <span className="text-xs font-bold text-slate-800">
                            Evaluation #{data.id}
                        </span>
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                currentStage === "completed"
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-blue-100 text-blue-700"
                            }`}
                        >
                            {currentStage === "completed"
                                ? "Completed"
                                : `${currentStage} Stage`}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            <svg
                                className="h-3.5 w-3.5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={2}
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6v-8z"
                                />
                            </svg>
                            Print
                        </button>
                    </div>
                </div>

                {/* Feedback Banner */}
                {feedback && (
                    <div
                        role="status"
                        className={`mx-auto mb-4 flex max-w-[820px] items-start justify-between rounded-xl border px-4 py-3 text-xs font-medium print:hidden ${
                            feedback.type === "success"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-rose-200 bg-rose-50 text-rose-800"
                        }`}
                    >
                        <span>{feedback.message}</span>
                        <button
                            type="button"
                            onClick={() => setFeedback(null)}
                            className="ml-4 underline opacity-80 hover:opacity-100"
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {/* Formal Document Sheet */}
                <article className="mx-auto max-w-[820px] bg-white px-6 py-8 text-slate-900 shadow-sm ring-1 ring-slate-200 sm:px-10 sm:py-10 print:max-w-none print:px-0 print:py-0 print:shadow-none print:ring-0">
                    {/* Centered Underlined Title */}
                    <div className="mb-6 text-center">
                        <h1 className="inline-block border-b-2 border-slate-900 px-3 pb-1 text-lg font-bold uppercase tracking-[0.14em] text-slate-900">
                            Performance Evaluation
                        </h1>
                    </div>

                    {/* 2x4 Bordered Metadata Grid */}
                    <table className="mb-4 w-full border-collapse border-[1.5px] border-slate-900 text-left">
                        <tbody>
                            <tr className="border-b border-slate-900">
                                <td className="w-1/4 border-r border-slate-900 px-2.5 py-2 align-top">
                                    <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600">
                                        Employee Name:
                                    </div>
                                    <div className="mt-0.5 text-xs font-bold text-slate-900">
                                        {data.name || "N/A"}
                                    </div>
                                </td>
                                <td className="w-1/4 border-r border-slate-900 px-2.5 py-2 align-top">
                                    <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600">
                                        ID Number:
                                    </div>
                                    <div className="mt-0.5 text-xs font-bold text-slate-900">
                                        {data.employee_id || "N/A"}
                                    </div>
                                </td>
                                <td className="w-1/4 border-r border-slate-900 px-2.5 py-2 align-top">
                                    <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600">
                                        Name of Immediate Sup.:
                                    </div>
                                    <div className="mt-0.5 text-xs font-bold text-slate-900">
                                        {data.supervisor_name || "N/A"}
                                    </div>
                                </td>
                                <td className="w-1/4 px-2.5 py-2 align-top">
                                    <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600">
                                        Date &amp; Time Prepared:
                                    </div>
                                    <div className="mt-0.5 text-xs font-bold text-slate-900">
                                        {formatDateTime(
                                            data.updated_at || data.created_at,
                                        )}
                                    </div>
                                </td>
                            </tr>
                            <tr>
                                <td className="border-r border-slate-900 px-2.5 py-2 align-top">
                                    <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600">
                                        Position:
                                    </div>
                                    <div className="mt-0.5 text-xs font-bold text-slate-900">
                                        {data.position || "N/A"}
                                    </div>
                                </td>
                                <td className="border-r border-slate-900 px-2.5 py-2 align-top">
                                    <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600">
                                        Evaluation Period:
                                    </div>
                                    <div className="mt-0.5 text-xs font-bold text-slate-900">
                                        {data.evaluation_period || "N/A"}
                                    </div>
                                </td>
                                <td className="border-r border-slate-900 px-2.5 py-2 align-top">
                                    <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600">
                                        Name of Next Level Manager:
                                    </div>
                                    <div className="mt-0.5 text-xs font-bold text-slate-900">
                                        {data.manager_name || "N/A"}
                                    </div>
                                </td>
                                <td className="px-2.5 py-2 align-top">
                                    <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600">
                                        Evaluation Type:
                                    </div>
                                    <div className="mt-0.5 text-xs font-bold text-slate-900">
                                        {data.evaluation_type || "N/A"}
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    {/* First Italic Notice Line */}
                    <p className="mb-3 text-[11px] italic text-slate-700">
                        This{" "}
                        <strong className="font-bold not-italic text-slate-900">
                            PERFORMANCE EVALUATION
                        </strong>{" "}
                        summarizes the employee&apos;s rated competencies and
                        standing for management and HR review below:
                    </p>

                    {/* Evaluation Summary Box */}
                    <section className="mb-4 border-[1.5px] border-slate-900 p-4 break-inside-avoid">
                        <div className="mb-3 text-xs font-bold text-slate-900">
                            Evaluation Category:{" "}
                            <span className="font-normal text-slate-800">
                                {data.evaluation_type || "Performance Review"}
                                {isFifthMonth ? " (HR CC'd)" : ""}
                            </span>
                        </div>

                        <div className="rounded-md border border-slate-200 p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                        Overall Rating
                                    </span>
                                    <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                                        Passing: {PASS_THRESHOLD.toFixed(2)} /{" "}
                                        {MAX_SCORE.toFixed(2)}
                                    </span>
                                </div>

                                <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusPillClass}`}
                                >
                                    {statusBadgeText}
                                </span>
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
                                <div>
                                    <div className="text-base font-bold text-slate-900">
                                        {avgScore.toFixed(2)}{" "}
                                        <span className="text-xs font-normal text-slate-500">
                                            / {MAX_SCORE.toFixed(2)}
                                        </span>
                                    </div>
                                    <div className="mt-0.5 text-[11px] text-slate-500">
                                        {data.evaluation_period
                                            ? `Period: ${data.evaluation_period}`
                                            : `Status: ${data.status || "Pending"}`}
                                    </div>
                                </div>

                                {activeDecision && (
                                    <div className="text-right text-[11px] text-slate-600">
                                        <span className="font-semibold text-slate-800">
                                            Decision:
                                        </span>{" "}
                                        {activeDecision}
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Second Italic Notice Line */}
                    <p className="mb-3 text-[11px] italic text-slate-700">
                        Detailed ratings for each competency and criterion
                        evaluated are listed below. Scores of{" "}
                        {PASS_THRESHOLD.toFixed(2)} and above meet company
                        expectations.
                    </p>

                    {/* Large Bordered Details / Breakdown Box */}
                    <section className="mb-4 border-[1.5px] border-slate-900 p-4 sm:p-5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                            <div className="text-xs text-slate-900">
                                <strong>Date Started:</strong>{" "}
                                {formatDate(data.started_at)}
                            </div>

                            {categories.length > 0 && (
                                <button
                                    type="button"
                                    onClick={toggleAll}
                                    className="rounded border border-slate-300 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700 transition hover:bg-slate-100 print:hidden"
                                >
                                    {allExpanded
                                        ? "Collapse All"
                                        : "Expand All"}
                                </button>
                            )}
                        </div>

                        <div className="space-y-3">
                            {categories.map((cat) => {
                                const isOpen = Boolean(expanded[cat.name]);

                                if (!cat.isNested) {
                                    return (
                                        <div
                                            key={cat.name}
                                            className="flex items-center justify-between border-b border-slate-100 py-1.5 text-xs break-inside-avoid"
                                        >
                                            <span className="font-semibold text-slate-900">
                                                {cat.title}
                                            </span>
                                            <span
                                                className={`rounded border px-2 py-0.5 text-[10px] font-bold tabular-nums ${getScoreBadgeClass(
                                                    cat.avg ?? 0,
                                                    MAX_SCORE,
                                                )}`}
                                            >
                                                {cat.avg !== null
                                                    ? cat.avg.toFixed(2)
                                                    : "-"}
                                            </span>
                                        </div>
                                    );
                                }

                                return (
                                    <div
                                        key={cat.name}
                                        className="border border-slate-200 break-inside-avoid"
                                    >
                                        <button
                                            type="button"
                                            aria-expanded={isOpen}
                                            onClick={() =>
                                                toggleCategory(cat.name)
                                            }
                                            className="flex w-full items-center justify-between gap-3 bg-slate-50 px-3 py-2 text-left transition hover:bg-slate-100"
                                        >
                                            <div className="flex items-center gap-2">
                                                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-900">
                                                    {cat.title}
                                                </span>
                                                <span className="text-[10px] text-slate-500">
                                                    ({cat.subItems.length}{" "}
                                                    {cat.subItems.length === 1
                                                        ? "criterion"
                                                        : "criteria"}
                                                    )
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2.5">
                                                {cat.avg !== null && (
                                                    <span className="text-[11px] font-bold tabular-nums text-slate-900">
                                                        Avg:{" "}
                                                        {cat.avg.toFixed(2)}
                                                    </span>
                                                )}
                                                <span className="print:hidden">
                                                    <ChevronIcon
                                                        open={isOpen}
                                                    />
                                                </span>
                                            </div>
                                        </button>

                                        {/* Always renders on print even if collapsed on screen */}
                                        <ul
                                            className={`divide-y divide-slate-100 border-t border-slate-200 bg-white ${
                                                isOpen
                                                    ? "block"
                                                    : "hidden print:block"
                                            }`}
                                        >
                                            {cat.subItems.map((item) => (
                                                <li
                                                    key={item.key}
                                                    className="flex items-center justify-between gap-4 px-3.5 py-1.5 text-[11px]"
                                                >
                                                    <span className="leading-snug text-slate-700">
                                                        {item.label}
                                                    </span>
                                                    {item.score !== null ? (
                                                        <span
                                                            className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-bold tabular-nums ${getScoreBadgeClass(
                                                                item.score,
                                                                MAX_SCORE,
                                                            )}`}
                                                        >
                                                            {item.score.toFixed(
                                                                2,
                                                            )}
                                                        </span>
                                                    ) : (
                                                        <span className="shrink-0 text-[10px] text-slate-500">
                                                            {String(
                                                                item.raw ?? "-",
                                                            )}
                                                        </span>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Optional Remarks / Coaching Notes */}
                        {(remarks.trim() || data.remarks) && (
                            <div className="mt-4 border-t border-slate-200 pt-3 break-inside-avoid">
                                <div className="mb-1 text-[11px] font-bold text-slate-900">
                                    Remarks &amp; Coaching Notes:
                                </div>
                                <p className="whitespace-pre-line text-[11px] leading-relaxed text-slate-700">
                                    {remarks.trim() || data.remarks}
                                </p>
                            </div>
                        )}
                    </section>

                    {/* Closing Statement */}
                    <p className="mb-8 text-[10.5px] leading-relaxed text-slate-700">
                        In view of the above, this performance evaluation
                        documents the employee&apos;s ratings and progress for
                        the indicated review period. The sign-offs below confirm
                        internal review and{" "}
                        <strong className="font-bold text-slate-900">
                            APPROVAL
                        </strong>{" "}
                        by the designated supervisor, manager, and HR
                        representative.
                    </p>

                    {/* 1x3 Approvers Signature Grid */}
                    <section className="pb-6 break-inside-avoid">
                        <div className="grid grid-cols-3 gap-x-6 gap-y-6 sm:gap-x-10">
                            {approvers.map((person) => (
                                <div
                                    key={person.role}
                                    className="flex flex-col justify-end text-center"
                                >
                                    <div className="flex h-12 items-end justify-center pb-1">
                                        {person.signature ? (
                                            <img
                                                src={person.signature}
                                                alt={`Signature of ${person.name}`}
                                                className="max-h-11 max-w-[140px] object-contain"
                                            />
                                        ) : person.approved ? (
                                            <span className="font-serif text-[11px] italic text-emerald-700">
                                                Approved
                                            </span>
                                        ) : null}
                                    </div>
                                    <div className="mb-1 text-[11px] font-bold text-slate-900">
                                        {person.name}
                                    </div>
                                    <div className="border-t-[1.5px] border-slate-900 pt-1 text-[10px] text-slate-700">
                                        {person.role}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Subtle Bottom Dashed Rule */}
                    <div className="border-b border-dashed border-slate-400" />
                </article>

                {/* Non-printing Review & Take Action Panel */}
                <section className="mx-auto mt-5 max-w-[820px] rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 print:hidden">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-sm font-bold text-slate-900">
                                Reviewer Actions
                            </h2>
                            <p className="text-xs text-slate-500">
                                Hidden when printing. Use the controls below to
                                approve or return this evaluation.
                            </p>
                        </div>
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                currentStage === "completed"
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-blue-100 text-blue-700"
                            }`}
                        >
                            {currentStage === "completed"
                                ? "All Approved"
                                : `${currentStage} Stage`}
                        </span>
                    </div>

                    {currentStage === "completed" ? (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                            <span className="inline-flex items-center gap-1.5 font-bold">
                                <CheckIcon className="h-3.5 w-3.5 text-emerald-600" />
                                All approvals completed.
                            </span>{" "}
                            Final decision:{" "}
                            <strong>{data.decision || "Recorded"}</strong>.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-3">
                                <div>
                                    <label
                                        htmlFor="decision"
                                        className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600"
                                    >
                                        Recommendation / Decision
                                    </label>
                                    <select
                                        id="decision"
                                        value={decision}
                                        onChange={(e) =>
                                            setDecision(e.target.value)
                                        }
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                                    >
                                        <option value="">
                                            Select a decision...
                                        </option>
                                        {DECISION_OPTIONS.map((opt) => (
                                            <option
                                                key={opt.value}
                                                value={opt.value}
                                            >
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex flex-wrap gap-2 pt-1">
                                    <button
                                        type="button"
                                        disabled={submitting}
                                        onClick={() =>
                                            openActionModal("approve")
                                        }
                                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        <CheckIcon className="h-3.5 w-3.5" />
                                        Approve as{" "}
                                        {currentStage === "hr"
                                            ? "HR"
                                            : formatTitle(currentStage)}
                                    </button>

                                    <button
                                        type="button"
                                        disabled={submitting}
                                        onClick={() =>
                                            openActionModal("return")
                                        }
                                        className="rounded-lg border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        Return
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="remarks"
                                    className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600"
                                >
                                    Remarks{" "}
                                    <span className="font-normal normal-case text-slate-400">
                                        (required to return)
                                    </span>
                                </label>
                                <textarea
                                    id="remarks"
                                    rows={3}
                                    value={remarks}
                                    onChange={(e) => setRemarks(e.target.value)}
                                    placeholder="Add coaching feedback or reason for returning..."
                                    className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                                />
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* Confirmation Modal */}
            {confirmAction && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm print:hidden"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="confirm-title"
                >
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <h3
                            id="confirm-title"
                            className="text-lg font-bold text-slate-900"
                        >
                            {confirmAction === "approve"
                                ? "Confirm Approval"
                                : "Return Evaluation for Revision?"}
                        </h3>
                        <p className="mt-2 text-sm text-slate-600">
                            {confirmAction === "approve" ? (
                                <>
                                    You are approving the{" "}
                                    <strong>{data.evaluation_type}</strong>{" "}
                                    evaluation for <strong>{data.name}</strong>
                                    {decision ? (
                                        <>
                                            {" "}
                                            with decision{" "}
                                            <strong>{decision}</strong>
                                        </>
                                    ) : null}
                                    .
                                </>
                            ) : (
                                <>
                                    This will send <strong>{data.name}</strong>
                                    &apos;s evaluation back to the previous
                                    stage with your remarks.
                                </>
                            )}
                        </p>
                        {remarks.trim() && (
                            <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                                <span className="font-semibold">Remarks:</span>{" "}
                                {remarks}
                            </div>
                        )}
                        <div className="mt-6 flex items-center justify-end gap-2.5">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => setConfirmAction(null)}
                                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handleConfirmSubmit}
                                className={`rounded-xl px-4 py-2 text-sm font-bold text-white transition disabled:opacity-60 ${
                                    confirmAction === "approve"
                                        ? "bg-slate-900 hover:bg-slate-800"
                                        : "bg-rose-600 hover:bg-rose-700"
                                }`}
                            >
                                {submitting
                                    ? "Submitting..."
                                    : confirmAction === "approve"
                                      ? "Yes, Approve"
                                      : "Yes, Return"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}