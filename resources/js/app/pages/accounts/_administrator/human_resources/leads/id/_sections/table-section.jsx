import Table from "@/app/_components/table";
import React, { useMemo } from "react";
import { useSelector } from "react-redux";

export default function TableSection() {
    const { leader } = useSelector((store) => store.human_resources);
    const subordinates = leader?.data?.subordinates ?? [];

    const columns = [
        { header: "Employee ID", accessor: "employee_id" },
        { header: "Fullname", accessor: "name" },
        { header: "Position", accessor: "position" },
        { header: "Department", accessor: "department" },
        { header: "Immediate Supervisor", accessor: "immediate_supervisor" },
        { header: "Next Level Manager", accessor: "second_level_manager" },
        { header: "Account", accessor: "account" },
    ];

    const groupedBySupervisor = useMemo(() => {
        const groups = subordinates.reduce((acc, res) => {
            const supInfo = res?.er_leader?.employee?.personal_information;
            const supervisorName =
                [supInfo?.first_name, supInfo?.last_name]
                    .filter(Boolean)
                    .join(" ") || "Unassigned Supervisor";

            const groupKey = res?.er_leader?.employee?.id ?? supervisorName;

            if (!acc[groupKey]) {
                acc[groupKey] = {
                    supervisorName,
                    rows: [],
                };
            }

            acc[groupKey].rows.push({
                ...res,
                employee_id: <>{res?.employee_id}</>,
                name: [
                    res?.personal_information?.first_name,
                    res?.personal_information?.middle_name,
                    res?.personal_information?.last_name,
                ]
                    .filter(Boolean)
                    .join(" "),
                position: res?.position ?? "",
                department: res?.department?.name ?? "N/A",
                account: res?.account?.name ?? "N/A",
                immediate_supervisor: supervisorName,
                second_level_manager: [
                    res?.department_manager?.personal_information?.first_name,
                    res?.department_manager?.personal_information?.last_name,
                ]
                    .filter(Boolean)
                    .join(" "),
            });

            return acc;
        }, {});

        return Object.entries(groups);
    }, [subordinates]);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between border-b pb-2">
                <h2 className="text-lg font-bold">
                    Overall Total: {subordinates.length}
                </h2>
                <span className="text-sm text-gray-600">
                    Supervisors: {groupedBySupervisor.length}
                </span>
            </div>

            {groupedBySupervisor.map(([key, { supervisorName, rows }]) => (
                <div key={key} className="space-y-2">
                    <h3 className="text-base font-semibold">
                        Immediate Supervisor: {supervisorName} ({rows.length})
                    </h3>
                    <Table columns={columns} data={rows} />
                </div>
            ))}
        </div>
    );
}
