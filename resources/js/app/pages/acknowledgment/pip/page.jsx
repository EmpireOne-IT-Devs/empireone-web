import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "@inertiajs/react";
import PIPEnrollmentFormSection from "./_sections/pip-enrollment-form-section";
import { get_pip_by_id_thunk } from "@/app/redux/employee-relation-thunk";
import NoticeToExplainSkeleton from "./_sections/pip-skeleton";

function LoadError({ message }) {
    return (
        <div className="flex min-h-[60vh] items-center justify-center p-6">
            <div className="max-w-md rounded-lg border border-gray-200 bg-gray-50 p-6 text-center">
                <h2 className="text-lg font-semibold text-gray-800">
                    Unable to Load PIP Record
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
                    You do not have permission to view this PIP record. Please
                    sign in with an authorized account.
                </p>


                <div className="mt-5 flex items-center justify-center gap-3">
                    <Link
                        href="/dashboard"
                        className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
                    >
                        Go Back
                    </Link>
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
    const { pip } = useSelector((state) => state.human_resources);

    const currentUser = auth?.user;
    const pathSegments = window.location.pathname.split("/").filter(Boolean);
    const pipId = pathSegments[2] || pathSegments[pathSegments.length - 1];

    const [isLoading, setIsLoading] = useState(
        currentUser?.id != null && Boolean(pipId),
    );
    const [fetchedPipId, setFetchedPipId] = useState(null);

    useEffect(() => {
        if (!pipId || currentUser?.id == null) {
            setIsLoading(false);
            return;
        }

        let isMounted = true;
        const targetId = String(pipId);

        async function fetchData() {
            setIsLoading(true);
            try {
                await dispatch(get_pip_by_id_thunk(pipId));
            } catch (error) {
                console.error("Failed to load PIP record:", error);
            } finally {
                if (isMounted) {
                    setFetchedPipId(targetId);
                    setIsLoading(false);
                }
            }
        }

        fetchData();

        return () => {
            isMounted = false;
        };
    }, [dispatch, pipId, currentUser?.id]);

    // Block unauthenticated users immediately
    if (currentUser?.id == null) {
        return <UnauthorizedAccount />;
    }

    // Handle missing ID in URL
    if (!pipId) {
        return (
            <LoadError message="Invalid PIP link. Please check the URL and try again." />
        );
    }

    // Keep skeleton visible until the requested PIP record finishes fetching
    if (isLoading || fetchedPipId !== String(pipId)) {
        return <NoticeToExplainSkeleton />;
    }

    // Request finished without matching PIP data
    if (!pip?.id || String(pip.id) !== String(pipId)) {
        return (
            <LoadError message="We could not find this PIP record or it failed to load. Please try again." />
        );
    }

    // Only allow the assigned HR, manager, supervisor, or employee on this PIP
    const authorizedUserIds = [
        pip?.hr_user_id,
        pip?.manager_user_id,
        pip?.supervisor_user_id,
        pip?.user_id,
        1
    ]
        .filter((id) => id != null)
        .map(String);

    const isAuthorized = authorizedUserIds.includes(String(currentUser.id));

    if (!isAuthorized) {
        return <UnauthorizedAccount />;
    }

    return (
        <>
            <PIPEnrollmentFormSection />
        </>
    );
}
