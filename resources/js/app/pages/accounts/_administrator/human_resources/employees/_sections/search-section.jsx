import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { router } from "@inertiajs/react";
import Input from "@/app/_components/input";
import ExportEmployeeSection from "./export-employee-section";
import AddEmployeeSection from "./add-employee-section";

const getSupervisorName = (sup) => {
    if (!sup) return "N/A";
    if (typeof sup === "string") return sup;

    const info =
        sup?.leader?.user?.personal_information ||
        sup?.personal_information ||
        sup?.user?.personal_information ||
        sup?.er_leader?.personal_information ||
        sup?.department_manager?.personal_information;

    const fullName = [info?.first_name, info?.last_name]
        .filter(Boolean)
        .join(" ")
        .trim();

    return (
        fullName ||
        sup?.leader?.user?.name ||
        sup?.user?.name ||
        sup?.name ||
        "N/A"
    );
};

const getLeaderId = (sup) =>
    sup?.id ?? sup?.leader_id ?? sup?.er_leader_id ?? sup?.leader?.id ?? "";

const getAccountName = (row) =>
    row?.account?.name || row?.account?.description || row?.account || "";

const getInitialParams = () => {
    if (typeof window === "undefined") {
        return {
            search: "",
            department_id: "",
            account_id: "",
            location_id: "",
            supervisor_id: "",
            second_level_id: "",
        };
    }

    const params = new URLSearchParams(window.location.search);
    return {
        search: params.get("search") || "",
        department_id: params.get("department_id") || "",
        account_id: params.get("account_id") || "",
        location_id: params.get("location_id") || "",
        supervisor_id: params.get("supervisor_id") || "",
        second_level_id: params.get("second_level_id") || "",
    };
};

export function SearchSection({ onSearch, value, onChange, onSubmit }) {
    const getInitialSearchValue = () => {
        if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            return params.get("search") || "";
        }
        return "";
    };

    const [internalTerm, setInternalTerm] = useState("");
    const searchTerm = value !== undefined ? value : internalTerm;

    useEffect(() => {
        if (value === undefined) {
            setInternalTerm(getInitialSearchValue());
        }
    }, [value]);

    const handleChange = (e) => {
        if (onChange) {
            onChange(e.target.value);
        } else {
            setInternalTerm(e.target.value);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        if (onSubmit) {
            onSubmit(searchTerm);
            return;
        }

        if (onSearch) {
            onSearch(searchTerm);
        }

        const currentParams =
            typeof window !== "undefined"
                ? Object.fromEntries(
                      new URLSearchParams(window.location.search),
                  )
                : {};

        const updatedParams = {
            ...currentParams,
            search: searchTerm,
            page: 1,
        };

        if (!searchTerm) {
            delete updatedParams.search;
        }

        router.get(window.location.pathname, updatedParams, {
            preserveState: true,
            replace: true,
        });
    };

    return (
        <form onSubmit={handleSubmit} className="flex items-end gap-2.5 w-1/3">
            <div className="flex-1">
                <Input
                    label="Search Employees..."
                    name="search"
                    className="w-full"
                    value={searchTerm}
                    onChange={handleChange}
                    placeholder="Name, dept, account, site, supervisor..."
                />
            </div>
            <button
                className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 transition-colors h-[42px] font-medium cursor-pointer shrink-0"
                type="submit"
            >
                Search
            </button>
        </form>
    );
}

