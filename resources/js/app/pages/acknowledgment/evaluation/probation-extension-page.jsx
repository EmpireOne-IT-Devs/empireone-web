import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import store from "@/app/store/store";
import { get_performance_evaluation_by_id_thunk } from "@/app/redux/employee-relation-thunk";
import ProbationExtensionFormSection from "./_sections/probation-extension-form-section";

function EvaluationSkeleton() {
    return (
        <div
            className="flex min-h-screen w-full flex-col items-center justify-center bg-slate-100 px-4 py-8 font-sans text-slate-900"
            role="status"
            aria-label="Loading probation extension notice"
        >
            {/* Formal Notice Sheet Skeleton */}
            <div className="w-full max-w-[850px] animate-pulse space-y-6 border border-slate-300 bg-white p-8 text-xs leading-relaxed shadow-xl md:p-10">
                {/* Top Navigation Bar Skeleton */}
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                    <div className="h-8 w-28 rounded-lg border border-slate-200 bg-slate-100" />
                    <div className="flex items-center gap-2">
                        <div className="h-8 w-20 rounded-lg border border-slate-200 bg-slate-100" />
                        <div className="h-7 w-44 rounded-md border border-slate-200 bg-slate-200" />
                    </div>
                </div>

                {/* Logo & Title Skeleton */}
                <div className="space-y-4">
                    <div className="h-16 w-40 rounded bg-slate-200" />
                    <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
                </div>

                {/* Date Skeleton */}
                <div className="h-3.5 w-32 rounded bg-slate-200" />

                {/* Recipient Block Skeleton */}
                <div className="space-y-2">
                    <div className="h-3.5 w-56 max-w-full rounded bg-slate-200" />
                    <div className="h-3 w-44 max-w-full rounded bg-slate-100" />
                    <div className="h-3 w-72 max-w-full rounded bg-slate-100" />
                </div>

                {/* Salutation & Body Paragraphs Skeleton */}
                <div className="space-y-4 pt-2">
                    <div className="h-3.5 w-44 rounded bg-slate-200" />

                    {/* Paragraph 1: Probation dates & extension duration */}
                    <div className="space-y-2">
                        <div className="h-3 w-full rounded bg-slate-100" />
                        <div className="h-3 w-[96%] rounded bg-slate-100" />
                        <div className="h-3 w-2/3 rounded bg-slate-100" />
                    </div>

                    {/* Paragraph 2: Reason for extension */}
                    <div className="space-y-2">
                        <div className="h-3 w-full rounded bg-slate-100" />
                        <div className="h-3 w-5/6 rounded bg-slate-100" />
                    </div>

                    {/* Key Metrics List Skeleton */}
                    <div className="space-y-2">
                        <div className="h-3 w-11/12 rounded bg-slate-100" />
                        <div className="h-3 w-24 rounded bg-slate-100" />
                        <div className="space-y-2 pl-5 pt-1">
                            {[0, 1, 2].map((idx) => (
                                <div
                                    key={idx}
                                    className="flex items-center gap-2.5"
                                >
                                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                                    <div
                                        className={`h-3 rounded bg-slate-200 ${
                                            idx === 0
                                                ? "w-56 max-w-full"
                                                : idx === 1
                                                  ? "w-48 max-w-full"
                                                  : "w-52 max-w-full"
                                        }`}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Paragraph 3: Eligibility reminder */}
                    <div className="space-y-2">
                        <div className="h-3 w-11/12 rounded bg-slate-100" />
                        <div className="h-3 w-1/3 rounded bg-slate-100" />
                    </div>

                    {/* Paragraph 4: Support & guidance */}
                    <div className="space-y-2">
                        <div className="h-3 w-full rounded bg-slate-100" />
                        <div className="h-3 w-3/4 rounded bg-slate-100" />
                    </div>

                    {/* Closing lines */}
                    <div className="h-3 w-3/5 rounded bg-slate-100" />
                    <div className="h-3 w-64 max-w-full rounded bg-slate-200" />
                </div>

                {/* Signatures Skeleton */}
                <div className="space-y-8 pt-4">
                    {/* Issued By & Noted By */}
                    <div className="grid grid-cols-1 gap-10 sm:grid-cols-2">
                        <div>
                            <div className="mb-4 h-3 w-16 rounded bg-slate-200" />
                            <div className="flex min-h-[78px] flex-col items-start justify-end">
                                <div className="flex min-h-[42px] w-full items-end justify-start border-b border-slate-300 pb-1">
                                    <div className="mb-0.5 h-6 w-28 rounded-md bg-slate-100" />
                                </div>
                                <div className="mt-1.5">
                                    <div className="h-2.5 w-32 rounded bg-slate-200" />
                                </div>
                            </div>
                        </div>

                        <div>
                            <div className="mb-4 h-3 w-16 rounded bg-slate-200" />
                            <div className="flex min-h-[78px] flex-col items-start justify-end">
                                <div className="flex min-h-[42px] w-full items-end justify-start border-b border-slate-300 pb-1">
                                    <div className="mb-0.5 h-6 w-28 rounded-md bg-slate-100" />
                                </div>
                                <div className="mt-1.5 space-y-1">
                                    <div className="h-3 w-36 rounded bg-slate-200" />
                                    <div className="h-2.5 w-20 rounded bg-slate-100" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Received and Acknowledged By */}
                    <div className="max-w-sm pt-2">
                        <div className="mb-4 h-3 w-48 rounded bg-slate-200" />
                        <div className="flex min-h-[78px] flex-col items-start justify-end">
                            <div className="flex min-h-[42px] w-full items-end justify-start border-b border-slate-300 pb-1">
                                <div className="mb-0.5 h-6 w-32 rounded-md bg-slate-100" />
                            </div>
                            <div className="mt-1.5">
                                <div className="h-2.5 w-44 rounded bg-slate-200" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Disclaimer Skeleton */}
                <div className="mt-6 space-y-1.5 border-t border-slate-200 pt-4">
                    <div className="mb-1 h-2.5 w-16 rounded bg-slate-200" />
                    <div className="h-2.5 w-full rounded bg-slate-100" />
                    <div className="h-2.5 w-11/12 rounded bg-slate-100" />
                    <div className="h-2.5 w-2/5 rounded bg-slate-100" />
                </div>
            </div>

            <span className="sr-only">
                Loading probation extension notice...
            </span>
        </div>
    );
}

