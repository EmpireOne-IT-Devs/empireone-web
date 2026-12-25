import { get_performance_evaluation_by_id_thunk } from "@/app/redux/employee-relation-thunk";
import { sign_the_evaluation_service } from "@/app/services/performance-evaluation-service";
import store from "@/app/store/store";
import { Link, usePage } from "@inertiajs/react";
import moment from "moment";
import React, { useCallback, useState } from "react";
import { FiArrowLeft, FiCheckCircle, FiPrinter } from "react-icons/fi";
import { useSelector } from "react-redux";

const NOTICE_STATUS_BADGE_STYLES = {
    "pending supervisor approval":
        "text-amber-800 bg-amber-50 border-amber-200",
    "pending manager approval": "text-amber-800 bg-amber-50 border-amber-200",
    "pending hr approval": "text-purple-800 bg-purple-50 border-purple-200",
    "awaiting employee acknowledgment":
        "text-orange-800 bg-orange-50 border-orange-200",
    "waiting employee acknowledgment":
        "text-orange-800 bg-orange-50 border-orange-200",
    "none-regularize": "text-rose-800 bg-rose-50 border-rose-200",
    "non-regularized": "text-rose-800 bg-rose-50 border-rose-200",
    acknowledged: "text-emerald-800 bg-emerald-50 border-emerald-200",
};

const getStatusBadgeStyle = (status) => {
    const key = (status || "Awaiting Employee Acknowledgment")
        .trim()
        .toLowerCase();
    return (
        NOTICE_STATUS_BADGE_STYLES[key] ||
        "text-slate-800 bg-slate-50 border-slate-200"
    );
};

const hasValue = (val) =>
    val !== null && val !== undefined && String(val).trim() !== "";

const formatCategoryLabel = (key) =>
    String(key || "")
        .replace(/[_-]+/g, " ")
        .trim()
        .replace(/\b\w/g, (char) => char.toUpperCase());

const IGNORED_SCORE_KEYS = new Set(["id", "weight", "weights", "max_score"]);

const extractNumericValues = (input) => {
    if (input === null || input === undefined || typeof input === "boolean") {
        return [];
    }
    if (typeof input === "number") {
        return Number.isFinite(input) ? [input] : [];
    }
    if (typeof input === "string") {
        const trimmed = input.trim();
        if (trimmed === "") return [];
        const num = Number(trimmed);
        return Number.isFinite(num) ? [num] : [];
    }
    if (Array.isArray(input)) {
        return input.flatMap((item) => extractNumericValues(item));
    }
    if (typeof input === "object") {
        for (const key of ["average", "avg", "score", "rating"]) {
            const candidate = input[key];
            if (hasValue(candidate) && Number.isFinite(Number(candidate))) {
                return [Number(candidate)];
            }
        }
        return Object.entries(input)
            .filter(([key]) => !IGNORED_SCORE_KEYS.has(key.toLowerCase()))
            .flatMap(([, val]) => extractNumericValues(val));
    }
    return [];
};

const getCategoryRows = (scores) => {
    if (!scores) return [];

    let parsed = scores;
    if (typeof scores === "string") {
        try {
            parsed = JSON.parse(scores);
        } catch {
            return [];
        }
    }

    if (Array.isArray(parsed)) {
        return parsed
            .filter((item) => hasValue(item?.name) || hasValue(item?.average))
            .map((item) => ({
                name: item.name,
                average: hasValue(item.average)
                    ? Number.isFinite(Number(item.average))
                        ? Number(item.average).toFixed(2)
                        : String(item.average)
                    : "",
            }));
    }

    if (typeof parsed === "object") {
        return Object.entries(parsed)
            .map(([key, value]) => {
                const values = extractNumericValues(value);
                if (values.length === 0) return null;
                const avg =
                    values.reduce((sum, v) => sum + v, 0) / values.length;
                return {
                    name: formatCategoryLabel(key),
                    average: avg.toFixed(2),
                };
            })
            .filter(Boolean);
    }

    return [];
};

