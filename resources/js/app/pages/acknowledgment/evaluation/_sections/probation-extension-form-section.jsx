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
    extended: "text-blue-800 bg-blue-50 border-blue-200",
    "probation extended": "text-blue-800 bg-blue-50 border-blue-200",
    "extension of probation": "text-blue-800 bg-blue-50 border-blue-200",
    "none-regularize": "text-rose-800 bg-rose-50 border-rose-200",
    "non-regularized": "text-rose-800 bg-rose-50 border-rose-200",
    acknowledged: "text-emerald-800 bg-emerald-50 border-emerald-200",
};

const DEFAULT_HR_DIRECTOR_NAME = "ANTHONY ARAGON";

const DEFAULT_KEY_METRICS = [
    "Average Quality Assurance Score",
    "Attendance and Punctuality",
    "Customer Satisfaction Rating",
];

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

const formatDurationValue = (val, unitSingular, unitPlural) => {
    if (!hasValue(val)) return "";
    const str = String(val).trim();
    const num = Number(str);
    if (Number.isFinite(num)) {
        return num > 0 ? `${num} ${num === 1 ? unitSingular : unitPlural}` : "";
    }
    return str;
};

const computeExtensionDuration = (origDate, newDate) => {
    if (!origDate || !newDate) return "";
    const start = moment(origDate);
    const end = moment(newDate);
    if (!start.isValid() || !end.isValid() || !end.isAfter(start)) return "";

    const months = end.diff(start, "months");
    const afterMonths = start.clone().add(months, "months");
    const days = end.diff(afterMonths, "days");

    const parts = [];
    if (months > 0) {
        parts.push(`${months} ${months === 1 ? "month" : "months"}`);
    }
    if (days > 0) {
        parts.push(`${days} ${days === 1 ? "day" : "days"}`);
    }
    return parts.join(" and ");
};