export default function ProbationExtensionPage() {
    const { evaluation } = useSelector((state) => state.human_resources);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    useEffect(() => {
        let isActive = true;
        const evaluationId = window.location.pathname.split("/")[4];

        async function fetchEvaluation() {
            if (!evaluationId) {
                setError("Missing evaluation ID in the URL.");
                setLoading(false);
                return;
            }

            setLoading(true);
            setError(null);

            try {
                const result = await store.dispatch(
                    get_performance_evaluation_by_id_thunk(evaluationId),
                );

                // Handles Redux Toolkit rejected actions without breaking plain thunks
                if (result?.meta?.requestStatus === "rejected" && isActive) {
                    setError(
                        result?.error?.message || "Failed to load evaluation.",
                    );
                }
            } catch (err) {
                if (isActive) {
                    setError(err?.message || "Failed to load evaluation.");
                }
            } finally {
                if (isActive) {
                    setLoading(false);
                }
            }
        }

        fetchEvaluation();

        return () => {
            isActive = false;
        };
    }, []);

    if (loading) {
        return <EvaluationSkeleton />;
    }

    if (error || !evaluation?.id) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
                <div className="w-full max-w-md border-[1.5px] border-slate-900 bg-white p-6 text-center shadow-sm">
                    <h1 className="inline-block border-b-2 border-slate-900 px-2 pb-1 text-sm font-bold uppercase tracking-[0.12em] text-slate-900">
                        Evaluation Unavailable
                    </h1>
                    <p className="mt-3 text-xs leading-relaxed text-slate-600">
                        {error ||
                            "The requested evaluation could not be found."}
                    </p>
                    <a
                        href="/evaluations"
                        className="mt-5 inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                    >
                        Back to Evaluations
                    </a>
                </div>
            </div>
        );
    }

    return (
        <div>
            <ProbationExtensionFormSection />
        </div>
    );
}