function SignatureSlot({
    isSigned,
    canSign,
    printedName,
    signatureImg,
    roleKey,
    label,
    buttonText = "Sign Evaluation",
    isBusy,
    signingRole,
    onSign,
    hasId,
}) {
    return (
        <div className="flex flex-col items-center justify-end min-h-[70px]">
            <div className="relative w-full border-b border-black pb-1 min-h-[38px] flex items-end justify-center">
                {isSigned ? (
                    <div className="flex flex-col items-center justify-end w-full">
                        {signatureImg && (
                            <img
                                src={signatureImg}
                                alt={`Signature of ${printedName || label}`}
                                className="h-10 max-w-[120px] object-contain -mb-2 pointer-events-none"
                            />
                        )}
                        <span className="font-bold text-slate-900 leading-tight">
                            {printedName}
                        </span>
                    </div>
                ) : canSign ? (
                    <button
                        type="button"
                        disabled={isBusy || !hasId}
                        onClick={() => onSign(roleKey)}
                        className="print:hidden rounded-md border border-slate-300 bg-slate-50 px-3 py-1 text-[10px] font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 mb-0.5 cursor-pointer"
                    >
                        {signingRole === roleKey ? "Signing..." : buttonText}
                    </button>
                ) : (
                    <span className="text-[10px] text-amber-700 italic font-medium mb-0.5 print:hidden">
                        Pending Signature
                    </span>
                )}
            </div>

            <span className="text-[10px] block mt-1 font-semibold text-slate-700 text-center">
                {label}
            </span>
        </div>
    );
}

