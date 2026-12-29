import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "@inertiajs/react";
import moment from "moment";
import PartTimeProbationaryContractSection from "./_sections/part-time-probationary-contract-section";
import FullTimeProbationaryContractSection from "./_sections/full-time-probationary-contract-section";
import FixedTermContract from "./_sections/fixed-term-contract";
import VerifySection from "../_sections/verify-section";
import AgreeSection from "./_sections/agree-section";
import SendContractSection from "./_sections/send-contract-section";
import { get_user_by_id_thunk } from "@/app/redux/app-thunk";

// Add any other role IDs allowed to view contracts (e.g., HR or approvers)
const ALLOWED_ROLES = ["1"];

const CONTRACT_COMPONENTS = {
    probation_part_time: PartTimeProbationaryContractSection,
    probation_full_time: FullTimeProbationaryContractSection,
    fixed_term: FixedTermContract,
};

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
                    Unable to Load Contract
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
                    You do not have permission to view this contract. Please
                    sign in with the authorized account.
                </p>

                <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-900">
                    <p className="font-semibold">Note:</p>
                    <p className="mt-1">
                        Logging in with an <strong>EOGS email</strong> is not
                        authorized to view this contract. The EOGS email is only
                        for company transactions after you are hired. Please log
                        out and sign in using your{" "}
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

function PendingContractNotification({ isOwner, onClose }) {
    return (
        <div
            role="status"
            aria-live="polite"
            className="fixed right-4 top-4 z-40 w-[calc(100%-2rem)] max-w-sm rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-lg"
        >
            <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                    <svg
                        aria-hidden="true"
                        className="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.75}
                        stroke="currentColor"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                        />
                    </svg>
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                        <p className="text-sm font-semibold text-amber-900">
                            Contract Pending
                        </p>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-amber-800">
                        {isOwner
                            ? "Your contract is pending your agreement. Please review the terms carefully and click Agree to proceed."
                            : "This contract is still pending the applicant's signature."}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Dismiss notification"
                    className="shrink-0 rounded-md p-1 text-amber-600 transition-colors hover:bg-amber-100 hover:text-amber-800"
                >
                    <svg
                        aria-hidden="true"
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M6 18 18 6M6 6l12 12"
                        />
                    </svg>
                </button>
            </div>
        </div>
    );
}

export default function Page({ auth }) {
    const dispatch = useDispatch();
    const { user, hr } = useSelector((store) => store.app);

    const user_id = window.location.pathname.split("/")[3];
    const currentUser = auth?.user;
    const isOwner =
        Boolean(user_id) &&
        currentUser?.id != null &&
        String(user_id) === String(currentUser.id);
    const hasAllowedRole =
        currentUser?.role != null &&
        ALLOWED_ROLES.includes(String(currentUser.role));
    const isAuthorized = Boolean(currentUser) && (isOwner || hasAllowedRole);

    const [isLoadingUser, setIsLoadingUser] = useState(
        Boolean(currentUser && user_id && isAuthorized),
    );
    const [fetchedUserId, setFetchedUserId] = useState(null);
    const [isNotificationDismissed, setIsNotificationDismissed] =
        useState(false);

    useEffect(() => {
        setIsNotificationDismissed(false);
    }, [user_id]);

    useEffect(() => {
        if (!user_id || !isAuthorized) {
            setIsLoadingUser(false);
            return;
        }

        let isCancelled = false;
        const targetUserId = String(user_id);

        async function fetchUser() {
            setIsLoadingUser(true);
            try {
                await dispatch(get_user_by_id_thunk(user_id));
            } catch (error) {
                console.error("Failed to load contract details:", error);
            } finally {
                if (!isCancelled) {
                    setFetchedUserId(targetUserId);
                    setIsLoadingUser(false);
                }
            }
        }

        fetchUser();

        return () => {
            isCancelled = true;
        };
    }, [dispatch, user_id, isAuthorized]);

    // Block unauthenticated users immediately
    if (!currentUser) {
        return <UnauthorizedAccount />;
    }

    // Handle missing/invalid ID segment in the URL
    if (!user_id) {
        return (
            <LoadError message="Invalid contract link. Please check the URL and try again." />
        );
    }

    // Block unauthorized users before fetching or showing any employee data
    if (!isAuthorized) {
        return <UnauthorizedAccount />;
    }

    // Wait for the requested user's record (prevents flashing a previous user's contract)
    if (isLoadingUser || fetchedUserId !== String(user_id)) {
        return <LoadingState message="Loading contract..." />;
    }

    const isMatchingUserLoaded =
        user?.id != null && String(user.id) === String(user_id);

    if (!isMatchingUserLoaded) {
        return (
            <LoadError message="We could not load the contract details. Please try again." />
        );
    }

    const signature = user?.account_employee?.signature ?? null;
    const hasSignature = Boolean(signature);

    if (isOwner && !hasSignature) {
        return <VerifySection />;
    }

    const employer_name = `${hr?.personal_information?.first_name ?? ""} ${hr?.personal_information?.last_name ?? ""}`;
    const employer_position = `${hr?.position}`;
    const employer_signature = `${hr?.signature}`;

    const data = {
        user_id: user.id,
        signature,
        employee_name: `${user?.personal_information?.first_name} ${user?.personal_information?.middle_name == null ? "" : user?.personal_information?.middle_name} ${user?.personal_information?.last_name}`,
        first_name: `${user?.personal_information?.first_name}`,
        employer_name,
        employer_position,
        employer_signature,
        allowances: user?.job_offer?.allowances,
        reported_to: `${user?.account_employee?.er_leader?.employee?.personal_information?.first_name} ${user?.account_employee?.er_leader?.employee?.personal_information?.last_name}`,
        contract_signed_at: moment().add(1, "days").format("LLL"),
        residence: `${user?.personal_information?.barangay}  ${user?.personal_information?.city}`,
        province: `${user?.personal_information?.province}`,
        full_address: `${user?.personal_information?.street} ${user?.personal_information?.barangay}  ${user?.personal_information?.city}  ${user?.personal_information?.province}  ${user?.personal_information?.zip_code}`,
        position: `${user?.account_employee?.position}`,
        started_at: `${moment(user?.account_employee?.started_at).format("LL")}`,
        ended_at: `${moment(user?.account_employee?.started_at).add(179, "days").format("LL")}`,
        end_at: `${moment(user?.job_offer?.job_application?.job_posting?.job_requisition?.end_date).format("LL")}`,
        salary: `${user?.job_offer?.salary}`,
        job_requisition:
            user?.job_offer?.job_application?.job_posting?.job_requisition,
    };

    const contractType =
        user?.application?.contract_type ?? "probation_full_time";
    const ContractComponent = CONTRACT_COMPONENTS[contractType];
    const isContractPending = !user?.account_employee?.is_has_contract;

    return (
        <>
            {!isOwner && isContractPending && !isNotificationDismissed && (
                <PendingContractNotification
                    isOwner={isOwner}
                    onClose={() => setIsNotificationDismissed(true)}
                />
            )}

            {ContractComponent && <ContractComponent data={data} />}

            {isOwner && isContractPending && (
                <AgreeSection data={data} user={user} />
            )}

            {!isOwner &&
                user?.application?.final_status === "Sent Documents" && (
                    <SendContractSection props_data={user} />
                )}
        </>
    );
}
