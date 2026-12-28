import Button from "@/app/_components/button";
import Modal from "@/app/_components/modal";
import { setAlert } from "@/app/redux/app-slice";
import { get_my_team_thunk } from "@/app/redux/department-thunk";
import { create_performance_evaluation_service } from "@/app/services/performance-evaluation-service";
import store from "@/app/store/store";
import React, { useMemo, useState } from "react";
import { FcLeave } from "react-icons/fc";
import { useDispatch } from "react-redux";

const PASS_THRESHOLD = 2.5;

function getUrlStatus() {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return params.get("status")?.trim().toLowerCase() ?? "";
}

const SCORE_OPTIONS = [
    { value: 4, label: "4 - Exceed Expectation" },
    { value: 3, label: "3 - Meets Expectation" },
    { value: 2, label: "2 - Needs Improvement" },
    { value: 1, label: "1 - Unsatisfactory" },
];

const DECISION_OPTIONS = [
    { value: "Regularize", label: "Regularize" },
    { value: "None-Regularize", label: "None-Regularize" },
    { value: "Extend", label: "Extend" },
];

const EVALUATION_SECTIONS = [
    {
        key: "attendance",
        title: "ATTENDANCE",
        criteria: [
            {
                key: "on_time_meetings_and_activities",
                label: "Always on time (or even early) for meetings, conferences, and company activities.",
            },
            {
                key: "within_leave_and_time_off_limits",
                label: "Maintains attendance within allowed limits for leaves and time offs.",
            },
            {
                key: "adheres_to_schedules_breaks_and_overtime",
                label: "Adheres to schedules, including breaks and mandatory overtime.",
            },
            {
                key: "notifies_ahead_if_absent_or_late",
                label: "Notifies ahead if absent or late.",
            },
            {
                key: "perfect_attendance_three_months",
                label: "Achieves perfect attendance for at least 3rd Month, excluding approved leaves.",
            },
        ],
    },
    {
        key: "attitude",
        title: "ATTITUDE",
        criteria: [
            {
                key: "cheerful_attitude_benefits_teammates",
                label: "Has a cheerful attitude that benefits teammates.",
            },
            {
                key: "respects_colleagues_consistently",
                label: "Respects colleagues consistently.",
            },
            {
                key: "looks_for_positive_in_every_situation",
                label: "Looks for the positive in every situation.",
            },
            {
                key: "protects_company_reputation_and_culture",
                label: "Does not engage in actions that could affect the reputation or culture of the company.",
            },
            {
                key: "lightens_mood_during_stressful_times",
                label: "Offers a smile or joke to lighten the mood during stressful times.",
            },
            {
                key: "ready_to_share_and_help_others",
                label: "Ready to share and help others.",
            },
            {
                key: "stays_motivated_and_influences_positively",
                label: "Stays motivated and influences the team positively.",
            },
            {
                key: "open_to_feedback_and_constructive_criticism",
                label: "Open to feedback and constructive criticism.",
            },
            {
                key: "reports_to_work_with_positive_attitude",
                label: "Always reports to work with a positive attitude.",
            },
            {
                key: "frequently_has_a_smile_for_others",
                label: "Frequently has a smile for others.",
            },
        ],
    },
    {
        key: "dependability",
        title: "DEPENDABILITY",
        criteria: [
            {
                key: "willing_to_work_beyond_scheduled_hours",
                label: "Willing to work beyond scheduled hours when needed.",
            },
            {
                key: "manages_time_and_meets_deadlines",
                label: "Manages time effectively and consistently meets deadlines.",
            },
            {
                key: "delivers_good_to_great_results",
                label: "Delivers good to great results consistently.",
            },
            {
                key: "cares_about_quality_and_helps_others",
                label: "Cares about the quality of work and always willing to help others.",
            },
        ],
    },
    {
        key: "flexibility",
        title: "FLEXIBILITY",
        criteria: [
            {
                key: "adapts_to_unknown_processes_and_shows_initiative",
                label: "Adapts well to tasks with unknown processes and shows initiative.",
            },
            {
                key: "new_solutions_to_common_problems",
                label: "Can come up with new solutions to common problems.",
            },
            {
                key: "handles_varied_assignments_efficiently",
                label: "Handles a variety of assignments efficiently.",
            },
            {
                key: "identifies_and_implements_efficient_methods",
                label: "Identifies and implements more efficient methods.",
            },
            {
                key: "remains_calm_under_pressure_and_adapts",
                label: "Remains calm under pressure and adapts quickly to changing situations.",
            },
            {
                key: "willing_to_admit_mistakes_and_learn",
                label: "Willing to admit lapses or mistakes and learn from them.",
            },
            {
                key: "takes_ownership_and_accountability",
                label: "Takes ownership and accountability for responsibilities.",
            },
        ],
    },
    {
        key: "interpersonal_skills",
        title: "INTERPERSONAL SKILLS",
        criteria: [
            {
                key: "builds_strong_positive_relationships",
                label: "Builds strong, positive relationships with coworkers.",
            },
            {
                key: "easy_to_get_along_with_and_approachable",
                label: "Is easy to get along with and approachable.",
            },
            {
                key: "shows_genuine_interest_and_values_others",
                label: "Shows genuine interest in others and makes them feel valued.",
            },
            {
                key: "no_superior_attitude_towards_others",
                label: "Does not display a superior attitude towards others.",
            },
            {
                key: "sensitive_and_considerate_of_feelings",
                label: "Is sensitive and considerate of coworkers’ feelings.",
            },
        ],
    },
    {
        key: "teamwork",
        title: "TEAMWORK",
        criteria: [
            {
                key: "actively_listens_and_values_input",
                label: "Actively listens to team members and values their input.",
            },
            {
                key: "encourages_teamwork_and_collaboration",
                label: "Encourages teamwork and collaboration to achieve common goals.",
            },
            {
                key: "offers_assistance_and_advice",
                label: "Offers assistance and advice to teammates when needed.",
            },
            {
                key: "promotes_team_centered_workplace_and_unity",
                label: "Promotes a team-centered workplace and fosters unity.",
            },
            {
                key: "shares_ideas_and_techniques",
                label: "Shares ideas and techniques to help the team improve.",
            },
            {
                key: "cooperates_and_resolves_conflicts_professionally",
                label: "Willing to cooperate with coworkers and resolve conflicts professionally.",
            },
        ],
    },
];

