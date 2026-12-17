import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import EvaluationFormSection from "./_sections/evaluation-form-section";
import store from "@/app/store/store";
import { get_performance_evaluation_by_id_thunk } from "@/app/redux/employee-relation-thunk";

function EvaluationSkeleton() {
    return (
        <div
            className="min-h-screen bg-slate-100 px-3 py-6 sm:px-6"
            role="status"
            aria-label="Loading evaluation"
        >
            {/* Top Action Toolbar Skeleton */}
            <div className="mx-auto mb-4 flex max-w-[820px] animate-pulse flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="h-3.5 w-12 rounded bg-slate-200" />
                    <span className="h-4 w-px bg-slate-200" />
                    <div className="h-3.5 w-24 rounded bg-slate-200" />
                    <div className="h-4 w-20 rounded-full bg-slate-100" />
                </div>
                <div className="flex items-center gap-2">
                    <div className="h-7 w-36 rounded-lg bg-slate-200" />
                    <div className="h-7 w-16 rounded-lg bg-slate-100" />
                </div>
            </div>

            {/* Formal Document Sheet Skeleton */}
            <div className="mx-auto max-w-[820px] animate-pulse bg-white px-6 py-8 shadow-sm ring-1 ring-slate-200 sm:px-10 sm:py-10">
                {/* Centered Underlined Title */}
                <div className="mb-6 flex justify-center">
                    <div className="border-b-2 border-slate-300 px-4 pb-1.5">
                        <div className="h-5 w-52 rounded bg-slate-200 sm:w-60" />
                    </div>
                </div>

                {/* 2x4 Bordered Metadata Grid */}
                <div className="mb-4 overflow-hidden border-[1.5px] border-slate-300">
                    <div className="grid grid-cols-2 border-b border-slate-300 sm:grid-cols-4">
                        {[0, 1, 2, 3].map((idx) => (
                            <div
                                key={idx}
                                className={`px-2.5 py-2.5 ${
                                    idx < 3 ? "border-r border-slate-300" : ""
                                } ${
                                    idx < 2
                                        ? "border-b border-slate-300 sm:border-b-0"
                                        : ""
                                } ${idx === 1 ? "border-r-0 sm:border-r" : ""}`}
                            >
                                <div className="h-2 w-20 max-w-full rounded bg-slate-100" />
                                <div className="mt-1.5 h-3.5 w-28 max-w-full rounded bg-slate-200" />
                            </div>
                        ))}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4">
                        {[0, 1, 2, 3].map((idx) => (
                            <div
                                key={idx}
                                className={`px-2.5 py-2.5 ${
                                    idx < 3 ? "border-r border-slate-300" : ""
                                } ${
                                    idx < 2
                                        ? "border-b border-slate-300 sm:border-b-0"
                                        : ""
                                } ${idx === 1 ? "border-r-0 sm:border-r" : ""}`}
                            >
                                <div className="h-2 w-16 max-w-full rounded bg-slate-100" />
                                <div className="mt-1.5 h-3.5 w-24 max-w-full rounded bg-slate-200" />
                            </div>
                        ))}
                    </div>
                </div>

                {/* First Italic Notice Line */}
                <div className="mb-3 h-3 w-4/5 rounded bg-slate-100" />

                {/* Evaluation Summary Box */}
                <div className="mb-4 border-[1.5px] border-slate-300 p-4">
                    <div className="mb-3 h-3.5 w-52 rounded bg-slate-200" />
                    <div className="rounded-md border border-slate-200 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <div className="h-2.5 w-24 rounded bg-slate-100" />
                                <div className="h-4 w-28 rounded bg-slate-200" />
                            </div>
                            <div className="h-5 w-40 rounded-full bg-slate-200" />
                        </div>
                        <div className="mt-3 flex items-end justify-between gap-2">
                            <div className="space-y-1.5">
                                <div className="h-5 w-24 rounded bg-slate-200" />
                                <div className="h-2.5 w-32 rounded bg-slate-100" />
                            </div>
                            <div className="h-3 w-36 rounded bg-slate-100" />
                        </div>
                    </div>
                </div>

                {/* Second Italic Notice Line */}
                <div className="mb-3 h-3 w-3/4 rounded bg-slate-100" />

                {/* Detailed Score Breakdown Box */}
                <div className="mb-4 border-[1.5px] border-slate-300 p-4 sm:p-5">
                    <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-2.5">
                        <div className="h-3.5 w-40 rounded bg-slate-200" />
                        <div className="h-5 w-20 rounded border border-slate-200 bg-slate-50" />
                    </div>

                    <div className="space-y-3">
                        {[0, 1, 2].map((section) => (
                            <div
                                key={section}
                                className="border border-slate-200"
                            >
                                <div className="flex items-center justify-between bg-slate-50 px-3 py-2">
                                    <div className="flex items-center gap-2">
                                        <div className="h-3 w-28 rounded bg-slate-200" />
                                        <div className="h-2.5 w-16 rounded bg-slate-100" />
                                    </div>
                                    <div className="h-3 w-16 rounded bg-slate-200" />
                                </div>
                                <div className="divide-y divide-slate-100 border-t border-slate-200 px-3.5">
                                    {[0, 1, 2].map((row) => (
                                        <div
                                            key={row}
                                            className="flex items-center justify-between gap-4 py-2"
                                        >
                                            <div className="h-2.5 w-3/5 rounded bg-slate-100" />
                                            <div className="h-4 w-10 rounded bg-slate-200" />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Closing Statement */}
                <div className="mb-8 space-y-2">
                    <div className="h-2.5 w-full rounded bg-slate-100" />
                    <div className="h-2.5 w-11/12 rounded bg-slate-100" />
                    <div className="h-2.5 w-2/3 rounded bg-slate-100" />
                </div>

                {/* 2x3 Centered Signature Grid */}
                <div className="space-y-9 pb-6">
                    {[0, 1].map((row) => (
                        <div
                            key={row}
                            className="grid grid-cols-3 gap-x-6 sm:gap-x-10"
                        >
                            {[0, 1, 2].map((col) => (
                                <div
                                    key={col}
                                    className="flex flex-col items-center justify-end"
                                >
                                    <div className="h-12" />
                                    <div className="mb-1.5 h-3 w-24 max-w-full rounded bg-slate-200" />
                                    <div className="w-full border-t-[1.5px] border-slate-300 pt-1.5 flex justify-center">
                                        <div className="h-2.5 w-20 max-w-full rounded bg-slate-100" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>

                {/* Bottom Dashed Rule */}
                <div className="border-b border-dashed border-slate-300" />
            </div>

            {/* Bottom Reviewer Actions Panel Skeleton */}
            <div className="mx-auto mt-5 max-w-[820px] animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="space-y-1.5">
                        <div className="h-3.5 w-32 rounded bg-slate-200" />
                        <div className="h-2.5 w-56 max-w-full rounded bg-slate-100" />
                    </div>
                    <div className="h-5 w-24 rounded-full bg-slate-100" />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-3">
                        <div className="h-9 w-full rounded-lg bg-slate-100" />
                        <div className="flex gap-2">
                            <div className="h-8 flex-1 rounded-lg bg-slate-200" />
                            <div className="h-8 w-20 rounded-lg bg-slate-100" />
                        </div>
                    </div>
                    <div className="h-[76px] w-full rounded-lg bg-slate-100" />
                </div>
            </div>

            <span className="sr-only">Loading performance evaluation...</span>
        </div>
    );
}

export default function Page() {
    const { evaluation } = useSelector((state) => state.human_resources);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let isActive = true;
        const evaluationId = window.location.pathname.split("/")[3];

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
            <EvaluationFormSection />
        </div>
    );
}