export default function NoneRegularizeForm({
    evaluation: evaluationProp = null,
    data: dataProp = null,
    onSign = null,
    isSubmitting: submittingProp = false,
}) {
    const pageProps = usePage().props;
    const user = pageProps?.auth?.user;
    const currentUserId = user?.id ?? user?.account_employee?.user_id ?? null;
    const { evaluation } = useSelector((state) => state.human_resources);

    const record =
        evaluationProp ??
        dataProp ??
        evaluation ??
        pageProps?.evaluation ??
        null;

    const [signingRole, setSigningRole] = useState(null); // 'supervisor' | 'hr' | 'employee' | null
    const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: string }

    const isBusy = signingRole !== null || submittingProp;

    const getActionId = useCallback(() => {
        if (record?.id) return record.id;
        if (record?.evaluation_id) return record.evaluation_id;
        if (pageProps?.p_m_evaluation_id) return pageProps.p_m_evaluation_id;
        if (typeof window === "undefined") return null;

        const pathSegments = window.location.pathname
            .split("/")
            .filter(Boolean);
        const lastSegment = pathSegments[pathSegments.length - 1];
        if (lastSegment && /^\d+$/.test(lastSegment)) return lastSegment;

        return pathSegments.find((seg) => /^\d+$/.test(seg)) || null;
    }, [record?.id, record?.evaluation_id, pageProps?.p_m_evaluation_id]);

    const actionId = getActionId();

    const formatDate = (dateString) => {
        if (!dateString) return "_____________";
        const parsed = moment(dateString);
        return parsed.isValid() ? parsed.format("LL") : String(dateString);
    };

    const handleSignEvaluation = useCallback(
        async (role) => {
            if (!actionId || isBusy || role === "completed") return;

            setSigningRole(role);
            setFeedback(null);

            try {
                const payload = {
                    id: actionId,
                    role,
                    ...(role === "manager" && record?.decision
                        ? { decision: record.decision }
                        : {}),
                };

                const res =
                    typeof onSign === "function"
                        ? await onSign(payload)
                        : await sign_the_evaluation_service(payload);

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

                if (typeof onSign !== "function") {
                    await store.dispatch(
                        get_performance_evaluation_by_id_thunk(actionId),
                    );
                }

                setFeedback({
                    type: "success",
                    message:
                        res?.message ||
                        res?.data?.message ||
                        `${formatCategoryLabel(role)} signature recorded successfully.`,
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
        [actionId, isBusy, onSign, record?.decision],
    );

    // Employee & relation mapping
    const employeeInfo = record?.employee?.personal_information ?? null;
    const employeeFullName =
        record?.employee_name ||
        record?.name ||
        [
            employeeInfo?.first_name ?? record?.first_name,
            employeeInfo?.last_name ?? record?.last_name,
        ]
            .filter(Boolean)
            .join(" ") ||
        "";

    const familyName =
        record?.family_name ||
        employeeInfo?.last_name ||
        record?.last_name ||
        (employeeFullName ? employeeFullName.trim().split(/\s+/).pop() : "");

    const supervisorFullName =
        record?.supervisor_name ||
        [record?.supervisor?.first_name, record?.supervisor?.last_name]
            .filter(Boolean)
            .join(" ") ||
        "";

    const hrFullName =
        record?.hr_name ||
        [record?.hr_first_name, record?.hr_last_name]
            .filter(Boolean)
            .join(" ") ||
        [record?.hr?.first_name, record?.hr?.last_name]
            .filter(Boolean)
            .join(" ") ||
        "";

    const accountName =
        typeof record?.account === "string"
            ? record.account
            : record?.account?.name || record?.employee?.account?.name || "";

    const position = record?.position || record?.employee?.position || "";

    // Status flags (handles both boolean true/false and numeric 1/0)
    const isSupervisorSigned =
        record?.is_supervisor_approved === true ||
        Number(record?.is_supervisor_approved) === 1 ||
        Boolean(record?.supervisor_signature);

    const isManagerSigned =
        record?.is_manager_approved === true ||
        Number(record?.is_manager_approved) === 1 ||
        Boolean(record?.manager_signature);

    const isHrSigned =
        record?.is_hr_approved === true ||
        Number(record?.is_hr_approved) === 1 ||
        Boolean(record?.hr_signature);

    const isEmployeeSigned =
        record?.is_employee_acknowledged === true ||
        Number(record?.is_employee_acknowledged) === 1 ||
        Boolean(record?.employee_signature);

    // Role-based permissions
    const userId = currentUserId != null ? Number(currentUserId) : null;
    const userEmail = user?.email ? user.email.trim().toLowerCase() : "";

    const canSupervisorSign =
        !isSupervisorSigned &&
        ((userId && Number(record?.supervisor_user_id) === userId) ||
            (userEmail &&
                record?.supervisor_email?.trim().toLowerCase() === userEmail));

    const canHrSign =
        !isHrSigned &&
        ((userId && Number(record?.hr_user_id) === userId) ||
            (userEmail &&
                record?.hr_email?.trim().toLowerCase() === userEmail) ||
            user?.role === "HR");

    const canEmployeeSign = !isEmployeeSigned;

    const supervisorSignature =
        record?.supervisor_signature || record?.supervisor?.signature || null;
    const hrSignature = record?.hr_signature || record?.hr?.signature || null;
    const employeeSignature =
        record?.employee_signature || record?.employee?.signature || null;

    const details = {
        date: formatDate(
            record?.date || record?.updated_at || record?.created_at,
        ),
        employeeName: employeeFullName,
        familyName,
        employeeId: record?.employee_id || "",
        account: accountName,
        position,
        evaluationType: record?.evaluation_type || "",
        evaluationPeriod: record?.evaluation_period || "",
        hiringDate: formatDate(record?.hiring_date || record?.started_at),
        effectiveDate: formatDate(
            record?.effective_date || (isHrSigned ? record?.updated_at : null),
        ),
        supervisorName: supervisorFullName,
        hrName: hrFullName,
    };

    const summaryRows = [
        {
            label: "Monthly Scorecard",
            score: record?.scorecard?.score ?? record?.scorecard_score ?? "",
            weights:
                record?.scorecard?.weights ?? record?.scorecard_weight ?? "",
            final_score:
                record?.scorecard?.final_score ??
                record?.scorecard_final_score ??
                "",
            isOverall: false,
        },
        {
            label: "Competencies",
            score:
                record?.competencies?.score ?? record?.competencies_score ?? "",
            weights:
                record?.competencies?.weights ??
                record?.competencies_weight ??
                "",
            final_score:
                record?.competencies?.final_score ??
                record?.competencies_final_score ??
                "",
            isOverall: false,
        },
        {
            label: "Overall Performance Rating",
            score: record?.overall?.score ?? record?.overall_score ?? "",
            weights: record?.overall?.weights ?? record?.overall_weight ?? "",
            final_score:
                record?.overall?.final_score ??
                record?.overall_final_score ??
                "",
            isOverall: true,
        },
    ];

    const hasSummaryValues = summaryRows.some(
        (row) =>
            hasValue(row.score) ||
            hasValue(row.weights) ||
            hasValue(row.final_score),
    );

    const categories =
        Array.isArray(record?.categories) && record.categories.length > 0
            ? record.categories.filter(
                  (item) => hasValue(item?.name) || hasValue(item?.average),
              )
            : getCategoryRows(record?.scores);

    const numericAverage = hasValue(record?.average_score)
        ? Number(String(record.average_score).split("/")[0].trim())
        : NaN;

    const averageScoreDisplay = hasValue(record?.average_score)
        ? String(record.average_score).includes("/")
            ? String(record.average_score)
            : Number.isFinite(numericAverage)
              ? `${numericAverage.toFixed(2)} / 4.00`
              : String(record.average_score)
        : "";

    const scorePercentDisplay = hasValue(record?.score_percent)
        ? String(record.score_percent)
        : Number.isFinite(numericAverage)
          ? `${Math.round((numericAverage / 4) * 100)}%`
          : "";

    const showCategoryTable =
        !hasSummaryValues &&
        (categories.length > 0 || hasValue(averageScoreDisplay));

    // Derive notice status from approval/decision flags instead of record.status ("Passed")
    const currentStatus = isEmployeeSigned
        ? "Acknowledged"
        : isHrSigned
          ? record?.decision === "None-Regularize"
              ? "Non-Regularized"
              : record?.decision || "Awaiting Employee Acknowledgment"
          : isManagerSigned
            ? "Pending HR Approval"
            : isSupervisorSigned
              ? "Pending Manager Approval"
              : "Pending Supervisor Approval";

    const normalizedStatus = currentStatus.trim().toLowerCase();
    const showStatusIcon =
        normalizedStatus === "acknowledged" || isEmployeeSigned;

    return (
        <div className="flex items-center flex-col justify-center w-full bg-slate-100 min-h-screen py-8 px-4 font-sans text-slate-900">
            {/* Feedback Banner */}
            {feedback && (
                <div
                    role="status"
                    className={`mb-4 flex w-full max-w-[850px] items-start justify-between rounded-xl border px-4 py-3 text-xs font-medium print:hidden ${
                        feedback.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-rose-200 bg-rose-50 text-rose-800"
                    }`}
                >
                    <span>{feedback.message}</span>
                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        className="ml-4 underline opacity-80 hover:opacity-100 cursor-pointer"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            <div className="w-full max-w-[850px] bg-white border border-slate-300 shadow-xl p-8 space-y-6 print:border-none print:shadow-none print:p-6 text-[11px] leading-relaxed">
                {/* Top Navigation Bar */}
                <div className="flex justify-between items-center gap-2 print:hidden border-b border-slate-200 pb-4 mb-2">
                    <Link
                        href="/auth/login"
                        className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-300 shadow-sm transition-all"
                    >
                        <FiArrowLeft className="w-4 h-4" /> Go to Login
                    </Link>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-300 shadow-sm transition-all cursor-pointer"
                        >
                            <FiPrinter className="w-4 h-4" /> Print
                        </button>

                        <span
                            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-md border ${getStatusBadgeStyle(
                                currentStatus,
                            )}`}
                        >
                            {showStatusIcon && (
                                <FiCheckCircle className="w-4 h-4" />
                            )}
                            {currentStatus}
                        </span>
                    </div>
                </div>

                {/* HEADER TABLE */}
                <div className="border border-black grid grid-cols-1 md:grid-cols-3">
                    <div className="p-4 flex items-center justify-center border-b md:border-b-0 md:border-r border-black">
                        <img
                            src="/images/E1CXlogo.png"
                            alt="E1CX Logo"
                            className="max-h-16 object-contain"
                        />
                    </div>

                    <div className="md:col-span-2 p-4 flex flex-col items-center justify-center text-center font-bold uppercase tracking-wide text-xs">
                        <p>Probationary Employment Evaluation</p>
                        <p className="text-base font-extrabold mt-0.5">
                            Notice of Non-Regularization
                        </p>
                    </div>
                </div>

                <div className="text-center font-bold text-base underline uppercase tracking-wide pt-2">
                    Notice of Non-Regularization
                </div>

                {/* EMPLOYEE & NOTICE INFO TABLE */}
                <table className="w-full border-collapse border border-black text-xs">
                    <tbody>
                        <tr>
                            <td className="border border-black p-2 font-semibold w-1/2">
                                Date:{" "}
                                <span className="font-normal">
                                    {details.date}
                                </span>
                            </td>

                            <td className="border border-black p-2 font-semibold w-1/2">
                                Employee Number:{" "}
                                <span className="font-normal">
                                    {details.employeeId || "—"}
                                </span>
                            </td>
                        </tr>

                        <tr>
                            <td className="border border-black p-2 font-semibold">
                                Name:{" "}
                                <span className="font-normal">
                                    {details.employeeName || "Loading..."}
                                </span>
                            </td>

                            <td className="border border-black p-2 font-semibold">
                                Account:{" "}
                                <span className="font-normal">
                                    {details.account || "—"}
                                </span>
                            </td>
                        </tr>

                        <tr>
                            <td className="border border-black p-2 font-semibold">
                                Hiring Date:{" "}
                                <span className="font-normal">
                                    {details.hiringDate}
                                </span>
                            </td>

                            <td className="border border-black p-2 font-semibold">
                                Effective Date:{" "}
                                <span className="font-normal">
                                    {details.effectiveDate}
                                </span>
                            </td>
                        </tr>

                        <tr>
                            <td className="border border-black p-2 font-semibold">
                                Position:{" "}
                                <span className="font-normal">
                                    {details.position || "—"}
                                </span>
                            </td>

                            <td className="border border-black p-2 font-semibold">
                                Immediate Supervisor:{" "}
                                <span className="font-normal">
                                    {details.supervisorName || "—"}
                                </span>
                            </td>
                        </tr>

                        {(details.evaluationType ||
                            details.evaluationPeriod) && (
                            <tr>
                                <td className="border border-black p-2 font-semibold">
                                    Evaluation Type:{" "}
                                    <span className="font-normal">
                                        {details.evaluationType || "—"}
                                    </span>
                                </td>

                                <td className="border border-black p-2 font-semibold">
                                    Evaluation Period:{" "}
                                    <span className="font-normal">
                                        {details.evaluationPeriod || "—"}
                                    </span>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>

                {/* SALUTATION & NOTICE BODY */}
                <div className="space-y-4 text-xs text-justify pt-2">
                    <p className="font-bold text-slate-900">
                        Dear Mr./Ms. {details.familyName || "_____________"}:
                    </p>

                    <p>
                        Please be informed that after a review of your service
                        record and work performance for the duration of your
                        Probationary Employment from{" "}
                        <span className="font-bold">{details.hiringDate}</span>{" "}
                        until now, based on records and recommendations of{" "}
                        <span className="font-bold">
                            {details.supervisorName || "_____________"}
                        </span>
                        , your immediate supervisor, management regrets to
                        advise you that you have failed to meet the standards of
                        performance required of you during the period of your
                        probationary employment effective{" "}
                        <span className="font-bold">
                            {details.effectiveDate}
                        </span>
                        .
                    </p>

                    <p>
                        Based on your overall performance during the
                        probationary period, you have failed to meet the
                        expected qualifiers of the program. Please see your
                        actual performance summary below:
                    </p>
                </div>

                {/* PERFORMANCE SUMMARY TABLE */}
                <div className="space-y-2">
                    <div className="font-bold text-xs uppercase">
                        1. Actual Performance Summary
                    </div>

                    {showCategoryTable ? (
                        <table className="w-full border-collapse border border-black text-center text-xs">
                            <thead>
                                <tr className="bg-slate-100">
                                    <th className="border border-black p-2 font-bold w-2/3 text-left">
                                        CATEGORY
                                    </th>
                                    <th className="border border-black p-2 font-bold w-1/3">
                                        AVERAGE SCORE
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {categories.map((category) => (
                                    <tr key={category.name}>
                                        <td className="border border-black p-2 text-left font-medium">
                                            {category.name}
                                        </td>
                                        <td className="border border-black p-2">
                                            {category.average}
                                        </td>
                                    </tr>
                                ))}
                                {hasValue(averageScoreDisplay) && (
                                    <tr className="bg-slate-200 font-bold">
                                        <td className="border border-black p-2 text-left">
                                            Overall Performance Rating
                                        </td>
                                        <td className="border border-black p-2">
                                            {averageScoreDisplay}
                                            {hasValue(scorePercentDisplay)
                                                ? ` (${scorePercentDisplay})`
                                                : ""}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    ) : (
                        <table className="w-full border-collapse border border-black text-center text-xs">
                            <thead>
                                <tr className="bg-slate-100">
                                    <th className="border border-black p-2 font-bold w-[40%]">
                                        RATINGS
                                    </th>
                                    <th className="border border-black p-2 font-bold w-[20%]">
                                        SCORE
                                    </th>
                                    <th className="border border-black p-2 font-bold w-[20%]">
                                        WEIGHTS
                                    </th>
                                    <th className="border border-black p-2 font-bold w-[20%]">
                                        FINAL SCORE
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {summaryRows.map((row) => (
                                    <tr
                                        key={row.label}
                                        className={
                                            row.isOverall
                                                ? "bg-slate-200 font-bold"
                                                : ""
                                        }
                                    >
                                        <td className="border border-black p-2.5 font-medium">
                                            {row.label}
                                        </td>
                                        <td className="border border-black p-2.5">
                                            {row.score}
                                        </td>
                                        <td className="border border-black p-2.5">
                                            {row.weights}
                                        </td>
                                        <td className="border border-black p-2.5">
                                            {row.final_score}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                <div className="border-t-2 border-dashed border-black my-6"></div>

                {/* CLOSING & CLEARANCE */}
                <div className="space-y-4 text-xs text-justify">
                    <p>
                        We thank you for the period you have served the company
                        and wish you success in your future undertaking.
                    </p>

                    <p>
                        Please arrange for the return of any Company property in
                        your possession and proceed to the Human Resources
                        Department to process your clearance.
                    </p>
                </div>

                {/* SIGNATURES: FROM */}
                <div className="pt-4 space-y-8">
                    <div>
                        <p className="font-bold text-xs mb-6">From:</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-center">
                            <SignatureSlot
                                isSigned={isSupervisorSigned}
                                canSign={canSupervisorSign}
                                printedName={details.supervisorName}
                                signatureImg={supervisorSignature}
                                roleKey="supervisor"
                                label="Immediate Supervisor"
                                isBusy={isBusy}
                                signingRole={signingRole}
                                onSign={handleSignEvaluation}
                                hasId={Boolean(actionId)}
                            />

                            <SignatureSlot
                                isSigned={isHrSigned}
                                canSign={canHrSign}
                                printedName={details.hrName}
                                signatureImg={hrSignature}
                                roleKey="hr"
                                label="Human Resources"
                                isBusy={isBusy}
                                signingRole={signingRole}
                                onSign={handleSignEvaluation}
                                hasId={Boolean(actionId)}
                            />
                        </div>
                    </div>

                    {/* RECEIVED AND ACKNOWLEDGED BY */}
                    <div className="pt-2 max-w-sm">
                        <p className="font-bold text-xs mb-6">
                            Received and Acknowledged By:
                        </p>
                        <SignatureSlot
                            isSigned={isEmployeeSigned}
                            canSign={canEmployeeSign}
                            printedName={details.employeeName}
                            signatureImg={employeeSignature}
                            roleKey="employee"
                            label="Signature Over Printed Name"
                            buttonText="Acknowledge & Sign"
                            isBusy={isBusy}
                            signingRole={signingRole}
                            onSign={handleSignEvaluation}
                            hasId={Boolean(actionId)}
                        />
                    </div>
                </div>

                {/* DISCLAIMER */}
                <div className="border-t border-black/30 pt-4 mt-6 font-serif text-[10px] leading-snug text-slate-600">
                    <p className="font-bold text-slate-700 mb-1">Disclaimer:</p>
                    <p className="italic">
                        This document and its contents are the property of
                        EmpireOne BPO Solutions, Inc. and are intended for
                        internal use only. Unauthorized reproduction,
                        disclosure, or distribution of this material, in whole
                        or in part, without prior written permission from the
                        company is strictly prohibited.
                    </p>
                </div>
            </div>
        </div>
    );
}