function buildInitialScores() {
    return EVALUATION_SECTIONS.reduce((acc, section) => {
        acc[section.key] = section.criteria.reduce((sectionAcc, item) => {
            sectionAcc[item.key] = null;
            return sectionAcc;
        }, {});
        return acc;
    }, {});
}

export default function PerformanceEvaluationForm({ props_data }) {
    const [scores, setScores] = useState(buildInitialScores);
    const [decision, setDecision] = useState("");
    const [effectiveDate, setEffectiveDate] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [statusMessage, setStatusMessage] = useState("");
    const [open, setOpen] = useState(false);
    const dispatch = useDispatch();

    const status = getUrlStatus();
    const normalizedStatus = String(status || "")
        .trim()
        .toLowerCase();

    const activeEvaluation =
        normalizedStatus === "extended"
            ? props_data?.evaluation_extended || null
            : normalizedStatus === "5th month"
              ? props_data?.evaluation5th || null
              : normalizedStatus === "3rd month"
                ? props_data?.evaluation3th || null
                : props_data?.evaluation_extended ||
                  props_data?.evaluation5th ||
                  props_data?.evaluation3th ||
                  null;

    const evaluationType = activeEvaluation?.evaluation_type ?? "";

    const employeeId = props_data?.employee_id ?? "";
    const position = props_data?.position ?? "";
    const personalInfo = props_data?.personal_information;
    const employeeName = [
        personalInfo?.first_name,
        personalInfo?.middle_name,
        personalInfo?.last_name,
    ]
        .filter(Boolean)
        .join(" ");

    const reset = () => {
        setScores(buildInitialScores());
        setDecision("");
        setEffectiveDate("");
        setStatusMessage("");
    };

    const { averageScore, hasScores } = useMemo(() => {
        const numericScores = Object.values(scores)
            .flatMap((categoryScores) => Object.values(categoryScores))
            .filter((val) => typeof val === "number" && !Number.isNaN(val));

        if (numericScores.length === 0) {
            return { averageScore: "0.00", hasScores: false };
        }
        const sum = numericScores.reduce(
            (total, current) => total + current,
            0,
        );
        return {
            averageScore: (sum / numericScores.length).toFixed(2),
            hasScores: true,
        };
    }, [scores]);

    const isBelowPassing = hasScores && Number(averageScore) < PASS_THRESHOLD;
    const isExtension = decision === "Extend";
    const isNonRegularize = decision === "None-Regularize";
    const needsEffectiveDate = isBelowPassing || isNonRegularize || isExtension;

    const handleScoreChange = (categoryKey, criterionKey, value) => {
        setScores((prev) => ({
            ...prev,
            [categoryKey]: {
                ...prev[categoryKey],
                [criterionKey]: Number(value),
            },
        }));
    };

    const handleDecisionChange = (e) => {
        const nextDecision = e.target.value;
        setDecision(nextDecision);
        if (
            !isBelowPassing &&
            nextDecision !== "None-Regularize" &&
            nextDecision !== "Extend"
        ) {
            setEffectiveDate("");
        }
    };

    const getLocalToday = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    };
    const today = getLocalToday();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatusMessage("");

        if (!decision) {
            setStatusMessage("Please select a decision for this evaluation.");
            return;
        }

        if (needsEffectiveDate && !effectiveDate) {
            setStatusMessage(
                isExtension
                    ? "Please select an effective date for the probation extension."
                    : isNonRegularize
                      ? "Please select the last day of effective date for non-regularization."
                      : `Please select an effective date for scores below ${PASS_THRESHOLD.toFixed(2)}.`,
            );
            return;
        }

        const payload = {
            employee_id: employeeId,
            position,
            evaluation_type: evaluationType,
            scores,
            average_score: Number(averageScore),
            id: activeEvaluation?.id,
            decision,
            effective_date: needsEffectiveDate ? effectiveDate : null,
        };

        setSubmitting(true);
        try {
            await create_performance_evaluation_service(payload);
            await store.dispatch(get_my_team_thunk());
            dispatch(
                setAlert({
                    type: "success",
                    title: "Evaluation Submitted Successfully!",
                    message:
                        "The performance evaluation has been saved and is ready for review.",
                    open: true,
                }),
            );
            setOpen(false);
            reset();
        } catch (err) {
            dispatch(
                setAlert({
                    type: "error",
                    title: "Submission Failed",
                    message:
                        err?.response?.data?.message ||
                        "Failed to submit performance evaluation. Please try again.",
                    open: true,
                }),
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <a
                className="group flex items-center gap-3 w-full px-4 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-black/[0.04] active:bg-black/[0.08] hover:text-gray-900 transition-colors duration-150 cursor-pointer"
                onClick={() => setOpen(true)}
            >
                <FcLeave size={20} /> EVALUATION FORM
            </a>

            <Modal
                width="max-w-7xl"
                isOpen={open}
                onClose={() => {
                    setOpen(false);
                    reset();
                }}
                title="CREATE EVALUATION"
            >
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Top Banner & Header Card */}
                    <div className="sticky -top-3 z-10 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-md">
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-600 px-6 py-3">
                            <h1 className="text-base font-semibold text-white">
                                Performance Evaluation
                            </h1>
                            {evaluationType && (
                                <span className="rounded-full bg-blue-500/80 px-3 py-0.5 text-xs font-medium text-white border border-blue-400">
                                    {evaluationType}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center">
                            {/* Employee Details */}
                            <div className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                                <div>
                                    <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                                        Employee Name
                                    </span>
                                    <p className="text-sm font-semibold text-slate-800">
                                        {employeeName || "—"}
                                    </p>
                                </div>

                                <div>
                                    <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                                        Position
                                    </span>
                                    <p className="text-sm font-semibold text-slate-800">
                                        {position || "—"}
                                    </p>
                                </div>

                                <div>
                                    <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                                        Evaluation Type
                                    </span>
                                    <p className="text-sm font-semibold text-slate-800">
                                        {evaluationType || "—"}
                                    </p>
                                </div>
                            </div>

                            {/* Live Average Score */}
                            <div
                                className={`flex items-center justify-between rounded-lg border px-5 py-2 sm:block sm:text-center min-w-[140px] ${
                                    isBelowPassing
                                        ? "border-rose-300 bg-rose-50"
                                        : "border-slate-200 bg-slate-50"
                                }`}
                            >
                                <div
                                    className={`text-xs font-medium ${
                                        isBelowPassing
                                            ? "text-rose-700"
                                            : "text-blue-700"
                                    }`}
                                >
                                    Average Score
                                </div>
                                <div
                                    className={`text-2xl font-bold ${
                                        isBelowPassing
                                            ? "text-rose-800"
                                            : "text-slate-900"
                                    }`}
                                >
                                    {averageScore}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Evaluation Categories */}
                    {EVALUATION_SECTIONS.map((section) => (
                        <div
                            key={section.key}
                            className="rounded-lg bg-white p-6 shadow-sm border border-slate-200"
                        >
                            <h2 className="border-b border-slate-200 pb-3 text-sm font-bold tracking-wide text-slate-800 uppercase">
                                {section.title}
                            </h2>

                            <div className="divide-y divide-slate-100">
                                {section.criteria.map((criterion) => {
                                    const currentScore =
                                        scores[section.key]?.[criterion.key];
                                    const groupName = `${section.key}__${criterion.key}`;

                                    return (
                                        <div
                                            key={criterion.key}
                                            className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6"
                                        >
                                            <p className="text-sm text-slate-700 lg:max-w-xl">
                                                {criterion.label}
                                            </p>

                                            <div
                                                role="radiogroup"
                                                aria-label={criterion.label}
                                                className="flex flex-wrap gap-2 shrink-0"
                                            >
                                                {SCORE_OPTIONS.map(
                                                    (option, idx) => {
                                                        const inputId = `${groupName}_${option.value}`;
                                                        const isSelected =
                                                            currentScore ===
                                                            option.value;

                                                        return (
                                                            <label
                                                                key={
                                                                    option.value
                                                                }
                                                                htmlFor={
                                                                    inputId
                                                                }
                                                                className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer transition ${
                                                                    isSelected
                                                                        ? "border-blue-600 bg-blue-50 text-blue-800"
                                                                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                                                }`}
                                                            >
                                                                <input
                                                                    id={inputId}
                                                                    type="radio"
                                                                    name={
                                                                        groupName
                                                                    }
                                                                    value={
                                                                        option.value
                                                                    }
                                                                    checked={
                                                                        isSelected
                                                                    }
                                                                    required={
                                                                        idx ===
                                                                        0
                                                                    }
                                                                    onChange={(
                                                                        e,
                                                                    ) =>
                                                                        handleScoreChange(
                                                                            section.key,
                                                                            criterion.key,
                                                                            e
                                                                                .target
                                                                                .value,
                                                                        )
                                                                    }
                                                                    className="h-3.5 w-3.5 accent-blue-600"
                                                                />
                                                                <span>
                                                                    {
                                                                        option.label
                                                                    }
                                                                </span>
                                                            </label>
                                                        );
                                                    },
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}

                    {/* Evaluation Decision */}
                    <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm space-y-2">
                        <label
                            htmlFor="decision"
                            className="block text-sm font-bold tracking-wide text-slate-800 uppercase"
                        >
                            Decision <span className="text-rose-600">*</span>
                        </label>
                        <p className="text-xs text-slate-500">
                            Select the recommendation for this employee&apos;s
                            evaluation.
                        </p>
                        <select
                            id="decision"
                            name="decision"
                            value={decision}
                            onChange={handleDecisionChange}
                            required
                            className="mt-1 block w-full max-w-xs rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        >
                            <option value="" disabled>
                                Select decision...
                            </option>
                            {DECISION_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Effective Date (shown for Non-Regularize, Extend, or score below 2.50) */}
                    {needsEffectiveDate && (
                        <div
                            className={`rounded-lg border p-6 shadow-sm space-y-2 ${
                                isExtension
                                    ? "border-blue-200 bg-blue-50/70"
                                    : "border-rose-200 bg-rose-50/70"
                            }`}
                        >
                            <label
                                htmlFor="effective_date"
                                className={`block text-sm font-bold tracking-wide uppercase ${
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
                                className={`text-xs ${
                                    isExtension
                                        ? "text-blue-700"
                                        : "text-rose-700"
                                }`}
                            >
                                {isExtension
                                    ? "Please provide the effective end date for this probation extension."
                                    : isNonRegularize
                                      ? "Please provide the last day of effective date for this non-regularization decision."
                                      : `Average score is below ${PASS_THRESHOLD.toFixed(2)}. Please provide the effective date for this evaluation.`}
                            </p>
                            <input
                                id="effective_date"
                                name="effective_date"
                                type="date"
                                min={today}
                                value={effectiveDate}
                                onChange={(e) =>
                                    setEffectiveDate(e.target.value)
                                }
                                required
                                className={`mt-1 block w-full max-w-xs rounded-md border bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:ring-2 ${
                                    isExtension
                                        ? "border-blue-300 focus:border-blue-500 focus:ring-blue-500/20"
                                        : "border-rose-300 focus:border-rose-500 focus:ring-rose-500/20"
                                }`}
                            />
                        </div>
                    )}

                    {/* Submit Button */}
                    <div className="space-y-3">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full rounded-md bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
                        >
                            {submitting ? "Submitting..." : "SUBMIT EVALUATION"}
                        </button>

                        {statusMessage && (
                            <p className="text-center text-sm font-medium text-rose-700">
                                {statusMessage}
                            </p>
                        )}
                    </div>
                </form>
            </Modal>
        </>
    );
}
