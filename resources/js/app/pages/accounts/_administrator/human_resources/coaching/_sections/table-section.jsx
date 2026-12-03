import React, { useMemo, useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { router } from "@inertiajs/react";
import Table from "@/app/_components/table";
// import MenuSection from "./menu-section";

export default function TableSection({ isloading }) {
    const { reaches } = useSelector((store) => store.human_resources);
    const { data } = useSelector((store) => store.app);

    // Get search, supervisor_id, account_id, location_id & status params from URL
    const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : "",
    );
    const urlSearch = params.get("search") || "";
    const selectedSupervisorId = params.get("supervisor_id") || "";
    const selectedAccountId = params.get("account_id") || "";
    const selectedLocationId = params.get("location_id") || "";
    const selectedStatus = params.get("status") || "";

    const [searchInput, setSearchInput] = useState(urlSearch);
    const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);
    const isFirstRender = useRef(true);
    const lastPushedSearch = useRef(urlSearch);

    // Sync input only if URL search changes externally (e.g. browser back/forward)
    useEffect(() => {
        if (urlSearch !== lastPushedSearch.current) {
            lastPushedSearch.current = urlSearch;
            setSearchInput(urlSearch);
            setDebouncedSearch(urlSearch);
        }
    }, [urlSearch]);

    // Safely extract array from reaches (supports paginator or nested Axios response)
    const rawData = Array.isArray(reaches?.data)
        ? reaches.data
        : Array.isArray(reaches?.data?.data)
          ? reaches.data.data
          : Array.isArray(reaches)
            ? reaches
            : [];

    // Extract unique supervisors
    const supervisors = useMemo(() => {
        const leadersList = Array.isArray(data?.leaders) ? data.leaders : [];
        const seen = new Set();

        return leadersList
            .map((leader) => {
                const supervisorUserId = leader?.user_id ?? leader?.user?.id;
                const fullName =
                    leader?.user?.name ||
                    [
                        leader?.user?.personal_information?.first_name,
                        leader?.user?.personal_information?.last_name,
                    ]
                        .filter(Boolean)
                        .join(" ")
                        .trim();

                return {
                    id: leader?.id,
                    user_id: supervisorUserId,
                    name: fullName || `Leader #${leader?.id}`,
                };
            })
            .filter((sup) => {
                if (!sup.user_id || seen.has(sup.user_id)) return false;
                seen.add(sup.user_id);
                return true;
            })
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [data?.leaders]);

    // Extract unique accounts from Redux (data.accounts) or rawData
    const accounts = useMemo(() => {
        const map = new Map();

        if (Array.isArray(data?.accounts)) {
            data.accounts.forEach((acc) => {
                if (acc?.id) {
                    map.set(String(acc.id), acc.name || `Account #${acc.id}`);
                }
            });
        }

        rawData.forEach((item) => {
            if (item?.account_id && !map.has(String(item.account_id))) {
                map.set(
                    String(item.account_id),
                    item?.account?.name || `Account #${item.account_id}`,
                );
            }
        });

        return Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [data?.accounts, rawData]);

    // Extract unique locations from Redux (data.locations) or item.employee
    const locations = useMemo(() => {
        const map = new Map();

        if (Array.isArray(data?.locations)) {
            data.locations.forEach((loc) => {
                if (loc?.id) {
                    map.set(
                        String(loc.id),
                        loc.name || loc.location_name || `Location #${loc.id}`,
                    );
                }
            });
        }

        rawData.forEach((item) => {
            const locId =
                item?.employee?.location_id ??
                item?.employee?.location?.id ??
                item?.location_id ??
                item?.location?.id;
            const locName =
                item?.employee?.location?.name ??
                item?.employee?.location?.location_name ??
                item?.location?.name;

            if (locId && !map.has(String(locId))) {
                map.set(String(locId), locName || `Location #${locId}`);
            }
        });

        return Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [data?.locations, rawData]);

    const handleFilterChange = (key, value) => {
        const nextParams = new URLSearchParams(
            typeof window !== "undefined" ? window.location.search : "",
        );

        if (value) {
            nextParams.set(key, value);
        } else {
            nextParams.delete(key);
        }

        // Clear selected supervisor when switching accounts
        if (key === "account_id") {
            nextParams.delete("supervisor_id");
        }

        // Reset pagination when changing filters
        nextParams.delete("page");

        const queryString = nextParams.toString();
        const url = queryString
            ? `/accounts/administrator/human_resources/coaching?${queryString}`
            : "/accounts/administrator/human_resources/coaching";

        router.visit(url, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    // Delay search execution until 500ms after user stops typing
    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        const timer = setTimeout(() => {
            const trimmed = searchInput.trim();
            setDebouncedSearch(trimmed);

            if (trimmed !== lastPushedSearch.current) {
                lastPushedSearch.current = trimmed;
                handleFilterChange("search", trimmed);
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [searchInput]);

    const columns = [
        { header: "ID", accessor: "id" },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <span>Employee Name</span>
                    <input
                        type="text"
                        aria-label="Search Employee Name"
                        placeholder="Search name..."
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === "Enter") {
                                const trimmed = searchInput.trim();
                                setDebouncedSearch(trimmed);
                                if (trimmed !== lastPushedSearch.current) {
                                    lastPushedSearch.current = trimmed;
                                    handleFilterChange("search", trimmed);
                                }
                            }
                        }}
                        className={`w-32 rounded border px-1.5 py-0.5 text-xs font-normal normal-case focus:border-sky-500 focus:outline-none ${
                            searchInput
                                ? "border-sky-500 bg-sky-50 text-sky-700 font-medium"
                                : "border-gray-300 bg-white text-gray-600"
                        }`}
                    />
                </div>
            ),
            accessor: "employee_name",
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <span>Supervisor</span>
                    <select
                        aria-label="Filter by Supervisor"
                        value={selectedSupervisorId}
                        onChange={(e) =>
                            handleFilterChange("supervisor_id", e.target.value)
                        }
                        onClick={(e) => e.stopPropagation()}
                        className={`rounded border px-1.5 py-0.5 text-xs font-normal normal-case focus:border-sky-500 focus:outline-none ${
                            selectedSupervisorId
                                ? "border-sky-500 bg-sky-50 text-sky-700 font-medium"
                                : "border-gray-300 bg-white text-gray-600"
                        }`}
                    >
                        <option value="">All</option>
                        {supervisors.map((sup) => (
                            <option
                                key={sup.user_id}
                                value={String(sup.user_id)}
                            >
                                {sup.name}
                            </option>
                        ))}
                    </select>
                </div>
            ),
            accessor: "supervisor_name",
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <span>Account & Date</span>
                    <select
                        aria-label="Filter by Account"
                        value={selectedAccountId}
                        onChange={(e) =>
                            handleFilterChange("account_id", e.target.value)
                        }
                        onClick={(e) => e.stopPropagation()}
                        className={`rounded border px-1.5 py-0.5 text-xs font-normal normal-case focus:border-sky-500 focus:outline-none ${
                            selectedAccountId
                                ? "border-sky-500 bg-sky-50 text-sky-700 font-medium"
                                : "border-gray-300 bg-white text-gray-600"
                        }`}
                    >
                        <option value="">All</option>
                        {accounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                                {acc.name}
                            </option>
                        ))}
                    </select>
                </div>
            ),
            accessor: "session_details",
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <span>Location</span>
                    <select
                        aria-label="Filter by Location"
                        value={selectedLocationId}
                        onChange={(e) =>
                            handleFilterChange("location_id", e.target.value)
                        }
                        onClick={(e) => e.stopPropagation()}
                        className={`rounded border px-1.5 py-0.5 text-xs font-normal normal-case focus:border-sky-500 focus:outline-none ${
                            selectedLocationId
                                ? "border-sky-500 bg-sky-50 text-sky-700 font-medium"
                                : "border-gray-300 bg-white text-gray-600"
                        }`}
                    >
                        <option value="">All</option>
                        {locations.map((loc) => (
                            <option key={loc.id} value={loc.id}>
                                {loc.name}
                            </option>
                        ))}
                    </select>
                </div>
            ),
            accessor: "location",
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <span>Status</span>
                    <select
                        aria-label="Filter by Status"
                        value={selectedStatus}
                        onChange={(e) =>
                            handleFilterChange("status", e.target.value)
                        }
                        onClick={(e) => e.stopPropagation()}
                        className={`rounded border px-1.5 py-0.5 text-xs font-normal normal-case focus:border-sky-500 focus:outline-none ${
                            selectedStatus
                                ? "border-sky-500 bg-sky-50 text-sky-700 font-medium"
                                : "border-gray-300 bg-white text-gray-600"
                        }`}
                    >
                        <option value="">All</option>
                        <option value="PENDING">PENDING</option>
                        <option value="ACKNOWLEDGED">ACKNOWLEDGE</option>
                    </select>
                </div>
            ),
            accessor: "status",
        },
        { header: "Action", accessor: "action" },
    ];

    const search_terms = debouncedSearch.trim().toLowerCase();

    // Filter & Format Data (only runs after debouncedSearch updates)
    const formattedReaches = rawData
        .filter((item) => {
            const empName =
                `${item?.first_name || ""} ${item?.last_name || ""}`.toLowerCase();
            const empId = String(item?.employee_id || "").toLowerCase();
            const supFullName = [
                item?.supervisor_first_name,
                item?.supervisor_last_name,
            ]
                .filter(Boolean)
                .join(" ")
                .trim()
                .toLowerCase();
            const email = (item?.employee_email || "").toLowerCase();
            const accountName = (item?.account?.name || "").toLowerCase();
            const accountId = String(item?.account_id ?? "").toLowerCase();
            const locationName = (
                item?.employee?.location?.name ||
                item?.location?.name ||
                ""
            ).toLowerCase();
            const itemStatus = (item?.status || "PENDING").toUpperCase();

            const itemSupervisorUserId =
                item?.supervisor_user_id ?? item?.supervisor_id ?? "";
            const itemLocationId =
                item?.employee?.location_id ??
                item?.employee?.location?.id ??
                item?.location_id ??
                item?.location?.id ??
                "";

            const matchesSupervisor =
                !selectedSupervisorId ||
                String(itemSupervisorUserId) === String(selectedSupervisorId);

            const matchesAccount =
                !selectedAccountId ||
                String(item?.account_id ?? "") === String(selectedAccountId);

            const matchesLocation =
                !selectedLocationId ||
                !itemLocationId ||
                String(itemLocationId) === String(selectedLocationId);

            const matchesStatus =
                !selectedStatus || itemStatus === selectedStatus.toUpperCase();

            const matchesSearch =
                !search_terms ||
                empName.includes(search_terms) ||
                empId.includes(search_terms) ||
                supFullName.includes(search_terms) ||
                email.includes(search_terms) ||
                accountName.includes(search_terms) ||
                accountId.includes(search_terms) ||
                locationName.includes(search_terms);

            return (
                matchesSupervisor &&
                matchesAccount &&
                matchesLocation &&
                matchesStatus &&
                matchesSearch
            );
        })
        .map((item) => {
            const empFullName =
                [item?.first_name, item?.last_name].filter(Boolean).join(" ") ||
                "N/A";
            const supFullName =
                [item?.supervisor_first_name, item?.supervisor_last_name]
                    .filter(Boolean)
                    .join(" ") || "N/A";
            const itemLocationId =
                item?.employee?.location_id ??
                item?.employee?.location?.id ??
                item?.location_id ??
                item?.location?.id;
            const matchedLocation = locations.find(
                (loc) => String(loc.id) === String(itemLocationId),
            );

            return {
                id: item?.id,
                employee_name: (
                    <div>
                        <div className="font-semibold text-slate-800">
                            {empFullName}
                        </div>
                        <div className="text-xs text-slate-500">
                            {item?.employee_email || "N/A"}
                        </div>
                        <div className="text-xs text-slate-400">
                            ID: {item?.employee_id || "N/A"}
                        </div>
                    </div>
                ),
                supervisor_name: (
                    <div>
                        <div className="font-medium text-slate-700">
                            {supFullName}
                        </div>
                        <div className="text-xs text-slate-500">
                            {item?.supervisor_email || "N/A"}
                        </div>
                    </div>
                ),
                session_details: (
                    <div>
                        <div className="font-medium text-slate-800">
                            {item?.account?.name ||
                                (item?.account_id
                                    ? `Account ID: ${item.account_id}`
                                    : "N/A")}
                        </div>
                        <div className="text-xs text-slate-500">
                            {item?.date_of_session
                                ? new Date(
                                      item.date_of_session,
                                  ).toLocaleDateString()
                                : "N/A"}
                        </div>
                    </div>
                ),
                location: (
                    <div className="font-medium text-slate-700">
                        {item?.employee?.location?.name ||
                            item?.location?.name ||
                            matchedLocation?.name ||
                            (itemLocationId
                                ? `Location #${itemLocationId}`
                                : "N/A")}
                    </div>
                ),
                status: (
                    <span
                        className={`inline-block px-2.5 py-1 text-xs font-bold rounded-full ${
                            item?.status === "ACKNOWLEDGED"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                        }`}
                    >
                        {item?.status || "PENDING"}
                    </span>
                ),
                // action: <MenuSection props_data={item} />,
            };
        });

    return (
        <div className="w-full">
            <Table
                isloading={isloading}
                columns={columns}
                data={formattedReaches}
            />
        </div>
    );
}