export default function EmployeesTableSection({ onSearch }) {
    const { employees } = useSelector((store) => store.human_resources);
    const { data } = useSelector((store) => store.app);

    const app_data = data || {};

    const [searchTerm, setSearchTerm] = useState("");
    const [departmentId, setDepartmentId] = useState("");
    const [accountId, setAccountId] = useState("");
    const [locationId, setLocationId] = useState("");
    const [supervisorId, setSupervisorId] = useState("");
    const [secondLevelId, setSecondLevelId] = useState("");

    useEffect(() => {
        const initial = getInitialParams();
        setSearchTerm(initial.search);
        setDepartmentId(initial.department_id);
        setAccountId(initial.account_id);
        setLocationId(initial.location_id);
        setSupervisorId(initial.supervisor_id);
        setSecondLevelId(initial.second_level_id);
    }, []);

    const updateUrlParams = (nextFilters) => {
        if (typeof window === "undefined") return;

        const currentParams = Object.fromEntries(
            new URLSearchParams(window.location.search),
        );

        const updatedParams = {
            ...currentParams,
            ...nextFilters,
            page: 1,
        };

        Object.keys(updatedParams).forEach((key) => {
            if (
                updatedParams[key] === "" ||
                updatedParams[key] === null ||
                updatedParams[key] === undefined
            ) {
                delete updatedParams[key];
            }
        });

        router.get(window.location.pathname, updatedParams, {
            preserveState: true,
            replace: true,
        });
    };

    const handleSearchSubmit = (term) => {
        const trimmed = term.trim();
        if (onSearch) {
            onSearch(trimmed);
        }
        updateUrlParams({ search: trimmed });
    };

    const handleDepartmentChange = (value) => {
        setDepartmentId(value);
        updateUrlParams({ department_id: value });
    };

    const handleAccountChange = (value) => {
        setAccountId(value);
        updateUrlParams({ account_id: value });
    };

    const handleLocationChange = (value) => {
        setLocationId(value);
        updateUrlParams({ location_id: value });
    };

    const handleSupervisorChange = (value) => {
        setSupervisorId(value);
        updateUrlParams({ supervisor_id: value });
    };

    const handleSecondLevelChange = (value) => {
        setSecondLevelId(value);
        updateUrlParams({ second_level_id: value });
    };

    const clearFilters = () => {
        setSearchTerm("");
        setDepartmentId("");
        setAccountId("");
        setLocationId("");
        setSupervisorId("");
        setSecondLevelId("");
        if (onSearch) {
            onSearch("");
        }
        updateUrlParams({
            search: "",
            department_id: "",
            account_id: "",
            location_id: "",
            supervisor_id: "",
            second_level_id: "",
        });
    };

    const rows = employees?.data || [];

    const filterOptions = useMemo(() => {
        const normalizeOptions = (list) => {
            const map = new Map();
            (Array.isArray(list) ? list : []).forEach((item) => {
                if (!item || typeof item !== "object") return;
                const id = item.id;
                const label = item.name || item.description;
                if (id !== undefined && id !== null && label) {
                    map.set(String(id), { id: String(id), label });
                }
            });
            return [...map.values()].sort((a, b) =>
                a.label.localeCompare(b.label),
            );
        };

        const addOption = (list, id, label) => {
            if (!id || !label || label === "N/A") return;
            const key = String(id);
            if (!list.some((item) => item.id === key)) {
                list.push({ id: key, label });
            }
        };

        const departments = normalizeOptions(app_data?.departments);
        const accounts = normalizeOptions(app_data?.accounts);
        const locations = normalizeOptions(app_data?.locations);

        const leadersMap = new Map();
        const addLeader = (id, label) => {
            const cleanLabel = String(label || "").trim();
            if (!id || !cleanLabel || cleanLabel === "N/A") return;

            const idKey = String(id);
            const nameKey = cleanLabel.toLowerCase().replace(/\s+/g, " ");

            const alreadyExists = [...leadersMap.values()].some(
                (item) => item.id === idKey || item.nameKey === nameKey,
            );

            if (!alreadyExists) {
                leadersMap.set(idKey, {
                    id: idKey,
                    label: cleanLabel,
                    nameKey,
                });
            }
        };

        (Array.isArray(app_data?.leaders) ? app_data.leaders : []).forEach(
            (leader) =>
                addLeader(getLeaderId(leader), getSupervisorName(leader)),
        );

        rows.forEach((row) => {
            addOption(departments, row?.department?.id, row?.department?.name);
            addOption(accounts, row?.account_id, getAccountName(row));
            addOption(locations, row?.location?.id, row?.location?.name);

            addLeader(
                getLeaderId(row?.reporting_to),
                getSupervisorName(row?.reporting_to),
            );

            const second = row?.department_manager?.second_level_manager;
            addLeader(getLeaderId(second), getSupervisorName(second));
        });

        const sortByLabel = (list) =>
            list.sort((a, b) => a.label.localeCompare(b.label));

        const leaders = [...leadersMap.values()].map(({ id, label }) => ({
            id,
            label,
        }));

        return {
            departments: sortByLabel(departments),
            accounts: sortByLabel(accounts),
            locations: sortByLabel(locations),
            leaders: sortByLabel(leaders),
        };
    }, [app_data, rows]);

    const filteredCount = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();

        return rows.filter((row) => {
            const fullName = [
                row?.personal_information?.first_name,
                row?.personal_information?.middle_name,
                row?.personal_information?.last_name,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();
            const department = (row?.department?.name || "").toLowerCase();
            const account = getAccountName(row).toLowerCase();
            const site = (row?.location?.name || "").toLowerCase();
            const immediateSupervisor = getSupervisorName(row?.reporting_to);
            const secondLevel = getSupervisorName(
                row?.department_manager?.second_level_manager,
            );

            if (
                q &&
                !fullName.includes(q) &&
                !department.includes(q) &&
                !account.includes(q) &&
                !site.includes(q) &&
                !immediateSupervisor.toLowerCase().includes(q) &&
                !secondLevel.toLowerCase().includes(q)
            ) {
                return false;
            }

            if (
                departmentId &&
                String(row?.department_id ?? row?.department?.id ?? "") !==
                    String(departmentId)
            ) {
                return false;
            }

            if (
                accountId &&
                String(row?.account_id ?? row?.account?.id ?? "") !==
                    String(accountId)
            ) {
                return false;
            }

            if (
                locationId &&
                String(row?.location_id ?? row?.location?.id ?? "") !==
                    String(locationId)
            ) {
                return false;
            }

            if (
                supervisorId &&
                String(getLeaderId(row?.reporting_to)) !== String(supervisorId)
            ) {
                return false;
            }

            if (
                secondLevelId &&
                String(
                    getLeaderId(row?.department_manager?.second_level_manager),
                ) !== String(secondLevelId)
            ) {
                return false;
            }

            return true;
        }).length;
    }, [
        rows,
        searchTerm,
        departmentId,
        accountId,
        locationId,
        supervisorId,
        secondLevelId,
    ]);

    const hasActiveFilters =
        Boolean(searchTerm.trim()) ||
        Boolean(departmentId) ||
        Boolean(accountId) ||
        Boolean(locationId) ||
        Boolean(supervisorId) ||
        Boolean(secondLevelId);

    return (
        <div className="w-full space-y-3">
            {/* Consolidated Search, Filters, Export & Add Toolbar */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-3">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                    <SearchSection
                        value={searchTerm}
                        onChange={setSearchTerm}
                        onSubmit={handleSearchSubmit}
                        onSearch={onSearch}
                    />

                    <div className="flex items-center gap-2.5 shrink-0">
                        <ExportEmployeeSection
                            locationId={locationId || null}
                        />
                        <AddEmployeeSection />
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <select
                            value={departmentId}
                            onChange={(e) =>
                                handleDepartmentChange(e.target.value)
                            }
                            aria-label="Filter by Department"
                            className="h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        >
                            <option value="">All Departments</option>
                            {filterOptions.departments.map((dept) => (
                                <option key={dept.id} value={dept.id}>
                                    {dept.label}
                                </option>
                            ))}
                        </select>

                        <select
                            value={accountId}
                            onChange={(e) =>
                                handleAccountChange(e.target.value)
                            }
                            aria-label="Filter by Account"
                            className="h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        >
                            <option value="">All Accounts</option>
                            {filterOptions.accounts.map((acc) => (
                                <option key={acc.id} value={acc.id}>
                                    {acc.label}
                                </option>
                            ))}
                        </select>

                        <select
                            value={locationId}
                            onChange={(e) =>
                                handleLocationChange(e.target.value)
                            }
                            aria-label="Filter by Site"
                            className="h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        >
                            <option value="">All Sites</option>
                            {filterOptions.locations.map((loc) => (
                                <option key={loc.id} value={loc.id}>
                                    {loc.label}
                                </option>
                            ))}
                        </select>

                        <select
                            value={supervisorId}
                            onChange={(e) =>
                                handleSupervisorChange(e.target.value)
                            }
                            aria-label="Filter by Immediate Supervisor"
                            className="h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        >
                            <option value="">All Immediate Supervisors</option>
                            {filterOptions.leaders.map((leader) => (
                                <option key={leader.id} value={leader.id}>
                                    {leader.label}
                                </option>
                            ))}
                        </select>

                        <select
                            value={secondLevelId}
                            onChange={(e) =>
                                handleSecondLevelChange(e.target.value)
                            }
                            aria-label="Filter by Second Level"
                            className="h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        >
                            <option value="">All Second Levels</option>
                            {filterOptions.leaders.map((leader) => (
                                <option key={leader.id} value={leader.id}>
                                    {leader.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span>
                            Showing{" "}
                            <strong className="text-slate-800">
                                {filteredCount}
                            </strong>{" "}
                            of{" "}
                            <strong className="text-slate-800">
                                {rows.length}
                            </strong>
                        </span>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                                Clear filters
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
