import prisma from "../../lib/prisma.js";

export const getCaregiverOverallReport = async (req, res) => {
    try {
        const { caregiver_id, start_date, end_date } = req.body;

        if (!caregiver_id || !start_date || !end_date) {
            return res.status(400).json({
                success: false,
                message: "caregiver_id, start_date and end_date are required",
            });
        }

        const startDate = new Date(`${start_date}T00:00:00`);
        const endDate = new Date(`${end_date}T23:59:59`);

        const assignments = await prisma.completed_tasks.findMany({
            where: {
                caregiver_id: Number(caregiver_id),
                actual_time_done: {
                    gte: startDate,
                    lte: endDate,
                },
            },

            include: {
                care_tasks: {
                    select: {
                        task_id: true,
                        description: true,
                        task_category: true,
                        scheduled_time: true,
                    },
                },

                patients: {
                    select: {
                        patient_id: true,
                        category: true,
                        users: {
                            select: {
                                user_id: true,
                                full_name: true,
                                phone_number: true,
                            },
                        },
                    },
                },

                shifts: {
                    select: {
                        shift_id: true,
                        shift_name: true,
                    },
                },
            },

            orderBy: {
                actual_time_done: "desc",
            },
        });

        const report = assignments.map((task) => ({
            completed_task_id:
                task.completed_task_id,
            assignment_id:
                task.assignment_id,

            completed_at:
                task.actual_time_done,


            status: task.status,

            flag_level: task.flag_level,

            observation: task.observation,

            photo_proof: task.photo_evidence,

            shift: task.shifts
                ? {
                    shift_id: task.shifts.shift_id,
                    shift_name: task.shifts.shift_name,
                }
                : null,

            patient: task.patients
                ? {
                    patient_id: task.patients.patient_id,
                    category: task.patients.category,

                    family_lead: task.patients.users
                        ? {
                            user_id: task.patients.users.user_id,
                            full_name: task.patients.users.full_name,
                            phone_number:
                                task.patients.users.phone_number,
                        }
                        : null,
                }
                : null,

            task: task.care_tasks
                ? {
                    task_id: task.care_tasks.task_id,
                    description:
                        task.care_tasks.description,
                    task_category:
                        task.care_tasks.task_category,
                    scheduled_time:
                        task.care_tasks.scheduled_time,
                }
                : null,
        }));

        return res.status(200).json({
            success: true,
            message: "Caregiver overall report fetched successfully",

            caregiver_id: Number(caregiver_id),

            total_tasks: report.length,

            data: report,
        });
    } catch (error) {
        console.error("Caregiver Overall Report Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};






export const getCaregiverPatientWiseReport = async (req, res) => {
    try {
        const {
            caregiver_id,
            start_date,
            end_date,
            returnPending = false,
        } = req.body;

        // 1. Validation
        if (!caregiver_id || !start_date || !end_date) {
            return res.status(400).json({
                success: false,
                message: "caregiver_id, start_date and end_date are required",
            });
        }

        const caregiverId = Number(caregiver_id);

        // Handle both boolean true and string "true"
        const shouldReturnPending =
            returnPending === true || returnPending === "true";

        const isValidDate = (date) => {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;

            const parsed = new Date(`${date}T00:00:00.000Z`);

            return (
                !Number.isNaN(parsed.getTime()) &&
                parsed.toISOString().slice(0, 10) === date
            );
        };

        if (
            !Number.isInteger(caregiverId) ||
            caregiverId <= 0 ||
            !isValidDate(start_date) ||
            !isValidDate(end_date) ||
            start_date > end_date
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid caregiver_id or date range",
            });
        }

        // 2. Calculate UTC date boundaries
        const startDate = new Date(`${start_date}T00:00:00.000Z`);

        const endDateExclusive = new Date(`${end_date}T00:00:00.000Z`);
        endDateExclusive.setUTCDate(
            endDateExclusive.getUTCDate() + 1
        );

        // 3. Fetch completed tasks within the selected date range
        const completedTasksPromise =
            prisma.completed_tasks.findMany({
                where: {
                    caregiver_id: caregiverId,
                    actual_time_done: {
                        gte: startDate,
                        lt: endDateExclusive,
                    },
                },
                include: {
                    care_tasks: true,
                    patients: {
                        select: {
                            patient_id: true,
                            category: true,
                        },
                    },
                },
                orderBy: {
                    actual_time_done: "asc",
                },
            });

        // 4. Fetch pending tasks
        const pendingTasksPromise = shouldReturnPending
            ? prisma.task_assignments.findMany({
                where: {
                    caregiver_id: caregiverId,
                    status: "pending",

                    // Include assignments created before the
                    // end of the selected date range.
                    created_at: {
                        lt: endDateExclusive,
                    },
                },
                include: {
                    care_tasks: true,
                    patients: {
                        select: {
                            patient_id: true,
                            category: true,
                        },
                    },
                },
                orderBy: {
                    created_at: "asc",
                },
            })
            : Promise.resolve([]);

        // 5. Execute both queries
        const [
            completedTasks,
            pendingTasks,
        ] = await Promise.all([
            completedTasksPromise,
            pendingTasksPromise,
        ]);

        // 6. Group tasks patient-wise
        const groupedReport = {};

        const addTaskToGroup = (task, isPending = false) => {
            const patientId = task.patients?.patient_id;

            if (!patientId) return;

            if (!groupedReport[patientId]) {
                groupedReport[patientId] = {
                    patient_id: patientId,
                    category: task.patients.category,
                    total_tasks: 0,
                    tasks: [],
                };
            }

            groupedReport[patientId].tasks.push({
                completed_task_id: isPending
                    ? null
                    : task.completed_task_id,

                assignment_id: task.assignment_id,

                task_id: task.task_id,

                completed_at: isPending
                    ? null
                    : task.actual_time_done,

                status: isPending
                    ? "pending"
                    : task.status,

                observation: isPending
                    ? null
                    : task.observation,

                task: task.care_tasks
                    ? {
                        task_id: task.care_tasks.task_id,
                        description: task.care_tasks.description,
                        task_category: task.care_tasks.task_category,
                        scheduled_time: task.care_tasks.scheduled_time,
                    }
                    : null,
            });

            groupedReport[patientId].total_tasks++;
        };

        // Add completed tasks
        completedTasks.forEach((task) => {
            addTaskToGroup(task, false);
        });

        // Add pending tasks
        pendingTasks.forEach((task) => {
            addTaskToGroup(task, true);
        });

        // 7. Sort tasks patient-wise
        Object.values(groupedReport).forEach((patient) => {
            patient.tasks.sort((a, b) => {
                const timeA = a.completed_at
                    ? new Date(a.completed_at).getTime()
                    : Number.MAX_SAFE_INTEGER;

                const timeB = b.completed_at
                    ? new Date(b.completed_at).getTime()
                    : Number.MAX_SAFE_INTEGER;

                return timeA - timeB;
            });
        });

        // 8. Return response
        return res.status(200).json({
            success: true,
            message: "Caregiver patient-wise report fetched successfully",

            caregiver_id: caregiverId,
            start_date,
            end_date,

            total_patients: Object.keys(groupedReport).length,

            data: Object.values(groupedReport),
        });

    } catch (error) {
        console.error(
            "Caregiver Patient Wise Report Error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
