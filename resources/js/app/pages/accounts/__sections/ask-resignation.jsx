import React, { useState } from "react";
import {
    FiChevronRight as ChevronRight,
    FiChevronLeft as ChevronLeft,
    FiPaperclip as Paperclip,
    FiX as X,
} from "react-icons/fi";

const RESIGNATION_TYPES = [
    {
        value: "standard_30_days",
        label: "Standard (30-Day Notice)",
        desc: "Standard notice period per company policy",
    },
    {
        value: "immediate",
        label: "Immediate Resignation",
        desc: "Effective immediately due to urgent circumstances",
    },
    {
        value: "shortened_notice",
        label: "Shortened Notice",
        desc: "Less than 30 days (subject to management approval)",
    },
];

const RESIGNATION_REASONS = [
    "Career Growth / New Opportunity",
    "Compensation & Benefits",
    "Personal / Family Matters",
    "Health Reasons",
    "Relocation / Commute",
    "Going Back to School",
    "Work Environment / Schedule",
    "Other",
];

const STEPS = ["type", "date", "reason", "details", "attachments"];

export default function AskResignation({ onBackToMenu }) {
    const [step, setStep] = useState("type");
    const [resignationType, setResignationType] = useState("");
    const [lastWorkingDay, setLastWorkingDay] = useState("");
    const [reason, setReason] = useState("");
    const [details, setDetails] = useState("");
    const [attachment, setAttachment] = useState(null);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    const currentStepIndex = STEPS.indexOf(step);
    const totalSteps = STEPS.length;

    const today = new Date().toISOString().split("T")[0];

    const resetForm = () => {
        setStep("type");
        setResignationType("");
        setLastWorkingDay("");
        setReason("");
        setDetails("");
        setAttachment(null);
    };

    const goNext = () => {
        if (currentStepIndex < totalSteps - 1) {
            setStep(STEPS[currentStepIndex + 1]);
        }
    };

    const goPrev = () => {
        if (currentStepIndex > 0) {
            setStep(STEPS[currentStepIndex - 1]);
        } else if (onBackToMenu) {
            onBackToMenu();
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0] || null;
        setAttachment(file);
        e.target.value = "";
    };

    const isFormValid =
        Boolean(resignationType) &&
        Boolean(lastWorkingDay) &&
        Boolean(reason) &&
        Boolean(details.trim());

    const getTypeLabel = () =>
        RESIGNATION_TYPES.find((t) => t.value === resignationType)?.label ||
        resignationType;

    const handleSubmit = async () => {
        if (!isFormValid) return;

        setIsSubmitting(true);
        try {
            const formData = new FormData();
            formData.append("resignation_type", resignationType);
            formData.append("last_working_day", lastWorkingDay);
            formData.append("reason", reason);
            formData.append("details", details.trim());
            if (attachment) {
                formData.append("resignation_letter", attachment);
            }

            // TODO: Replace with your actual Laravel API service call
            // await submit_resignation_service(formData);
            console.log(
                "Submitting resignation:",
                Object.fromEntries(formData.entries())
            );

            await new Promise((resolve) => setTimeout(resolve, 600));

            setIsSuccess(true);
            resetForm();
        } catch (error) {
            console.error("Resignation Error:", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    // SUCCESS STATE
    if (isSuccess) {
        return (
            <div className="p-4 flex-1 bg-slate-50 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-12 h-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-xl font-bold">
                    ✓
                </div>
                <p className="text-sm font-semibold text-slate-800">
                    Resignation Submitted
                </p>
                <p className="text-xs text-slate-500">
                    Your request has been forwarded to HR and your immediate
                    supervisor for processing.
                </p>
                <button
                    onClick={() => {
                        setIsSuccess(false);
                        onBackToMenu?.();
                    }}
                    className="mt-2 px-4 py-2 bg-rose-600 text-white text-xs font-medium rounded-lg hover:bg-rose-700 transition-colors"
                >
                    Back to Menu
                </button>
            </div>
        );
    }

    return (
        <div className="p-4 flex-1 overflow-y-auto bg-slate-50 flex flex-col">
            {/* Progress Header */}
            <div className="mb-4">
                <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
                    <button
                        type="button"
                        onClick={goPrev}
                        className="inline-flex items-center gap-0.5 text-rose-600 hover:text-rose-700 font-medium"
                    >
                        <ChevronLeft size={14} />
                        Back
                    </button>
                    <span>
                        Step {currentStepIndex + 1} of {totalSteps}
                    </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-rose-600 transition-all duration-300"
                        style={{
                            width: `${((currentStepIndex + 1) / totalSteps) * 100}%`,
                        }}
                    />
                </div>
            </div>

            {/* STEP 1: RESIGNATION TYPE */}
            {step === "type" && (
                <div className="flex flex-col gap-2 flex-1">
                    <p className="text-sm font-semibold text-slate-800 mb-1">
                        Select resignation type *
                    </p>
                    {RESIGNATION_TYPES.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            onClick={() => {
                                setResignationType(item.value);
                                setStep("date");
                            }}
                            className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between ${
                                resignationType === item.value
                                    ? "bg-rose-50 border-rose-400"
                                    : "bg-white border-slate-200 hover:border-rose-300"
                            }`}
                        >
                            <div>
                                <p className="text-sm font-semibold text-slate-800">
                                    {item.label}
                                </p>
                                <p className="text-xs text-slate-500">
                                    {item.desc}
                                </p>
                            </div>
                            <ChevronRight
                                size={15}
                                className="text-slate-400 shrink-0"
                            />
                        </button>
                    ))}
                </div>
            )}

            {/* STEP 2: LAST WORKING DAY */}
            {step === "date" && (
                <div className="flex flex-col gap-3 flex-1">
                    <div>
                        <p className="text-sm font-semibold text-slate-800">
                            Proposed Last Working Day *
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Select your intended final day of work.
                        </p>
                    </div>
                    <input
                        type="date"
                        required
                        min={today}
                        value={lastWorkingDay}
                        onChange={(e) => setLastWorkingDay(e.target.value)}
                        className="w-full bg-white border border-slate-200 focus:border-rose-500 focus:ring-2 focus:ring-rose-200 rounded-lg px-3 py-2.5 text-sm outline-none text-slate-700"
                    />
                    <button
                        type="button"
                        disabled={!lastWorkingDay}
                        onClick={goNext}
                        className="mt-auto w-full py-2.5 rounded-lg text-sm font-medium bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                        Next
                    </button>
                </div>
            )}

            {/* STEP 3: PRIMARY REASON */}
            {step === "reason" && (
                <div className="flex flex-col gap-2 flex-1">
                    <p className="text-sm font-semibold text-slate-800 mb-1">
                        Primary reason for leaving *
                    </p>
                    {RESIGNATION_REASONS.map((item) => (
                        <button
                            key={item}
                            type="button"
                            onClick={() => {
                                setReason(item);
                                setStep("details");
                            }}
                            className={`w-full text-left p-3 rounded-xl border text-sm transition-all flex items-center justify-between ${
                                reason === item
                                    ? "bg-rose-50 border-rose-400 text-rose-700 font-medium"
                                    : "bg-white border-slate-200 hover:border-rose-300 text-slate-700"
                            }`}
                        >
                            <span>{item}</span>
                            <ChevronRight
                                size={15}
                                className="text-slate-400 shrink-0"
                            />
                        </button>
                    ))}
                </div>
            )}

            {/* STEP 4: DETAILS */}
            {step === "details" && (
                <div className="flex flex-col gap-3 flex-1">
                    <div>
                        <p className="text-sm font-semibold text-slate-800">
                            Additional Details *
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Briefly explain your reason or any turnover notes.
                        </p>
                    </div>
                    <textarea
                        required
                        autoFocus
                        rows={6}
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        placeholder="Share your message to HR / your supervisor..."
                        className="w-full bg-white border border-slate-200 focus:border-rose-500 focus:ring-2 focus:ring-rose-200 rounded-lg px-3 py-2.5 text-sm outline-none text-slate-700 resize-none"
                    />
                    <button
                        type="button"
                        disabled={!details.trim()}
                        onClick={goNext}
                        className="mt-auto w-full py-2.5 rounded-lg text-sm font-medium bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                        Next
                    </button>
                </div>
            )}

            {/* STEP 5: ATTACHMENT (OPTIONAL) & REVIEW */}
            {step === "attachments" && (
                <div className="flex flex-col gap-3 flex-1">
                    <p className="text-sm font-semibold text-slate-800">
                        Resignation Letter & Review
                    </p>

                    <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs space-y-1 text-slate-600">
                        <p>
                            <span className="font-semibold text-slate-800">
                                Type:
                            </span>{" "}
                            {getTypeLabel()}
                        </p>
                        <p>
                            <span className="font-semibold text-slate-800">
                                Last Day:
                            </span>{" "}
                            {lastWorkingDay}
                        </p>
                        <p>
                            <span className="font-semibold text-slate-800">
                                Reason:
                            </span>{" "}
                            {reason}
                        </p>
                    </div>

                    <div>
                        <label className="w-full border-2 border-dashed border-slate-300 hover:border-rose-400 bg-white rounded-xl p-4 flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors">
                            <Paperclip size={18} className="text-rose-600" />
                            <span className="text-xs font-medium text-slate-700">
                                Upload signed resignation letter (optional)
                            </span>
                            <span className="text-[11px] text-slate-400">
                                PDF, DOCX, or Image
                            </span>
                            <input
                                type="file"
                                accept=".pdf,.doc,.docx,image/*"
                                onChange={handleFileChange}
                                className="hidden"
                            />
                        </label>

                        {attachment && (
                            <div className="mt-2">
                                <span className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-md px-2.5 py-1 text-[11px] text-slate-600">
                                    <span className="truncate max-w-[180px]">
                                        {attachment.name}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setAttachment(null)}
                                        className="text-slate-400 hover:text-red-500"
                                        aria-label="Remove file"
                                    >
                                        <X size={12} />
                                    </button>
                                </span>
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        disabled={isSubmitting || !isFormValid}
                        onClick={handleSubmit}
                        className="mt-auto w-full bg-rose-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-rose-700 disabled:opacity-50 transition-colors shadow-sm"
                    >
                        {isSubmitting ? "Submitting..." : "Submit Resignation"}
                    </button>
                </div>
            )}
        </div>
    );
}