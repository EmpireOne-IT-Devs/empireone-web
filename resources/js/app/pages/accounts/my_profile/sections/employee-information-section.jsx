import {
    FiBriefcase as Briefcase,
    FiHash as Hash,
    FiHome as Building2,
    FiMail as Mail,
    FiMapPin as MapPin,
} from "react-icons/fi";
import React, { useEffect } from "react";
import Input from "@/app/_components/input";
import { useSelector } from "react-redux";
import Select from "@/app/_components/select";

export default function EmployeeInformationSection({
    register,
    form,
    setValue,
    errors,
}) {
    const { data } = useSelector((store) => store.app);
    const params = new URLSearchParams(window.location.search);
    const error_message = params.get("error_message") || "";

    const accountEmployee = data?.user?.account_employee;

    // Set default location_id and site_id from user's account_employee if not already set
    useEffect(() => {
        if (!accountEmployee) return;

        if (!form?.location_id && accountEmployee?.location_id) {
            setValue("location_id", accountEmployee.location_id);
        }

        if (!form?.site_id && accountEmployee?.site_id) {
            setValue("site_id", accountEmployee.site_id);
        }
    }, [accountEmployee, form?.location_id, form?.site_id, setValue]);

    // Filter sites by selected location_id if sites belong to a location
    const filteredSites = form?.location_id
        ? data?.sites?.filter(
              (site) => String(site.location_id) === String(form.location_id),
          )
        : data?.sites;

    return (
        <div className="flex flex-col gap-6 w-full">
            {error_message && (
                <div className="text-red-500 px-3 text-sm border border-red-500 p-3 rounded-md bg-red-50 shadow-sm">
                    {error_message}
                </div>
            )}

            <div className="flex flex-col gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-4 md:px-6">
                <span className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                    <Briefcase size={15} /> Employee Information
                </span>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
                    <Input
                        label="Employee ID"
                        name="employee_id"
                        {...register("employee_id", { required: true })}
                        error={errors.employee_id}
                        iconLeft={<Hash size={14} />}
                    />

                    <Input
                        label="Started At"
                        name="started_at"
                        type="date"
                        {...register("started_at", { required: true })}
                        error={errors.started_at}
                    />

                    <Select
                        label="Level of Position"
                        name="position_level"
                        value={form.position_level}
                        options={[
                            {
                                label: "Rank and File (Agent,Support Etc.)",
                                value: "Rank and File",
                            },
                            {
                                label: "Supervisor",
                                value: "Supervisor",
                            },
                            {
                                label: "Manager",
                                value: "Manager",
                            },
                            {
                                label: "Executive",
                                value: "Executive",
                            },
                        ]}
                        onChange={(val) => setValue("position_level", val)}
                    />

                    <Select
                        label="Immediate Supervisor"
                        name="e_r_leader_id"
                        value={form.e_r_leader_id}
                        options={data?.leaders?.map((res) => ({
                            ...res,
                            label: res?.user?.name,
                            value: res.id,
                        }))}
                        error={errors.e_r_leader_id}
                        onChange={(val) => setValue("e_r_leader_id", val)}
                    />

                    <Select
                        label="Second Level Manager"
                        name="department_manager_id"
                        value={form.department_manager_id}
                        options={data?.leaders?.map((res) => ({
                            ...res,
                            label: res?.user?.name,
                            value: res.id,
                        }))}
                        error={errors.department_manager_id}
                        onChange={(val) =>
                            setValue("department_manager_id", val)
                        }
                    />

                    <Select
                        label="Account"
                        name="account_id"
                        value={form.account_id}
                        options={data?.accounts?.map((res) => ({
                            ...res,
                            label: res.name,
                            value: res.id,
                        }))}
                        onChange={(val) => setValue("account_id", val)}
                    />

                    <Select
                        label="Department"
                        name="department_id"
                        value={form.department_id}
                        options={data?.departments?.map((res) => ({
                            ...res,
                            label: res.name,
                            value: res.id,
                        }))}
                        onChange={(val) => setValue("department_id", val)}
                        iconLeft={<Building2 size={14} />}
                    />

                    <Input
                        label="Position"
                        name="position"
                        {...register("position", { required: true })}
                        iconLeft={<Briefcase size={14} />}
                        error={errors.position}
                    />

                    <Input
                        label="EOGS Email"
                        name="eogs_email"
                        placeholder="eogs.yourname@gmail.com"
                        type="email"
                        {...register("eogs_email", { required: true })}
                        iconLeft={<Mail size={14} />}
                        error={errors.eogs_email}
                    />

                    <Select
                        label="Location"
                        name="location_id"
                        options={
                            data?.locations?.map((item) => ({
                                label: item.name,
                                value: item.id,
                            })) || []
                        }
                        value={form.location_id}
                        onChange={(val) => {
                            setValue("location_id", val);
                            setValue("site_id", "");
                        }}
                        iconLeft={<MapPin size={14} />}
                        error={errors.location_id}
                    />

                    <Select
                        label="Site"
                        name="site_id"
                        options={
                            filteredSites?.map((item) => ({
                                label: item.address
                                    ? `${item.name} - ${item.address}`
                                    : item.name,
                                value: item.id,
                            })) || []
                        }
                        value={form.site_id}
                        onChange={(val) => setValue("site_id", val)}
                        iconLeft={<MapPin size={14} />}
                        error={errors.site_id}
                    />

                    <Select
                        label="Employment Status"
                        name="status"
                        {...register("status", { required: true })}
                        value={form.status}
                        options={[
                            { label: "Probationary", value: "Probationary" },
                            { label: "Regular", value: "Regular" },
                            { label: "AWOL", value: "AWOL" },
                            { label: "Contractual", value: "Contractual" },
                            {
                                label: "End of Contract",
                                value: "End of Contract",
                            },
                            { label: "EOPE", value: "EOPE" },
                            {
                                label: "Extended Probationary",
                                value: "Extended Probationary",
                            },
                            { label: "Resigned", value: "Resigned" },
                            { label: "Terminated", value: "Terminated" },
                            {
                                label: "Trainee Fallout",
                                value: "Trainee Fallout",
                            },
                        ]}
                    />

                    <Input
                        label="Basic Pay"
                        name="basic_pay"
                        type="number"
                        {...register("basic_pay", { required: true })}
                        error={errors.basic_pay}
                    />

                    <Input
                        label="Allowance"
                        name="allowance"
                        type="number"
                        {...register("allowance", { required: true })}
                        error={errors.allowance}
                    />
                </div>
            </div>
        </div>
    );
}
