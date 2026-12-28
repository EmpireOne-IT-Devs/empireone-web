import { get_performance_evaluation_by_id_thunk } from "@/app/redux/employee-relation-thunk";
import { sign_the_evaluation_service } from "@/app/services/performance-evaluation-service";
import store from "@/app/store/store";
import { Link, usePage } from "@inertiajs/react";
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useSelector } from "react-redux";

const MAX_SCORE = 4; // Adjust if your rating scale ceiling differs
const PASS_THRESHOLD = 2.5; // Matches your controller condition (update to 3.0 if needed)
const EMPTY_EVALUATION = {};

const DECISION_OPTIONS = [
    { value: "Regularize", label: "Regularize" },
    { value: "None-Regularize", label: "None-Regularize" },
    { value: "Extend", label: "Extend" },
];

const PRINT_STYLES = `
@page {
    size: A4 portrait;
    margin: 10mm;
}

@media print {
    *,
    *::before,
    *::after {
        box-sizing: border-box !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
    }

    html,
    body {
        background: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
    }

    .print-break-after-avoid {
        break-after: avoid !important;
        page-break-after: avoid !important;
    }

    .print-break-inside-avoid {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
    }
}
`;

const DATE_FORMATTER = new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
});

function getLocalToday() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function toDateInputValue(value) {
    if (!value) return "";
    const str = String(value).trim();
    const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return "";
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function parseScore(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "boolean") return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
}