const getMetricItems = (record) => {
    const raw =
        record?.key_metrics ??
        record?.extension_metrics ??
        record?.metrics ??
        record?.evaluation_metrics;

    const normalizeList = (input) => {
        if (!input) return [];
        if (typeof input === "string") {
            const trimmed = input.trim();
            if (!trimmed) return [];
            try {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed)) return normalizeList(parsed);
            } catch {
                // Fall back to newline- or comma-separated plain text
            }
            return trimmed
                .split(/\r?\n|,/)
                .map((item) => item.trim())
                .filter(Boolean);
        }
        if (Array.isArray(input)) {
            return input
                .map((item) => {
                    if (typeof item === "string") return item.trim();
                    if (item && typeof item === "object") {
                        return String(
                            item.name ??
                                item.label ??
                                item.title ??
                                item.metric ??
                                "",
                        ).trim();
                    }
                    return "";
                })
                .filter(Boolean);
        }
        return [];
    };

    const explicitMetrics = normalizeList(raw);
    if (explicitMetrics.length > 0) return explicitMetrics;

    if (Array.isArray(record?.categories) && record.categories.length > 0) {
        const categoryMetrics = record.categories
            .map((item) => String(item?.name || "").trim())
            .filter(Boolean);
        if (categoryMetrics.length > 0) return categoryMetrics;
    }

    if (record?.scores) {
        let parsedScores = record.scores;
        if (typeof parsedScores === "string") {
            try {
                parsedScores = JSON.parse(parsedScores);
            } catch {
                parsedScores = null;
            }
        }
        if (Array.isArray(parsedScores)) {
            const names = parsedScores
                .map((item) => String(item?.name || "").trim())
                .filter(Boolean);
            if (names.length > 0) return names;
        } else if (parsedScores && typeof parsedScores === "object") {
            const keys = Object.keys(parsedScores)
                .map((key) => formatCategoryLabel(key))
                .filter(Boolean);
            if (keys.length > 0) return keys;
        }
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
    showNameBelowWhenUnsigned = false,
    buttonText = "Sign Evaluation",
    isBusy,
    signingRole,
    onSign,
    hasId,
}) {
    return (
        <div className="flex flex-col items-start justify-end min-h-[78px]">
            <div className="relative w-full border-b border-black pb-1 min-h-[42px] flex items-end justify-start">
                {isSigned ? (
                    <div className="flex flex-col items-start justify-end w-full">
                        {signatureImg && (
                            <img
                                src={signatureImg}
                                alt={`Signature of ${printedName || label}`}
                                className="h-10 max-w-[140px] object-contain -mb-2 pointer-events-none"
                            />
                        )}
                        <span className="font-bold text-slate-900 leading-tight uppercase">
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

            <div className="mt-1 text-left">
                {!isSigned && showNameBelowWhenUnsigned && printedName && (
                    <span className="block text-[11px] font-bold text-slate-900 uppercase leading-tight">
                        {printedName}
                    </span>
                )}
                <span className="text-[10px] block font-semibold text-slate-700">
                    {label}
                </span>
            </div>
        </div>
    );
}

export default function ProbationExtensionFormSection({
    evaluation: evaluationProp = null,
    data: dataProp = null,
    onSign = null,
    isSubmitting: submittingProp = false,
}) {
    const pageProps = usePage().props;
    const user = pageProps?.auth?.user;
    const currentUserId = user?.id ?? user?.account_employee?.user_id ?? null;
    const { evaluation } = useSelector((state) => state.human_resources);
    const personal_information = evaluation?.employee?.personal_information
 console.log('evaluation',evaluation?.employee?.personal_information)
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

    const designation =
        record?.designation ||
        record?.position ||
        record?.employee?.position ||
        employeeInfo?.position ||
        "";

    const homeAddress =
        record?.home_address ||
        record?.address ||
        employeeInfo?.home_address ||
        employeeInfo?.current_address ||
        employeeInfo?.permanent_address ||
        employeeInfo?.address ||
        record?.employee?.address ||
        [
            employeeInfo?.street_address ?? employeeInfo?.street,
            employeeInfo?.barangay,
            employeeInfo?.city ?? employeeInfo?.municipality,
            employeeInfo?.province ?? employeeInfo?.state,
            employeeInfo?.zip_code ?? employeeInfo?.postal_code,
        ]
            .filter(Boolean)
            .join(", ") ||
        "";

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
        DEFAULT_HR_DIRECTOR_NAME;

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

    // Probation extension dates, duration, reason, and metrics
    const rawStartDate =
        record?.hiring_date ||
        record?.started_at ||
        record?.probation_start_date ||
        record?.start_date ||
        employeeInfo?.date_hired ||
        null;

    const rawOriginalEndDate =
        record?.original_end_date ||
        record?.probation_end_date ||
        record?.end_date ||
        null;

    const rawNewEndDate =
        record?.new_end_date ||
        record?.extended_end_date ||
        record?.extension_end_date ||
        record?.effective_date ||
        null;

    const extensionDuration =
        record?.extension_duration ||
        record?.extension_period ||
        record?.duration ||
        formatDurationValue(record?.extension_months, "month", "months") ||
        formatDurationValue(record?.extension_days, "day", "days") ||
        computeExtensionDuration(rawOriginalEndDate, rawNewEndDate);

    const extensionReason =
        record?.extension_reason ||
        record?.reason ||
        record?.remarks ||
        record?.comments ||
        "";

    const metricItems = getMetricItems(record);
    const keyMetrics =
        metricItems.length > 0 ? metricItems : DEFAULT_KEY_METRICS;

    const details = {
        date: formatDate(
            record?.date || record?.updated_at || record?.created_at,
        ),
        employeeName: employeeFullName,
        familyName,
        designation,
        homeAddress,
        startDate: formatDate(rawStartDate),
        originalEndDate: formatDate(rawOriginalEndDate),
        extensionDuration,
        newEndDate: formatDate(rawNewEndDate),
        extensionReason,
        supervisorName: supervisorFullName,
        hrName: hrFullName,
    };

    const currentStatus = isEmployeeSigned
        ? "Acknowledged"
        : isHrSigned
          ? record?.decision || "Awaiting Employee Acknowledgment"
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

            <div className="w-full max-w-[850px] bg-white border border-slate-300 shadow-xl p-8 md:p-10 space-y-6 print:border-none print:shadow-none print:p-6 text-xs leading-relaxed">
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

                {/* Logo & Title */}
                <div className="space-y-4">
                    <img
                        src="/images/E1CXlogo.png"
                        alt="EmpireOneCX Logo"
                        className="max-h-16 object-contain"
                    />
                    <h1 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                        Notice of Extension of Probationary Period
                    </h1>
                </div>

                {/* Date */}
                <p className="text-slate-900 font-medium">{details.date}</p>

                {/* Recipient Block */}
                <div className="space-y-0.5 text-slate-900">
                    <p className="font-bold uppercase">
                        {details.employeeName || "_____________"}
                    </p>
                    <p>{details.designation || "_____________"}</p>
                    <p>{details.homeAddress || "_____________"}</p>
                </div>

                {/* Salutation & Body */}
                <div className="space-y-4 text-justify pt-2">
                    <p className="font-bold text-slate-900">
                        Dear Mr./Ms. {details.familyName || "_____________"}:
                    </p>

                    <p>
                        This is to formally inform you that your probationary
                        period, which commenced on{" "}
                        <span className="font-semibold">
                            {details.startDate}
                        </span>{" "}
                        and was originally set to end on{" "}
                        <span className="font-semibold">
                            {details.originalEndDate}
                        </span>
                        , will be <span className="font-bold">extended</span>{" "}
                        for a period of{" "}
                        <span className="font-semibold">
                            {details.extensionDuration || "_____________"}
                        </span>
                        , ending on{" "}
                        <span className="font-semibold">
                            {details.newEndDate}
                        </span>
                        .
                    </p>

                    <p>
                        The extension is due to{" "}
                        <span className="font-semibold">
                            {details.extensionReason || "_____________"}
                        </span>
                        . This will allow you additional time to meet the
                        performance standards and behavioral expectations
                        required for regularization.
                    </p>

                    <div className="space-y-2">
                        <p>
                            During this extension period, your performance will
                            continue to be monitored and evaluated based on the
                            following key metrics:
                        </p>
                        <ul className="list-disc pl-8 space-y-1 text-left">
                            {keyMetrics.map((metric, index) => (
                                <li key={`${metric}-${index}`}>{metric}</li>
                            ))}
                        </ul>
                    </div>

                    <p>
                        Please be reminded that the outcome of this extension
                        will determine your eligibility for regular employment
                        with <span className="font-bold">EmpireOneCX</span>.
                    </p>

                    <p>
                        We encourage you to take this opportunity to address the
                        areas for improvement discussed during your performance
                        review. Your immediate supervisor and the HR Department
                        will provide the necessary support and guidance.
                    </p>

                    <p>
                        Kindly sign below to acknowledge receipt and
                        understanding of this notice.
                    </p>

                    <p>
                        On behalf of{" "}
                        <span className="font-bold">
                            EMPIREONE BPO SOLUTIONS, INC.
                        </span>
                    </p>
                </div>

                {/* Signatures: Issued By / Noted By */}
                <div className="pt-4 space-y-8">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-10">
                        <div>
                            <p className="font-semibold text-xs mb-4">
                                Issued By:
                            </p>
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
                        </div>

                        <div>
                            <p className="font-semibold text-xs mb-4">
                                Noted by:
                            </p>
                            <SignatureSlot
                                isSigned={isHrSigned}
                                canSign={canHrSign}
                                printedName={details.hrName}
                                signatureImg={hrSignature}
                                roleKey="hr"
                                label="HR Director"
                                showNameBelowWhenUnsigned={true}
                                isBusy={isBusy}
                                signingRole={signingRole}
                                onSign={handleSignEvaluation}
                                hasId={Boolean(actionId)}
                            />
                        </div>
                    </div>

                    {/* Received and Acknowledged By */}
                    <div className="pt-2 max-w-sm">
                        <p className="font-bold text-xs mb-4">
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

                {/* Disclaimer */}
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