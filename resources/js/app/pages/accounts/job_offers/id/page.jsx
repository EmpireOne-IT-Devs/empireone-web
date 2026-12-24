import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import AgentOfferLetterPreview from "./jo_documents/agent-document";
import FixedTermJobOffer from "./jo_documents/fixed-term-job-offer";
import ApprovedJOSection from "./jo_documents/approved-jo-section";
import AcceptJobOfferSection from "./_sections/accept-job-offer-section";
import VerifySection from "./_sections/verify-section";
import { get_job_offer_by_id_thunk } from "@/app/redux/applicant-thunk";
import { get_user_by_id_thunk } from "@/app/redux/app-thunk";
import { Link } from "@inertiajs/react";

// Add any other role IDs allowed to view offers (e.g., HR or approvers)
const ALLOWED_ROLES = ["1"];

function LoadingState({ message = "Loading..." }) {
    return (
        <div
            className="flex min-h-[60vh] items-center justify-center p-6"
            role="status"
            aria-live="polite"
        >
            <div className="flex flex-col items-center gap-3 text-center">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
                <p className="text-sm font-medium text-gray-600">{message}</p>
            </div>
        </div>
    );
}

function LoadError({ message }) {
    return (
        <div className="flex min-h-[60vh] items-center justify-center p-6">
            <div className="max-w-md rounded-lg border border-gray-200 bg-gray-50 p-6 text-center">
                <h2 className="text-lg font-semibold text-gray-800">
                    Unable to Load Offer
                </h2>
                <p className="mt-2 text-sm text-gray-600">{message}</p>
                <div className="mt-5 flex items-center justify-center gap-3">
                    <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                    >
                        Go Back
                    </button>
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                        Retry
                    </button>
                </div>
            </div>
        </div>
    );
}

function UnauthorizedAccount() {
    return (
        <div className="flex min-h-[60vh] items-center justify-center p-6">
            <div className="max-w-md rounded-lg border border-red-200 bg-red-50 p-6 text-center">
                <h2 className="text-lg font-semibold text-red-800">
                    Unauthorized Account
                </h2>
                <p className="mt-2 text-sm text-red-700">
                    You do not have permission to view this job offer. Please
                    sign in with the authorized account.
                </p>

                <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-900">
                    <p className="font-semibold">Note:</p>
                    <p className="mt-1">
                        Logging in with an <strong>EOGS email</strong> is not
                        authorized to view this job offer. The EOGS email is
                        only for company transactions after you are hired.
                        Please log out and sign in using your{" "}
                        <strong>personal email address</strong>.
                    </p>
                </div>

                <div className="mt-5 flex items-center justify-center gap-3">
                    <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
                    >
                        Go Back
                    </button>
                    <Link
                        method="post"
                        href={route("logout")}
                        as="button"
                        className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
                    >
                        Logout
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default function Page({ auth }) {
    const dispatch = useDispatch();
    const { job_offer } = useSelector((store) => store.applicants);
    const { user } = useSelector((store) => store.app);

    const currentUser = auth?.user;
    const [isLoadingOffer, setIsLoadingOffer] = useState(Boolean(currentUser));
    const [isLoadingUser, setIsLoadingUser] = useState(true);
    const [fetchedUserId, setFetchedUserId] = useState(null);

    const isOwner =
        job_offer?.user_id != null &&
        currentUser?.id != null &&
        String(job_offer.user_id) === String(currentUser.id);
    const hasAllowedRole =
        currentUser?.role != null &&
        ALLOWED_ROLES.includes(String(currentUser.role));
    const isAuthorized = Boolean(currentUser) && (isOwner || hasAllowedRole);

    useEffect(() => {
        const jobOfferId = window.location.pathname.split("/")[4];
        if (!jobOfferId || currentUser?.id == null) {
            setIsLoadingOffer(false);
            return;
        }

        let isCancelled = false;

        async function fetchJobOffer() {
            setIsLoadingOffer(true);
            try {
                await dispatch(get_job_offer_by_id_thunk(jobOfferId));
            } catch (error) {
                console.error("Failed to load job offer:", error);
            } finally {
                if (!isCancelled) {
                    setIsLoadingOffer(false);
                }
            }
        }

        fetchJobOffer();

        return () => {
            isCancelled = true;
        };
    }, [dispatch, currentUser?.id]);

    useEffect(() => {
        if (isLoadingOffer || !job_offer?.user_id || !isAuthorized) {
            return;
        }

        let isCancelled = false;
        const targetUserId = String(job_offer.user_id);

        async function fetchApplicantUser() {
            setIsLoadingUser(true);
            try {
                await dispatch(get_user_by_id_thunk(job_offer.user_id));
            } catch (error) {
                console.error("Failed to load user details:", error);
            } finally {
                if (!isCancelled) {
                    setFetchedUserId(targetUserId);
                    setIsLoadingUser(false);
                }
            }
        }

        fetchApplicantUser();

        return () => {
            isCancelled = true;
        };
    }, [dispatch, isLoadingOffer, job_offer?.user_id, isAuthorized]);

    // Block unauthenticated users immediately
    if (!currentUser) {
        return <UnauthorizedAccount />;
    }

    // Wait for the offer before checking ownership so valid owners don't see a flash
    if (isLoadingOffer) {
        return <LoadingState message="Loading job offer..." />;
    }

    // Offer fetch completed without returning a record
    if (!job_offer?.user_id) {
        return (
            <LoadError message="We could not find this job offer or it failed to load. Please try again." />
        );
    }

    // Block signed-in users who are neither the owner nor an allowed role
    if (!isAuthorized) {
        return <UnauthorizedAccount />;
    }

    // Wait for the matching applicant record to finish fetching (prevents stale signature flash)
    if (isLoadingUser || fetchedUserId !== String(job_offer.user_id)) {
        return <LoadingState message="Loading applicant details..." />;
    }

    const isMatchingUserLoaded =
        user?.id != null && String(user.id) === String(job_offer.user_id);

    if (!isMatchingUserLoaded) {
        return (
            <LoadError message="We could not load the applicant details for this job offer. Please try again." />
        );
    }

    const signature = user?.account_employee?.signature;
    const hasSignature = Boolean(signature);
    const isPending = job_offer?.status === "Pending";
    const isInReview = job_offer?.status === "In Review";
    const employmentType =
        job_offer?.job_application?.job_posting?.job_requisition
            ?.employment_type;
    const isFixedTerm = employmentType === "Fixed Term/Project-Based";

    if (isOwner && isPending && !hasSignature) {
        return <VerifySection />;
    }

    const OfferComponent = isFixedTerm
        ? FixedTermJobOffer
        : AgentOfferLetterPreview;

    return (
        <>
            <OfferComponent
                name="Agent Offer"
                type="offer"
                applicant_signature={signature}
            />

            {hasSignature && isOwner && isPending && <AcceptJobOfferSection />}

            {isInReview && <ApprovedJOSection props_data={job_offer} />}
        </>
    );
}