function formatTitle(text) {
    return String(text ?? "")
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatSentence(text) {
    const cleaned = String(text ?? "")
        .replace(/[_-]+/g, " ")
        .trim();
    return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "";
}

function formatDate(value) {
    if (!value) return "N/A";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
        ? String(value)
        : DATE_FORMATTER.format(parsed);
}

function formatDateTime(value) {
    if (!value) return "N/A";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    // Keep time and AM/PM glued together so "PM" never wraps onto its own line
    return DATE_TIME_FORMATTER.format(parsed).replace(
        /(\d{1,2}:\d{2})\s*(AM|PM)$/i,
        "$1\u00A0$2",
    );
}

function getScoreBadgeClass(score, maxScore = MAX_SCORE) {
    if (score >= 3.5)
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (score >= PASS_THRESHOLD)
        return "bg-blue-50 text-blue-700 border-blue-200";
    if (score >= maxScore * 0.5)
        return "bg-amber-50 text-amber-800 border-amber-200";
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
    const user = usePage().props?.auth?.user;
    const currentUserId = user?.id ?? user?.account_employee?.user_id ?? null;

    const lastLoadedIdRef = useRef(null);

    const [expanded, setExpanded] = useState({});
    const [decision, setDecision] = useState("");
    const [effectiveDate, setEffectiveDate] = useState("");
    const [signingRole, setSigningRole] = useState(null); // 'hr' | 'supervisor' | 'manager' | null
    const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: string }

    // Sync local state when Redux loads or refreshes a record (preserves accordion state on refresh)
    useEffect(() => {
        if (!evaluation?.id) return;
        setDecision(evaluation.decision || "");
        setEffectiveDate(toDateInputValue(evaluation.effective_date));

        if (lastLoadedIdRef.current !== evaluation.id) {
            lastLoadedIdRef.current = evaluation.id;
            const scoresObj =
                evaluation.scores &&
                typeof evaluation.scores === "object" &&
                !Array.isArray(evaluation.scores)
                    ? evaluation.scores
                    : {};
            const initialOpen = {};
            Object.keys(scoresObj).forEach((key) => {
                initialOpen[key] = true;
            });
            setExpanded(initialOpen);
        }
    }, [evaluation]);

    const data = evaluation ?? EMPTY_EVALUATION;
    const today = getLocalToday();

    const isExtension = decision === "Extend";
    const isNonRegularize = decision === "None-Regularize";
    const needsEffectiveDate = isNonRegularize || isExtension;

    const isFifthMonth =
        String(data.evaluation_type || "")
            .trim()
            .toLowerCase() === "5th month";

    const normalizedStatus = String(data.status || "")
        .trim()
        .toLowerCase();
    const isPassed = normalizedStatus === "passed";
    const isFailed = normalizedStatus === "failed";

    const avgScore = parseScore(data.average_score);
    const formattedAvg = avgScore !== null ? avgScore.toFixed(2) : "N/A";
    const hrName = [data.hr_first_name, data.hr_last_name]
        .filter(Boolean)
        .join(" ");

    const isSameUser = useCallback(
        (assignedUserId) =>
            currentUserId != null &&
            assignedUserId != null &&
            Number(currentUserId) === Number(assignedUserId),
        [currentUserId],
    );

    const categories = useMemo(() => {
        if (
            !data.scores ||
            typeof data.scores !== "object" ||
            Array.isArray(data.scores)
        ) {
            return [];
        }

        return Object.entries(data.scores).map(([name, items]) => {
            if (items && typeof items === "object" && !Array.isArray(items)) {
                const subItems = Object.entries(items).map(([k, v]) => ({
                    key: k,
                    label: formatSentence(k),
                    score: parseScore(v),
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
                avg: parseScore(items),
                isNested: false,
            };
        });
    }, [data.scores]);

    const currentStage = useMemo(() => {
        if (!data.is_supervisor_approved) return "supervisor";
        if (!data.is_manager_approved) return "manager";
        if (isFifthMonth && !data.is_hr_approved) return "hr";
        return "completed";
    }, [
        data.is_supervisor_approved,
        data.is_manager_approved,
        data.is_hr_approved,
        isFifthMonth,
    ]);

    const approvers = useMemo(
        () => [
            ...(isFifthMonth
                ? [
                      {
                          key: "hr",
                          role: "HR Representative",
                          name: hrName || "Unassigned",
                          approved: Boolean(data.is_hr_approved),
                          signature: data.hr_signature || null,
                          canSign:
                              isSameUser(data.hr_user_id) &&
                              Boolean(data.is_manager_approved),
                      },
                  ]
                : []),
            {
                key: "supervisor",
                role: "Immediate Supervisor",
                name: data.supervisor_name || "Unassigned",
                approved: Boolean(data.is_supervisor_approved),
                signature: data.supervisor_signature || null,
                canSign: isSameUser(data.supervisor_user_id),
            },
            {
                key: "manager",
                role: "Next Level Manager",
                name: data.manager_name || "Unassigned",
                approved: Boolean(data.is_manager_approved),
                signature: data.manager_signature || null,
                // Manager always approves via the Manager Approval panel below so a decision is selected
                canSign: false,
            },
        ],
        [
            isSameUser,
            isFifthMonth,
            hrName,
            data.hr_user_id,
            data.is_hr_approved,
            data.hr_signature,
            data.supervisor_name,
            data.supervisor_user_id,
            data.is_supervisor_approved,
            data.supervisor_signature,
            data.manager_name,
            data.is_manager_approved,
            data.manager_signature,
        ],
    );

    const canManagerApprove =
        currentStage === "manager" && isSameUser(data.manager_user_id);

    const allExpanded =
        categories.length > 0 && categories.every((c) => expanded[c.name]);

    const toggleAll = useCallback(() => {
        if (allExpanded) {
            setExpanded({});
            return;
        }
        const next = {};
        categories.forEach((c) => {
            next[c.name] = true;
        });
        setExpanded(next);
    }, [allExpanded, categories]);

    const toggleCategory = useCallback((name) => {
        setExpanded((prev) => ({ ...prev, [name]: !prev[name] }));
    }, []);

    const handleDecisionChange = useCallback((e) => {
        const nextDecision = e.target.value;
        setDecision(nextDecision);
        if (
            nextDecision !== "None-Regularize" &&
            nextDecision !== "Extend"
        ) {
            setEffectiveDate("");
        }
    }, []);

    const isBusy = signingRole !== null;

    const handleSignEvaluation = useCallback(
        async (role, { requireDecision = false } = {}) => {
            if (!data.id || isBusy || role === "completed") return;

            if (requireDecision && !decision) {
                setFeedback({
                    type: "error",
                    message:
                        "Please select a recommendation / decision before approving.",
                });
                return;
            }

            if (role === "manager" && needsEffectiveDate && !effectiveDate) {
                setFeedback({
                    type: "error",
                    message: isExtension
                        ? "Please select an effective date for the probation extension before approving."
                        : "Please select the last day of effective date for non-regularization before approving.",
                });
                return;
            }

            setSigningRole(role);
            setFeedback(null);

            try {
                const payload = {
                    id: data.id,
                    role,
                    ...(role === "manager" && decision
                        ? {
                              decision,
                              effective_date: needsEffectiveDate
                                  ? effectiveDate
                                  : null,
                          }
                        : {}),
                };
                const res = await sign_the_evaluation_service(payload);

                if (res?.status === "error" || res?.data?.status === "error") {
                    setFeedback({
                        type: "error",
                        message:
                            res?.message ||
                            res?.data?.message ||
                            "Unable to sign this evaluation.",
                    });
                    return;
                }

                await store.dispatch(
                    get_performance_evaluation_by_id_thunk(data.id),
                );
                setFeedback({
                    type: "success",
                    message:
                        res?.message ||
                        res?.data?.message ||
                        `${formatTitle(role)} signature recorded successfully.`,
                });
            } catch (error) {
                setFeedback({
                    type: "error",
                    message:
                        error?.response?.data?.message ||
                        "Something went wrong while signing the evaluation. Please try again.",
                });
            } finally {
                setSigningRole(null);
            }
        },
        [
            data.id,
            decision,
            effectiveDate,
            isBusy,
            isExtension,
            needsEffectiveDate,
        ],
    );

    const activeDecision = decision || data.decision || "";
    const activeEffectiveDate =
        activeDecision === "None-Regularize" || activeDecision === "Extend"
            ? (canManagerApprove ? effectiveDate : data.effective_date) || ""
            : "";

    const statusPillClass = isPassed
        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
        : isFailed
          ? "border-amber-300 bg-amber-50 text-amber-800"
          : "border-slate-300 bg-slate-50 text-slate-700";

    const statusBadgeText = isPassed
        ? `Passed — Meets Expectations (${formattedAvg})`
        : isFailed
          ? `Below Expectations — Action Required (${formattedAvg})`
          : `Pending Review (${formattedAvg})`;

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
                            Evaluation #{data.id ?? "—"}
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
                <article className="mx-auto max-w-[820px] bg-white px-6 py-8 text-slate-900 shadow-sm ring-1 ring-slate-200 sm:px-10 sm:py-10 print:w-full print:max-w-none print:px-[2px] print:py-0 print:shadow-none print:ring-0">
                    {/* Centered Underlined Title */}
                    <div className="mb-6 text-center print:mb-3.5">
                        <h1 className="inline-block border-b-2 border-slate-900 px-3 pb-1 text-lg font-bold uppercase tracking-[0.14em] text-slate-900 print:text-base">
                            Performance Evaluation
                        </h1>
                    </div>

                    {/* 2x4 Bordered Metadata Grid */}
                    <div className="mb-4 border-[1.5px] border-slate-900 print:mb-2.5 print-break-inside-avoid">
                        <table className="w-full table-fixed border-collapse text-left">
                            <colgroup>
                                <col className="w-[23%]" />
                                <col className="w-[26%]" />
                                <col className="w-[23%]" />
                                <col className="w-[28%]" />
                            </colgroup>
                            <tbody>
                                <tr>
                                    <td className="border-b border-r border-slate-900 px-2.5 py-2 align-top print:px-2 print:py-1.5">
                                        <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600 print:text-[8px]">
                                            Employee Name:
                                        </div>
                                        <div className="mt-0.5 text-xs font-bold leading-snug text-slate-900 print:text-[11px]">
                                            {data.name || "N/A"}
                                        </div>
                                    </td>
                                    <td className="border-b border-r border-slate-900 px-2.5 py-2 align-top print:px-2 print:py-1.5">
                                        <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600 print:text-[8px]">
                                            ID Number:
                                        </div>
                                        <div className="mt-0.5 text-xs font-bold leading-snug tabular-nums text-slate-900 print:text-[11px]">
                                            {data.employee_id || "N/A"}
                                        </div>
                                    </td>
                                    <td className="border-b border-r border-slate-900 px-2.5 py-2 align-top print:px-2 print:py-1.5">
                                        <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600 print:text-[8px]">
                                            Name of Immediate Sup.:
                                        </div>
                                        <div className="mt-0.5 text-xs font-bold leading-snug text-slate-900 print:text-[11px]">
                                            {data.supervisor_name || "N/A"}
                                        </div>
                                    </td>
                                    <td className="border-b border-slate-900 px-2.5 py-2 align-top print:px-2 print:py-1.5">
                                        <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600 print:text-[8px]">
                                            Date &amp; Time Prepared:
                                        </div>
                                        <div className="mt-0.5 text-xs font-bold leading-snug tabular-nums text-slate-900 print:text-[11px]">
                                            {formatDateTime(
                                                data.created_at ||
                                                    data.updated_at,
                                            )}
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td className="border-r border-slate-900 px-2.5 py-2 align-top print:px-2 print:py-1.5">
                                        <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600 print:text-[8px]">
                                            Position:
                                        </div>
                                        <div className="mt-0.5 text-xs font-bold leading-snug text-slate-900 print:text-[11px]">
                                            {data.position || "N/A"}
                                        </div>
                                    </td>
                                    <td className="border-r border-slate-900 px-2.5 py-2 align-top print:px-2 print:py-1.5">
                                        <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600 print:text-[8px]">
                                            Evaluation Period:
                                        </div>
                                        <div className="mt-0.5 text-xs font-bold leading-snug text-slate-900 print:text-[11px]">
                                            {data.evaluation_period || "N/A"}
                                        </div>
                                    </td>
                                    <td className="border-r border-slate-900 px-2.5 py-2 align-top print:px-2 print:py-1.5">
                                        <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600 print:text-[8px]">
                                            Name of Next Level Manager:
                                        </div>
                                        <div className="mt-0.5 text-xs font-bold leading-snug text-slate-900 print:text-[11px]">
                                            {data.manager_name || "N/A"}
                                        </div>
                                    </td>
                                    <td className="px-2.5 py-2 align-top print:px-2 print:py-1.5">
                                        <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-600 print:text-[8px]">
                                            Evaluation Type:
                                        </div>
                                        <div className="mt-0.5 text-xs font-bold leading-snug text-slate-900 print:text-[11px]">
                                            {data.evaluation_type || "N/A"}
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* First Italic Notice Line */}
                    <p className="mb-3 text-[11px] italic text-slate-700 print:mb-2 print:text-[10px]">
                        This{" "}
                        <strong className="font-bold not-italic text-slate-900">
                            PERFORMANCE EVALUATION
                        </strong>{" "}
                        summarizes the employee&apos;s rated competencies and
                        standing for{" "}
                        {isFifthMonth
                            ? "management and HR review"
                            : "management review"}{" "}
                        below:
                    </p>

                    {/* Evaluation Summary Box */}
                    <section className="mb-4 border-[1.5px] border-slate-900 p-4 print:mb-2.5 print:p-2.5 print-break-inside-avoid">
                        <div className="mb-3 text-xs font-bold text-slate-900 print:mb-2 print:text-[11px]">
                            Evaluation Category:{" "}
                            <span className="font-normal text-slate-800">
                                {data.evaluation_type || "Performance Review"}
                                {isFifthMonth ? " (HR CC'd)" : ""}
                            </span>
                        </div>

                        <div className="rounded-md border border-slate-200 p-3.5 print:border-slate-300 print:p-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 print:text-[9px]">
                                        Overall Rating
                                    </span>
                                    <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 print:text-[9px]">
                                        Passing: {PASS_THRESHOLD.toFixed(2)} /{" "}
                                        {MAX_SCORE.toFixed(2)}
                                    </span>
                                </div>

                                <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold print:text-[9px] ${statusPillClass}`}
                                >
                                    {statusBadgeText}
                                </span>
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 print:mt-1.5">
                                <div>
                                    <div className="text-base font-bold tabular-nums text-slate-900 print:text-sm">
                                        {formattedAvg}{" "}
                                        {avgScore !== null && (
                                            <span className="text-xs font-normal text-slate-500 print:text-[10px]">
                                                / {MAX_SCORE.toFixed(2)}
                                            </span>
                                        )}
                                    </div>
                                    <div className="mt-0.5 text-[11px] text-slate-500 print:text-[10px]">
                                        {data.evaluation_period
                                            ? `Period: ${data.evaluation_period}`
                                            : `Status: ${data.status || "Pending"}`}
                                    </div>
                                </div>

                                {activeDecision && (
                                    <div className="text-right text-[11px] text-slate-600 print:text-[10px]">
                                        <div>
                                            <span className="font-semibold text-slate-800">
                                                Decision:
                                            </span>{" "}
                                            {activeDecision}
                                        </div>
                                        {activeEffectiveDate && (
                                            <div className="mt-0.5">
                                                <span className="font-semibold text-slate-800">
                                                    {activeDecision === "Extend"
                                                        ? "Extension Effective Date:"
                                                        : "Effective Date:"}
                                                </span>{" "}
                                                {formatDate(
                                                    activeEffectiveDate,
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Second Italic Notice Line */}
                    <p className="mb-3 text-[11px] italic text-slate-700 print:mb-2 print:text-[10px]">
                        Detailed ratings for each competency and criterion
                        evaluated are listed below. Scores of{" "}
                        {PASS_THRESHOLD.toFixed(2)} and above meet company
                        expectations.
                    </p>

                    {/* Breakdown Section (open side borders removed on print so multi-page breaks stay clean) */}
                    <section className="mb-4 border-[1.5px] border-slate-900 p-4 sm:p-5 print:mb-3 print:border-x-0 print:border-b-0 print:border-t-[1.5px] print:border-slate-900 print:p-0 print:pt-2.5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5 print:mb-2 print:border-slate-300 print:pb-1.5 print-break-after-avoid">
                            <div className="text-xs text-slate-900 print:text-[11px]">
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

                        {categories.length === 0 ? (
                            <p className="py-4 text-center text-xs italic text-slate-500">
                                No competency scores recorded yet.
                            </p>
                        ) : (
                            <div className="space-y-3 print:space-y-2">
                                {categories.map((cat) => {
                                    const isOpen = Boolean(expanded[cat.name]);

                                    if (!cat.isNested) {
                                        return (
                                            <div
                                                key={cat.name}
                                                className="flex items-center justify-between border-b border-slate-100 py-1.5 text-xs print:border-slate-200 print:py-1 print:text-[10px] print-break-inside-avoid"
                                            >
                                                <span className="font-semibold text-slate-900">
                                                    {cat.title}
                                                </span>
                                                <span
                                                    className={`rounded border px-2 py-0.5 text-[10px] font-bold tabular-nums print:text-[9px] ${getScoreBadgeClass(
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

                                    // Keep normal categories together, allow very tall ones to split cleanly row-by-row on print
                                    const keepWholeOnPrint =
                                        cat.subItems.length <= 12
                                            ? "print-break-inside-avoid"
                                            : "";

                                    const countText = `(${cat.subItems.length} ${
                                        cat.subItems.length === 1
                                            ? "criterion"
                                            : "criteria"
                                    })`;

                                    return (
                                        <div
                                            key={cat.name}
                                            className={`border border-slate-200 print:border-slate-400 ${keepWholeOnPrint}`}
                                        >
                                            {/* Screen interactive header */}
                                            <button
                                                type="button"
                                                aria-expanded={isOpen}
                                                onClick={() =>
                                                    toggleCategory(cat.name)
                                                }
                                                className="flex w-full items-center justify-between gap-3 bg-slate-50 px-3 py-2 text-left transition hover:bg-slate-100 print:hidden"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-900">
                                                        {cat.title}
                                                    </span>
                                                    <span className="text-[10px] text-slate-500">
                                                        {countText}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2.5">
                                                    {cat.avg !== null && (
                                                        <span className="text-[11px] font-bold tabular-nums text-slate-900">
                                                            Avg:{" "}
                                                            {cat.avg.toFixed(2)}
                                                        </span>
                                                    )}
                                                    <ChevronIcon
                                                        open={isOpen}
                                                    />
                                                </div>
                                            </button>

                                            {/* Print static header (avoids browser <button> background suppression) */}
                                            <div className="hidden w-full items-center justify-between gap-3 bg-slate-100 px-2.5 py-1.5 text-left print:flex print-break-after-avoid">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-900">
                                                        {cat.title}
                                                    </span>
                                                    <span className="text-[9px] text-slate-500">
                                                        {countText}
                                                    </span>
                                                </div>
                                                {cat.avg !== null && (
                                                    <span className="text-[10px] font-bold tabular-nums text-slate-900">
                                                        Avg:{" "}
                                                        {cat.avg.toFixed(2)}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Always renders on print even if collapsed on screen */}
                                            <ul
                                                className={`divide-y divide-slate-100 border-t border-slate-200 bg-white print:divide-slate-200 print:border-slate-400 ${
                                                    isOpen
                                                        ? "block"
                                                        : "hidden print:block"
                                                }`}
                                            >
                                                {cat.subItems.map((item) => (
                                                    <li
                                                        key={item.key}
                                                        className="flex items-center justify-between gap-4 px-3.5 py-1.5 text-[11px] print:px-2.5 print:py-1 print:text-[10px] print-break-inside-avoid"
                                                    >
                                                        <span className="leading-snug text-slate-700">
                                                            {item.label}
                                                        </span>
                                                        {item.score !== null ? (
                                                            <span
                                                                className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-bold tabular-nums print:px-1.5 print:py-0 print:text-[9px] ${getScoreBadgeClass(
                                                                    item.score,
                                                                    MAX_SCORE,
                                                                )}`}
                                                            >
                                                                {item.score.toFixed(
                                                                    2,
                                                                )}
                                                            </span>
                                                        ) : (
                                                            <span className="shrink-0 text-[10px] text-slate-500 print:text-[9px]">
                                                                {String(
                                                                    item.raw ??
                                                                        "-",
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
                        )}

                        {/* Existing Remarks / Coaching Notes */}
                        {data.remarks && (
                            <div className="mt-4 border-t border-slate-200 pt-3 print:mt-2.5 print:border-slate-300 print:pt-2 print-break-inside-avoid">
                                <div className="mb-1 text-[11px] font-bold text-slate-900 print:text-[10px]">
                                    Remarks &amp; Coaching Notes:
                                </div>
                                <p className="whitespace-pre-line text-[11px] leading-relaxed text-slate-700 print:text-[10px]">
                                    {data.remarks}
                                </p>
                            </div>
                        )}
                    </section>

                    {/* Closing Statement + Signatures kept together on print */}
                    <div className="print-break-inside-avoid">
                        <p className="mb-8 text-[10.5px] leading-relaxed text-slate-700 print:mb-5 print:text-[9.5px]">
                            In view of the above, this performance evaluation
                            documents the employee&apos;s ratings and progress
                            for the indicated review period. The sign-offs below
                            confirm internal review and{" "}
                            <strong className="font-bold text-slate-900">
                                APPROVAL
                            </strong>{" "}
                            by the designated{" "}
                            {isFifthMonth
                                ? "supervisor, manager, and HR representative."
                                : "supervisor and manager."}
                        </p>

                        {/* Approvers Signature Grid (1x3 for 5th Month, 1x2 otherwise) */}
                        <section className="pb-6 print:pb-4">
                            <div
                                className={`grid gap-x-6 gap-y-6 sm:gap-x-10 print:gap-x-8 ${
                                    isFifthMonth ? "grid-cols-3" : "grid-cols-2"
                                }`}
                            >
                                {approvers.map((person) => (
                                    <div
                                        key={person.key}
                                        className="flex flex-col justify-end text-center"
                                    >
                                        <div className="flex h-12 items-end justify-center pb-1 print:h-10">
                                            {person.signature &&
                                            person.approved ? (
                                                <img
                                                    src={person.signature}
                                                    alt={`Signature of ${person.name}`}
                                                    className="max-h-11 max-w-[140px] object-contain print:max-h-9"
                                                />
                                            ) : person.canSign ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            isBusy || !data.id
                                                        }
                                                        onClick={() =>
                                                            handleSignEvaluation(
                                                                person.key,
                                                            )
                                                        }
                                                        className="rounded-md border border-slate-300 bg-slate-50 px-3 py-1 text-[10px] font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
                                                    >
                                                        {signingRole ===
                                                        person.key
                                                            ? "Signing..."
                                                            : "Sign Evaluation"}
                                                    </button>
                                                    {person.approved && (
                                                        <span className="hidden font-serif text-[11px] italic text-emerald-700 print:inline">
                                                            Approved
                                                        </span>
                                                    )}
                                                </>
                                            ) : person.approved ? (
                                                <span className="font-serif text-[11px] italic text-emerald-700">
                                                    Approved
                                                </span>
                                            ) : person.key === "manager" &&
                                              canManagerApprove ? (
                                                <span className="text-[10px] italic text-blue-600 print:hidden">
                                                    Select decision below
                                                </span>
                                            ) : (
                                                <span className="text-[10px] italic text-slate-400 print:hidden">
                                                    Pending
                                                </span>
                                            )}
                                        </div>
                                        <div className="mb-1 text-[11px] font-bold text-slate-900 print:text-[10px]">
                                            {person.name}
                                        </div>
                                        <div className="border-t-[1.5px] border-slate-900 pt-1 text-[10px] text-slate-700 print:text-[9px]">
                                            {person.role}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>

                        {/* Subtle Bottom Dashed Rule */}
                        <div className="border-b border-dashed border-slate-400" />
                    </div>
                </article>

                {/* Non-printing Manager Approval Panel */}
                <section className="mx-auto mt-5 max-w-[820px] rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 print:hidden">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-sm font-bold text-slate-900">
                                Manager Approval
                            </h2>
                            <p className="text-xs text-slate-500">
                                Hidden when printing. Select a decision and
                                approve this{" "}
                                {data.evaluation_type
                                    ? data.evaluation_type.toLowerCase()
                                    : "performance"}{" "}
                                evaluation.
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
                            <strong>{data.decision || "Recorded"}</strong>
                            {data.effective_date &&
                                (data.decision === "None-Regularize" ||
                                    data.decision === "Extend") && (
                                    <>
                                        {" "}
                                        (Effective:{" "}
                                        <strong>
                                            {formatDate(data.effective_date)}
                                        </strong>
                                        )
                                    </>
                                )}
                            .
                        </div>
                    ) : data.is_manager_approved ? (
                        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
                            Manager approved with decision{" "}
                            <strong>{data.decision || "Recorded"}</strong>
                            {data.effective_date &&
                                (data.decision === "None-Regularize" ||
                                    data.decision === "Extend") && (
                                    <>
                                        {" "}
                                        (Effective:{" "}
                                        <strong>
                                            {formatDate(data.effective_date)}
                                        </strong>
                                        )
                                    </>
                                )}
                            . Waiting for {hrName || "HR Representative"} to sign
                            above.
                        </div>
                    ) : canManagerApprove ? (
                        <div className="space-y-3">
                            <div>
                                <label
                                    htmlFor="decision"
                                    className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600"
                                >
                                    Recommendation / Decision{" "}
                                    <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    id="decision"
                                    value={decision}
                                    disabled={isBusy}
                                    required
                                    onChange={handleDecisionChange}
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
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
                                {data.decision && (
                                    <p className="mt-1 text-[11px] text-slate-500">
                                        Current recommendation:{" "}
                                        <strong className="text-slate-700">
                                            {data.decision}
                                        </strong>
                                    </p>
                                )}
                            </div>

                            {/* Effective Date (shown for None-Regularize and Extend) */}
                            {needsEffectiveDate && (
                                <div
                                    className={`space-y-1.5 rounded-lg border p-3.5 ${
                                        isExtension
                                            ? "border-blue-200 bg-blue-50/70"
                                            : "border-rose-200 bg-rose-50/70"
                                    }`}
                                >
                                    <label
                                        htmlFor="effective_date"
                                        className={`block text-[11px] font-bold uppercase tracking-wide ${
                                            isExtension
                                                ? "text-blue-800"
                                                : "text-rose-800"
                                        }`}
                                    >
                                        {isExtension
                                            ? "Extension Effective Date"
                                            : "Last Day Of Effective Date"}{" "}
                                        <span className="text-rose-600">*</span>
                                    </label>
                                    <p
                                        className={`text-[11px] ${
                                            isExtension
                                                ? "text-blue-700"
                                                : "text-rose-700"
                                        }`}
                                    >
                                        {isExtension
                                            ? "Please provide the effective end date for this probation extension."
                                            : "Please provide the last day of effective date for this non-regularization decision."}
                                    </p>
                                    <input
                                        id="effective_date"
                                        name="effective_date"
                                        type="date"
                                        min={today}
                                        value={effectiveDate}
                                        disabled={isBusy}
                                        required
                                        onChange={(e) =>
                                            setEffectiveDate(e.target.value)
                                        }
                                        className={`mt-1 block w-full max-w-xs rounded-lg border bg-white px-3 py-2 text-xs text-slate-900 outline-none transition focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 ${
                                            isExtension
                                                ? "border-blue-300 focus:border-blue-500 focus:ring-blue-500/20"
                                                : "border-rose-300 focus:border-rose-500 focus:ring-rose-500/20"
                                        }`}
                                    />
                                </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                    type="button"
                                    disabled={isBusy || !data.id}
                                    onClick={() =>
                                        handleSignEvaluation("manager", {
                                            requireDecision: true,
                                        })
                                    }
                                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <CheckIcon className="h-3.5 w-3.5" />
                                    {signingRole === "manager"
                                        ? "Signing..."
                                        : "Approve as Manager"}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs italic text-slate-600">
                            {!data.is_supervisor_approved
                                ? `Waiting for ${data.supervisor_name || "Immediate Supervisor"} to sign before Manager approval.`
                                : `Waiting for ${data.manager_name || "Next Level Manager"} to select a decision and approve.`}
                        </p>
                    )}
                </section>
            </div>
        </>
    );
}