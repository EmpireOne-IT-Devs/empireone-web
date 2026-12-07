import {
    ai_ticket_message_service,
    ai_ticket_service,
    get_ai_ticket_close_service,
    get_ai_ticket_service,
} from "@/app/services/ai-service";
import { usePage } from "@inertiajs/react";
import React, { useState, useMemo, useRef, useEffect } from "react";
import {
    FiChevronRight as ChevronRight,
    FiChevronLeft as ChevronLeft,
    FiPaperclip as Paperclip,
    FiX as X,
    FiSend as Send,
    FiCheckCircle as CheckCircle,
    FiStar as Star,
    FiAlertCircle as AlertCircle,
} from "react-icons/fi";
import { useSelector } from "react-redux";

const PRIORITIES = [
    { value: "low", label: "Low", desc: "Minor issue, no urgency" },
    { value: "medium", label: "Medium", desc: "Normal operational request" },
    {
        value: "high",
        label: "High",
        desc: "Impacting work, needs quick action",
    },
    { value: "urgent", label: "Urgent", desc: "Critical blocker / outage" },
];

const RATING_LABELS = {
    1: "Poor",
    2: "Fair",
    3: "Good",
    4: "Very Good",
    5: "Excellent",
};

const DEFAULT_CATEGORIES = [
    "Hardware / Equipment",
    "Software / Access",
    "Payroll / HR Concern",
    "Facilities / Maintenance",
    "General Inquiry",
    "Other",
];

const getCategoriesForDepartment = (dept) => {
    if (dept?.categories?.length) return dept.categories;

    const name = (dept?.name || "").toLowerCase();
    if (name.includes("it") || name.includes("tech") || name.includes("dev")) {
        return [
            "Hardware / Headset",
            "Software / App Issue",
            "Network / VPN",
            "Account & Password",
            "Other",
        ];
    }
    if (name.includes("hr") || name.includes("human")) {
        return [
            "Payroll Dispute",
            "Leave & Attendance",
            "Benefits & HMO",
            "Certificate of Employment",
            "Other",
        ];
    }
    if (name.includes("facil") || name.includes("admin")) {
        return [
            "Workstation / Chair",
            "Aircon & Lighting",
            "ID / Access Badge",
            "Office Supplies",
            "Other",
        ];
    }
    if (name.includes("finan") || name.includes("account")) {
        return [
            "Expense Reimbursement",
            "Invoice / Billing",
            "Cash Advance",
            "Other",
        ];
    }
    return DEFAULT_CATEGORIES;
};

const formatTime = (dateValue) => {
    const d = dateValue ? new Date(dateValue) : new Date();
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const TransitionStyles = () => (
    <style>{`
        @keyframes ticketStepForward {
            from {
                opacity: 0;
                transform: translateX(16px);
            }
            to {
                opacity: 1;
                transform: translateX(0);
            }
        }
        @keyframes ticketStepBackward {
            from {
                opacity: 0;
                transform: translateX(-16px);
            }
            to {
                opacity: 1;
                transform: translateX(0);
            }
        }
        @keyframes ticketFadeUp {
            from {
                opacity: 0;
                transform: translateY(8px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        @keyframes chipPopIn {
            from {
                opacity: 0;
                transform: scale(0.9);
            }
            to {
                opacity: 1;
                transform: scale(1);
            }
        }
        .animate-step-forward {
            animation: ticketStepForward 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-step-backward {
            animation: ticketStepBackward 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-fade-up {
            animation: ticketFadeUp 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-chip-in {
            animation: chipPopIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
    `}</style>
);

export default function AskTicketCreation({
    activeTicket = null,
    selectedDepartment,
    setSelectedDepartment,
    onBackToMenu,
    onTicketCreated = null,
    onSendMessage = null,
    onCloseTicket = null,
}) {
    const { auth } = usePage().props;
    const { data } = useSelector((store) => store.app);
    const currentUserId = auth?.user?.id ?? data?.user?.id;

    const departments = data?.departments || [];
    const locations = data?.locations || [];

    const [step, setStep] = useState("category");
    const [stepDirection, setStepDirection] = useState("forward");
    const [category, setCategory] = useState("");
    const [priority, setPriority] = useState("");
    const [selectedLocation, setSelectedLocation] = useState(null);
    const [selectedSite, setSelectedSite] = useState(null);
    const [workstationNo, setWorkstationNo] = useState("");
    const [subject, setSubject] = useState("");
    const [description, setDescription] = useState("");
    const [attachments, setAttachments] = useState([]);

    const [isSubmitting, setIsSubmitting] = useState(false);

    // Ticket chat state
    const [createdTicket, setCreatedTicket] = useState(activeTicket);
    const [chatMessages, setChatMessages] = useState([]);
    const [isLoadingMessages, setIsLoadingMessages] = useState(false);
    const [chatInput, setChatInput] = useState("");
    const [isSendingChat, setIsSendingChat] = useState(false);
    const chatEndRef = useRef(null);
    const lastHydratedIdRef = useRef(null);

    // Close ticket, star rating & feedback state
    const [showClosePanel, setShowClosePanel] = useState(false);
    const [rating, setRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [feedback, setFeedback] = useState("");
    const [isClosingTicket, setIsClosingTicket] = useState(false);

    const isCreator =
        Boolean(currentUserId) &&
        Boolean(createdTicket?.requester_id) &&
        Number(createdTicket.requester_id) === Number(currentUserId);

    const isClosed = createdTicket?.status === "closed";

    // Creator must both close the ticket and submit their star rating & feedback
    const hasPendingTicket = Boolean(createdTicket) && isCreator && !isClosed;

    const availableSites = selectedLocation?.sites || [];

    const stepsOrder = useMemo(() => {
        const base = ["category", "priority", "location"];
        if (availableSites.length > 0) base.push("site");
        base.push("workstation", "subject", "description", "attachments");
        return base;
    }, [availableSites.length]);

    const currentStepIndex = stepsOrder.indexOf(step);
    const totalSteps = stepsOrder.length;

    const resetClosePanelState = () => {
        setShowClosePanel(false);
        setRating(0);
        setHoverRating(0);
        setFeedback("");
    };

    // Hydrate chat whenever an external ticket is opened
    useEffect(() => {
        if (!activeTicket) {
            lastHydratedIdRef.current = null;
            return;
        }

        let isMounted = true;
        const isSelf =
            Boolean(currentUserId) &&
            Boolean(activeTicket.requester_id) &&
            Number(activeTicket.requester_id) === Number(currentUserId);

        setCreatedTicket(activeTicket);
        resetClosePanelState();

        if (activeTicket.rating) {
            setRating(Number(activeTicket.rating));
            setFeedback(activeTicket.feedback || "");
        }

        const isNewTicketMount =
            lastHydratedIdRef.current !== (activeTicket.id ?? "draft");

        if (isNewTicketMount) {
            lastHydratedIdRef.current = activeTicket.id ?? "draft";
            setChatMessages([
                {
                    id: `init-${activeTicket.id ?? "draft"}`,
                    sender: isSelf ? "user" : "other",
                    senderName: isSelf
                        ? undefined
                        : activeTicket.requester_name || "Employee",
                    text:
                        activeTicket.description || activeTicket.subject || "",
                    time: formatTime(activeTicket.created_at),
                },
            ]);
        }

        if (activeTicket.id) {
            setIsLoadingMessages(true);
            get_ai_ticket_service(activeTicket.id)
                .then((res) => {
                    if (!isMounted) return;
                    const full = res?.data?.data ?? res?.data;
                    if (!full) return;

                    const fullIsCreator =
                        Boolean(currentUserId) &&
                        Boolean(full.requester_id) &&
                        Number(full.requester_id) === Number(currentUserId);

                    setCreatedTicket((prev) => ({
                        ...prev,
                        ...full,
                        department_name:
                            full.department?.name ||
                            prev?.department_name ||
                            selectedDepartment?.name,
                    }));

                    if (full.rating) {
                        setRating(Number(full.rating));
                        setFeedback(full.feedback || "");
                    }

                    const existingComments = Array.isArray(full.comments)
                        ? full.comments.map((c, idx) => {
                              const fromMe =
                                  currentUserId &&
                                  Number(c.user_id) === Number(currentUserId);
                              return {
                                  id: c.id || `c-${idx}`,
                                  sender: fromMe ? "user" : "other",
                                  senderName: fromMe
                                      ? undefined
                                      : c.user_name ||
                                        c.sender_name ||
                                        "Support",
                                  text: c.comment || c.message,
                                  time: formatTime(c.created_at),
                              };
                          })
                        : [];

                    setChatMessages([
                        {
                            id: `init-${full.id}`,
                            sender: fullIsCreator ? "user" : "other",
                            senderName: fullIsCreator
                                ? undefined
                                : full.requester?.name ||
                                  activeTicket.requester_name ||
                                  "Employee",
                            text:
                                full.description ||
                                activeTicket.description ||
                                full.subject,
                            attachments: Array.isArray(full.attachments)
                                ? full.attachments
                                : [],
                            time: formatTime(full.created_at),
                        },
                        ...existingComments,
                    ]);
                })
                .catch(() => {})
                .finally(() => {
                    if (isMounted) {
                        setIsLoadingMessages(false);
                    }
                });
        }

        return () => {
            isMounted = false;
        };
    }, [activeTicket, currentUserId, selectedDepartment?.name]);

    useEffect(() => {
        if (createdTicket) {
            chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [createdTicket, chatMessages, isLoadingMessages, showClosePanel]);

    // Subscribe to real-time ticket replies & status changes on private-ticket.{id}
    useEffect(() => {
        if (!createdTicket?.id || !window.Echo) return;

        const channelName = `ticket.${createdTicket.id}`;
        const channel = window.Echo.private(channelName);

        const handleCommented = (payload) => {
            const incoming = payload?.comment || payload;
            const messageText = incoming?.message || incoming?.comment;
            if (!messageText) return;

            if (
                currentUserId &&
                incoming.user_id &&
                Number(incoming.user_id) === Number(currentUserId)
            ) {
                return;
            }

            setChatMessages((prev) => {
                if (incoming.id && prev.some((m) => m.id === incoming.id)) {
                    return prev;
                }
                return [
                    ...prev,
                    {
                        id: incoming.id || `srv-${Date.now()}`,
                        sender: "other",
                        senderName:
                            incoming.sender_name ||
                            incoming.user_name ||
                            "Support",
                        text: messageText,
                        time: formatTime(incoming.created_at),
                    },
                ];
            });
        };

        const handleClosed = (payload) => {
            const updated = payload?.ticket || payload;
            setCreatedTicket((prev) =>
                prev ? { ...prev, ...updated, status: "closed" } : prev,
            );
            setShowClosePanel(false);

            setChatMessages((prev) => {
                const sysId = `closed-broadcast-${createdTicket.id}`;
                if (prev.some((m) => m.id === sysId)) return prev;
                return [
                    ...prev,
                    {
                        id: sysId,
                        sender: "other",
                        senderName:
                            createdTicket.department?.name ||
                            createdTicket.department_name ||
                            "Support",
                        text: "This ticket has been marked as closed.",
                        time: formatTime(updated?.closed_at),
                    },
                ];
            });
        };

        channel.listen(".ai-ticket.commented", handleCommented);
        channel.listen(".ai-ticket.closed", handleClosed);

        return () => {
            channel.stopListening(".ai-ticket.commented", handleCommented);
            channel.stopListening(".ai-ticket.closed", handleClosed);
        };
    }, [
        createdTicket?.id,
        createdTicket?.department?.name,
        createdTicket?.department_name,
        currentUserId,
        isCreator,
    ]);

    const goToStep = (nextStep, direction = "forward") => {
        setStepDirection(direction);
        setStep(nextStep);
    };

    const resetForm = () => {
        setStepDirection("forward");
        setStep("category");
        setCategory("");
        setPriority("");
        setSelectedLocation(null);
        setSelectedSite(null);
        setWorkstationNo("");
        setSubject("");
        setDescription("");
        setAttachments([]);
    };

    const goNext = () => {
        if (currentStepIndex < totalSteps - 1) {
            goToStep(stepsOrder[currentStepIndex + 1], "forward");
        }
    };

    const goPrev = () => {
        if (currentStepIndex > 0) {
            goToStep(stepsOrder[currentStepIndex - 1], "backward");
        } else {
            setSelectedDepartment(null);
        }
    };

    const handleFileChange = (e) => {
        const files = Array.from(e.target.files || []);
        setAttachments((prev) => [...prev, ...files]);
        e.target.value = "";
    };

    const removeAttachment = (indexToRemove) => {
        setAttachments((prev) =>
            prev.filter((_, idx) => idx !== indexToRemove),
        );
    };

    const getSiteLocationLabel = () => {
        if (!selectedLocation) return "";
        if (selectedLocation.id === "wfh") return "WFH";
        if (selectedSite)
            return `${selectedLocation.name} - ${selectedSite.name}`;
        return selectedLocation.name;
    };

    const isFormValid =
        Boolean(selectedDepartment) &&
        Boolean(category) &&
        Boolean(priority) &&
        Boolean(selectedLocation) &&
        (availableSites.length === 0 || Boolean(selectedSite)) &&
        Boolean(workstationNo.trim()) &&
        Boolean(subject.trim()) &&
        Boolean(description.trim());

    const handleTicketSubmit = async () => {
        if (!isFormValid) return;

        setIsSubmitting(true);
        try {
            const siteLocationLabel = getSiteLocationLabel();
            const trimmedSubject = subject.trim();
            const trimmedDescription = description.trim();
            const trimmedWorkstation = workstationNo.trim();
            const attachedNames = attachments.map((f) => f.name);

            const formData = new FormData();
            formData.append("department_id", selectedDepartment.id);
            if (selectedLocation?.id && selectedLocation.id !== "wfh") {
                formData.append("location_id", selectedLocation.id);
            }
            if (selectedSite?.id) {
                formData.append("site_id", selectedSite.id);
            }
            formData.append("category", category);
            formData.append("priority", priority);
            formData.append("site_location", siteLocationLabel);
            formData.append("workstation_no", trimmedWorkstation);
            formData.append("subject", trimmedSubject);
            formData.append("description", trimmedDescription);

            attachments.forEach((file) => {
                formData.append("attachments[]", file);
            });

            const response = await ai_ticket_service(formData);
            const savedTicket =
                response?.data?.data ?? response?.data ?? response ?? {};

            const ticketSummary = {
                id: savedTicket.id ?? null,
                requester_id: savedTicket.requester_id ?? currentUserId,
                ticket_number: savedTicket.ticket_number || "NEW TICKET",
                subject: savedTicket.subject || trimmedSubject,
                description: savedTicket.description || trimmedDescription,
                category: savedTicket.category || category,
                priority: savedTicket.priority || priority,
                status: savedTicket.status || "open",
                site_location: savedTicket.site_location || siteLocationLabel,
                workstation_no:
                    savedTicket.workstation_no || trimmedWorkstation,
                department_name: selectedDepartment.name,
            };

            const nowLabel = formatTime(savedTicket.created_at);
            resetClosePanelState();
            setChatMessages([
                {
                    id: "init-user",
                    sender: "user",
                    text: trimmedDescription,
                    attachments: attachedNames,
                    time: nowLabel,
                },
                {
                    id: "init-system",
                    sender: "other",
                    senderName: selectedDepartment.name,
                    text: `Ticket ${ticketSummary.ticket_number} has been created and routed to ${selectedDepartment.name}. Reply below if you have additional details.`,
                    time: nowLabel,
                },
            ]);

            setCreatedTicket(ticketSummary);
            resetForm();

            if (typeof onTicketCreated === "function") {
                onTicketCreated(ticketSummary);
            }
        } catch (error) {
            console.error("Ticket Error:", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSendChatMessage = async () => {
        const text = chatInput.trim();
        if (!text || isSendingChat) return;

        const tempId = `msg-${Date.now()}`;
        const newMsg = {
            id: tempId,
            sender: "user",
            text,
            time: formatTime(),
            status: "sending",
        };

        setChatMessages((prev) => [...prev, newMsg]);
        setChatInput("");
        setIsSendingChat(true);

        try {
            if (typeof onSendMessage === "function") {
                await onSendMessage(createdTicket, text);
                setChatMessages((prev) =>
                    prev.map((m) =>
                        m.id === tempId ? { ...m, status: "sent" } : m,
                    ),
                );
            } else if (createdTicket?.id) {
                const res = await ai_ticket_message_service({
                    ticket_id: createdTicket.id,
                    comment: text,
                });
                const savedComment = res?.data?.data;

                setChatMessages((prev) =>
                    prev.map((m) =>
                        m.id === tempId
                            ? {
                                  ...m,
                                  id: savedComment?.id || tempId,
                                  status: "sent",
                              }
                            : m,
                    ),
                );
            }
        } catch (error) {
            console.error("Failed to send ticket message:", error);
            setChatMessages((prev) =>
                prev.map((m) =>
                    m.id === tempId ? { ...m, status: "failed" } : m,
                ),
            );
        } finally {
            setIsSendingChat(false);
        }
    };

    const isCreatorCloseValid = Boolean(rating) && Boolean(feedback.trim());

    // Handles both:
    // 1. Creator closing with mandatory stars + feedback (or rating an agent-closed ticket)
    // 2. Support agent closing the ticket directly without stars/feedback
    const handleConfirmClose = async () => {
        if (isClosingTicket || !createdTicket) return;
        if (isCreator && !isCreatorCloseValid) return;

        setIsClosingTicket(true);
        const trimmedFeedback = feedback.trim();
        const payload = isCreator ? { rating, feedback: trimmedFeedback } : {};

        try {
            if (typeof onCloseTicket === "function") {
                await onCloseTicket(createdTicket, payload);
            } else if (createdTicket.id) {
                await get_ai_ticket_close_service({
                    ticket_id: createdTicket.id,
                    ...payload,
                });
            }

            setCreatedTicket((prev) => ({
                ...prev,
                status: "closed",
                ...(isCreator ? { rating, feedback: trimmedFeedback } : {}),
            }));

            setChatMessages((prev) => [
                ...prev,
                {
                    id: `closed-${Date.now()}`,
                    sender: "user",
                    text: isCreator
                        ? `Closed ticket • Rated ${rating}/5 stars: "${trimmedFeedback}"`
                        : "Closed this ticket.",
                    time: formatTime(),
                },
            ]);

            setShowClosePanel(false);
        } catch (error) {
            console.error("Failed to close ticket:", error);
        } finally {
            setIsClosingTicket(false);
        }
    };

    // TICKET CHAT VIEW
    if (createdTicket) {
        const activeStars = hoverRating || rating;
        const needsCreatorRating =
            isCreator && isClosed && !createdTicket.rating;

        return (
            <div className="flex-1 flex flex-col min-h-0 bg-slate-50 animate-step-forward">
                <TransitionStyles />

                {/* Ticket Status Bar */}
                <div className="px-3.5 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <CheckCircle
                                size={13}
                                className={
                                    isClosed
                                        ? "text-slate-400 shrink-0"
                                        : "text-emerald-600 shrink-0"
                                }
                            />
                            <span className="text-[11px] font-bold tracking-wide text-indigo-600">
                                {createdTicket.ticket_number}
                            </span>
                            <span
                                className={`rounded-full border px-1.5 py-0.2 text-[10px] font-semibold uppercase ${
                                    isClosed
                                        ? "bg-slate-100 border-slate-200 text-slate-600"
                                        : "bg-emerald-50 border-emerald-200 text-emerald-700"
                                }`}
                            >
                                {createdTicket.status}
                            </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-800 truncate mt-0.5">
                            {createdTicket.subject}
                        </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {/* Both creator and support agent see Close Ticket while open */}
                        {!isClosed && !showClosePanel && (
                            <button
                                type="button"
                                disabled={isLoadingMessages}
                                onClick={() => setShowClosePanel(true)}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-100 hover:text-rose-700 active:scale-95 disabled:opacity-50 transition-all"
                            >
                                Close Ticket
                            </button>
                        )}

                        {!hasPendingTicket && (
                            <button
                                type="button"
                                onClick={() => {
                                    setCreatedTicket(null);
                                    setChatMessages([]);
                                    resetClosePanelState();
                                    onBackToMenu();
                                }}
                                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                            >
                                Menu
                            </button>
                        )}
                    </div>
                </div>

                {/* Mandatory Banner for Creator until Closed & Rated */}
                {hasPendingTicket && !showClosePanel && (
                    <div className="px-3.5 py-2 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-[11px] text-amber-800 shrink-0">
                        <AlertCircle
                            size={13}
                            className="text-amber-600 shrink-0"
                        />
                        <span>
                            {needsCreatorRating
                                ? "This ticket was closed. Please submit your star rating & feedback."
                                : "Pending ticket: close with a star rating & feedback once resolved."}
                        </span>
                    </div>
                )}

                {/* Chat Messages Feed */}
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                    <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-1">
                        <span>
                            {createdTicket.category} •{" "}
                            <span className="uppercase font-medium text-slate-700">
                                {createdTicket.priority}
                            </span>
                        </span>
                        <span>
                            {createdTicket.site_location}
                            {createdTicket.workstation_no
                                ? ` • ${createdTicket.workstation_no}`
                                : ""}
                        </span>
                    </div>

                    {chatMessages.map((msg) => {
                        const isUser = msg.sender === "user";

                        return (
                            <div
                                key={msg.id}
                                className={`flex flex-col animate-fade-up ${
                                    isUser ? "items-end" : "items-start"
                                }`}
                            >
                                {!isUser && msg.senderName && (
                                    <span className="text-[10px] font-medium text-slate-500 mb-1 px-1">
                                        {msg.senderName}
                                    </span>
                                )}

                                <div
                                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs transition-opacity ${
                                        msg.status === "sending"
                                            ? "opacity-75"
                                            : "opacity-100"
                                    } ${
                                        isUser
                                            ? "bg-indigo-600 text-white rounded-br-sm"
                                            : "bg-white text-slate-700 border border-slate-200 rounded-bl-sm"
                                    }`}
                                >
                                    <p className="whitespace-pre-wrap break-words">
                                        {msg.text}
                                    </p>

                                    {msg.attachments?.length > 0 && (
                                        <div className="mt-2 flex flex-wrap gap-1 border-t border-black/10 pt-1.5">
                                            {msg.attachments.map((att, i) => {
                                                const label =
                                                    typeof att === "string"
                                                        ? att
                                                        : att.file_name ||
                                                          att.name ||
                                                          "Attachment";
                                                const url =
                                                    typeof att === "object"
                                                        ? att.file_url
                                                        : null;

                                                return url ? (
                                                    <a
                                                        key={att.id || i}
                                                        href={url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] underline ${
                                                            isUser
                                                                ? "bg-white/15 text-white hover:bg-white/25"
                                                                : "bg-slate-100 text-indigo-600 hover:bg-slate-200"
                                                        }`}
                                                    >
                                                        <Paperclip size={10} />
                                                        {label}
                                                    </a>
                                                ) : (
                                                    <span
                                                        key={i}
                                                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] ${
                                                            isUser
                                                                ? "bg-white/15"
                                                                : "bg-slate-100 text-slate-600"
                                                        }`}
                                                    >
                                                        <Paperclip size={10} />
                                                        {label}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center gap-1.5 mt-1 px-1 text-[10px]">
                                    <span className="text-slate-400">
                                        {msg.time}
                                    </span>
                                    {msg.status === "sending" && (
                                        <span className="text-indigo-500 font-medium">
                                            • Sending...
                                        </span>
                                    )}
                                    {msg.status === "failed" && (
                                        <span className="text-rose-500 font-medium">
                                            • Failed to send
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}

                    {/* Chat History Loading Skeleton */}
                    {isLoadingMessages && (
                        <div className="space-y-2.5 pt-1 animate-pulse">
                            <div className="flex flex-col items-start gap-1">
                                <div className="h-2.5 w-16 rounded bg-slate-200" />
                                <div className="h-10 w-3/4 rounded-2xl rounded-bl-sm bg-slate-200/80" />
                            </div>
                            <div className="flex flex-col items-end gap-1">
                                <div className="h-9 w-2/3 rounded-2xl rounded-br-sm bg-indigo-200/70" />
                            </div>
                            <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-400">
                                <span className="w-3 h-3 border-2 border-slate-300 border-t-indigo-600 rounded-full animate-spin" />
                                <span>Loading conversation...</span>
                            </div>
                        </div>
                    )}

                    {/* CLOSE PANEL:
                        - Creator sees 1-5 Stars + Feedback
                        - Support Agent sees simple Close confirmation */}
                    {showClosePanel && (
                        <div className="rounded-2xl bg-white border border-indigo-200 p-3.5 shadow-md space-y-3 animate-fade-up">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="text-xs font-semibold text-slate-800">
                                        {isCreator
                                            ? needsCreatorRating
                                                ? "Rate Your Support Experience *"
                                                : "Rate & Close Ticket *"
                                            : "Close This Ticket?"}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        {isCreator
                                            ? "Star rating and feedback are required."
                                            : "The ticket creator will be prompted to rate and leave feedback."}
                                    </p>
                                </div>
                                {!needsCreatorRating && (
                                    <button
                                        type="button"
                                        onClick={() => setShowClosePanel(false)}
                                        aria-label="Back to chat"
                                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>

                            {/* Stars & Feedback shown ONLY to the Creator */}
                            {isCreator && (
                                <>
                                    <div className="flex flex-col items-center gap-1 py-1">
                                        <div className="flex items-center gap-1.5">
                                            {[1, 2, 3, 4, 5].map(
                                                (starValue) => {
                                                    const filled =
                                                        starValue <=
                                                        activeStars;
                                                    return (
                                                        <button
                                                            key={starValue}
                                                            type="button"
                                                            onClick={() =>
                                                                setRating(
                                                                    starValue,
                                                                )
                                                            }
                                                            onMouseEnter={() =>
                                                                setHoverRating(
                                                                    starValue,
                                                                )
                                                            }
                                                            onMouseLeave={() =>
                                                                setHoverRating(
                                                                    0,
                                                                )
                                                            }
                                                            aria-label={`Rate ${starValue} out of 5 stars`}
                                                            className="p-1 transition-transform duration-150 hover:scale-125 active:scale-95 focus:outline-none"
                                                        >
                                                            <Star
                                                                size={24}
                                                                fill={
                                                                    filled
                                                                        ? "#f59e0b"
                                                                        : "none"
                                                                }
                                                                color={
                                                                    filled
                                                                        ? "#f59e0b"
                                                                        : "#cbd5e1"
                                                                }
                                                            />
                                                        </button>
                                                    );
                                                },
                                            )}
                                        </div>
                                        <span className="h-4 text-[11px] font-medium text-amber-600">
                                            {activeStars
                                                ? RATING_LABELS[activeStars]
                                                : "Select a star rating *"}
                                        </span>
                                    </div>

                                    <textarea
                                        rows={3}
                                        required
                                        value={feedback}
                                        onChange={(e) =>
                                            setFeedback(e.target.value)
                                        }
                                        placeholder="Share your feedback (required)..."
                                        className="w-full resize-none bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none transition-all"
                                    />
                                </>
                            )}

                            <button
                                type="button"
                                disabled={
                                    (isCreator && !isCreatorCloseValid) ||
                                    isClosingTicket
                                }
                                onClick={handleConfirmClose}
                                className="w-full py-2 rounded-xl text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none transition-all shadow-sm flex items-center justify-center gap-1.5"
                            >
                                {isClosingTicket ? (
                                    <>
                                        <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        {needsCreatorRating
                                            ? "Submitting Feedback..."
                                            : "Closing Ticket..."}
                                    </>
                                ) : isCreator ? (
                                    needsCreatorRating ? (
                                        "Submit Feedback"
                                    ) : (
                                        "Submit Feedback & Close Ticket"
                                    )
                                ) : (
                                    "Confirm Close Ticket"
                                )}
                            </button>
                        </div>
                    )}

                    <div ref={chatEndRef} />
                </div>

                {/* Chat Reply Input OR Closed Summary Footer */}
                {isClosed ? (
                    <div className="p-3 bg-white border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
                        <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-slate-700">
                                This ticket is closed
                            </p>
                            {createdTicket.rating ? (
                                <div className="flex items-center gap-1 mt-0.5">
                                    {[1, 2, 3, 4, 5].map((s) => (
                                        <Star
                                            key={s}
                                            size={12}
                                            fill={
                                                s <=
                                                Number(createdTicket.rating)
                                                    ? "#f59e0b"
                                                    : "none"
                                            }
                                            color={
                                                s <=
                                                Number(createdTicket.rating)
                                                    ? "#f59e0b"
                                                    : "#cbd5e1"
                                            }
                                        />
                                    ))}
                                    <span className="text-[10px] text-slate-500 ml-1">
                                        ({createdTicket.rating}/5)
                                    </span>
                                </div>
                            ) : isCreator ? (
                                !showClosePanel && (
                                    <button
                                        type="button"
                                        onClick={() => setShowClosePanel(true)}
                                        className="text-[11px] font-medium text-indigo-600 hover:underline"
                                    >
                                        Rate &amp; submit feedback
                                    </button>
                                )
                            ) : (
                                <p className="text-[10px] text-slate-400">
                                    Awaiting requester rating
                                </p>
                            )}
                        </div>

                        {!hasPendingTicket && (
                            <button
                                type="button"
                                onClick={() => {
                                    setCreatedTicket(null);
                                    setChatMessages([]);
                                    resetClosePanelState();
                                    onBackToMenu();
                                }}
                                className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-700 active:scale-95 transition-all"
                            >
                                Back to Menu
                            </button>
                        )}
                    </div>
                ) : (
                    !showClosePanel && (
                        <div className="p-2.5 bg-white border-t border-slate-200 flex items-end gap-2 shrink-0">
                            <textarea
                                rows={1}
                                autoFocus
                                disabled={isLoadingMessages}
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        handleSendChatMessage();
                                    }
                                }}
                                placeholder={
                                    isLoadingMessages
                                        ? "Loading conversation..."
                                        : "Reply to this ticket..."
                                }
                                className="flex-1 max-h-24 resize-none bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none disabled:opacity-60 transition-all"
                            />
                            <button
                                type="button"
                                disabled={
                                    !chatInput.trim() ||
                                    isSendingChat ||
                                    isLoadingMessages
                                }
                                onClick={handleSendChatMessage}
                                aria-label="Send message"
                                className="p-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95 disabled:opacity-40 disabled:pointer-events-none transition-all shrink-0 flex items-center justify-center"
                            >
                                {isSendingChat ? (
                                    <span className="w-3.5 h-3.5 border-2 border-white/35 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <Send size={14} />
                                )}
                            </button>
                        </div>
                    )
                )}
            </div>
        );
    }

    // STEP 0: Select Department (Required)
    if (!selectedDepartment) {
        return (
            <div className="p-4 flex-1 overflow-y-auto overflow-x-hidden bg-slate-50 flex flex-col gap-2.5">
                <TransitionStyles />
                <p className="text-xs font-medium text-slate-500 px-1 mb-1">
                    Which department is this ticket for? *
                </p>

                {departments.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">
                        No departments available.
                    </p>
                ) : (
                    departments.map((dept) => (
                        <button
                            key={dept.id}
                            type="button"
                            onClick={() => {
                                setCreatedTicket(null);
                                setChatMessages([]);
                                resetClosePanelState();
                                resetForm();
                                setSelectedDepartment(dept);
                            }}
                            className="w-full text-left p-3.5 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-between group"
                        >
                            <div className="min-w-0 pr-2">
                                <p className="text-sm font-semibold text-slate-800 truncate">
                                    {dept.name}
                                </p>
                                {dept.description && (
                                    <p className="text-xs text-slate-500 truncate">
                                        {dept.description}
                                    </p>
                                )}
                            </div>
                            <ChevronRight
                                size={16}
                                className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all duration-200 shrink-0"
                            />
                        </button>
                    ))
                )}
            </div>
        );
    }

    const categories = getCategoriesForDepartment(selectedDepartment);

    return (
        <div className="p-4 flex-1 overflow-y-auto overflow-x-hidden bg-slate-50 flex flex-col">
            <TransitionStyles />

            {/* Progress Header */}
            <div className="mb-4 shrink-0">
                <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
                    <button
                        type="button"
                        onClick={goPrev}
                        className="inline-flex items-center gap-0.5 text-indigo-600 hover:text-indigo-700 font-medium group transition-colors"
                    >
                        <ChevronLeft
                            size={14}
                            className="group-hover:-translate-x-0.5 transition-transform duration-150"
                        />
                        Back
                    </button>
                    <span className="tabular-nums">
                        Step {currentStepIndex + 1} of {totalSteps}
                    </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-indigo-600 rounded-full transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                        style={{
                            width: `${((currentStepIndex + 1) / totalSteps) * 100}%`,
                        }}
                    />
                </div>
            </div>

            {/* Animated Step Content */}
            <div
                key={step}
                className={`flex-1 flex flex-col ${
                    stepDirection === "forward"
                        ? "animate-step-forward"
                        : "animate-step-backward"
                }`}
            >
                {/* STEP 1: CATEGORY (Required) */}
                {step === "category" && (
                    <div className="flex flex-col gap-2 flex-1">
                        <p className="text-sm font-semibold text-slate-800 mb-1">
                            What is this ticket about? *
                        </p>
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => {
                                    setCategory(cat);
                                    goToStep("priority", "forward");
                                }}
                                className={`w-full text-left p-3 rounded-xl border text-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.98] flex items-center justify-between group ${
                                    category === cat
                                        ? "bg-indigo-50 border-indigo-400 text-indigo-700 font-medium"
                                        : "bg-white border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-slate-700"
                                }`}
                            >
                                <span>{cat}</span>
                                <ChevronRight
                                    size={15}
                                    className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all duration-200"
                                />
                            </button>
                        ))}
                    </div>
                )}

                {/* STEP 2: PRIORITY (Required) */}
                {step === "priority" && (
                    <div className="flex flex-col gap-2 flex-1">
                        <p className="text-sm font-semibold text-slate-800 mb-1">
                            How urgent is this request? *
                        </p>
                        {PRIORITIES.map((p) => (
                            <button
                                key={p.value}
                                type="button"
                                onClick={() => {
                                    setPriority(p.value);
                                    goToStep("location", "forward");
                                }}
                                className={`w-full text-left p-3 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.98] flex items-center justify-between group ${
                                    priority === p.value
                                        ? "bg-indigo-50 border-indigo-400"
                                        : "bg-white border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40"
                                }`}
                            >
                                <div>
                                    <p className="text-sm font-semibold text-slate-800">
                                        {p.label}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {p.desc}
                                    </p>
                                </div>
                                <ChevronRight
                                    size={15}
                                    className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all duration-200"
                                />
                            </button>
                        ))}
                    </div>
                )}

                {/* STEP 3: LOCATION (Required) */}
                {step === "location" && (
                    <div className="flex flex-col gap-2 flex-1">
                        <p className="text-sm font-semibold text-slate-800 mb-1">
                            Select a location to send to *
                        </p>
                        {locations.map((loc) => (
                            <button
                                key={loc.id}
                                type="button"
                                onClick={() => {
                                    setSelectedLocation(loc);
                                    setSelectedSite(null);
                                    if (loc.sites && loc.sites.length > 0) {
                                        goToStep("site", "forward");
                                    } else {
                                        goToStep("workstation", "forward");
                                    }
                                }}
                                className={`w-full text-left p-3 rounded-xl border text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.98] flex items-center justify-between group ${
                                    selectedLocation?.id === loc.id
                                        ? "bg-indigo-50 border-indigo-400 text-indigo-700"
                                        : "bg-white border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-slate-700"
                                }`}
                            >
                                <span>{loc.name}</span>
                                <ChevronRight
                                    size={15}
                                    className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all duration-200"
                                />
                            </button>
                        ))}
                    </div>
                )}

                {/* STEP 4: SITE (Required if location has sites) */}
                {step === "site" && (
                    <div className="flex flex-col gap-2 flex-1">
                        <p className="text-sm font-semibold text-slate-800 mb-1">
                            Which site in {selectedLocation?.name}? *
                        </p>
                        {availableSites.map((site) => (
                            <button
                                key={site.id}
                                type="button"
                                onClick={() => {
                                    setSelectedSite(site);
                                    goToStep("workstation", "forward");
                                }}
                                className={`w-full text-left p-3 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.98] flex items-center justify-between group ${
                                    selectedSite?.id === site.id
                                        ? "bg-indigo-50 border-indigo-400"
                                        : "bg-white border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40"
                                }`}
                            >
                                <div>
                                    <p className="text-sm font-semibold text-slate-800">
                                        {site.name}
                                    </p>
                                    {site.address && (
                                        <p className="text-xs text-slate-500">
                                            {site.address}
                                        </p>
                                    )}
                                </div>
                                <ChevronRight
                                    size={15}
                                    className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all duration-200"
                                />
                            </button>
                        ))}
                    </div>
                )}

                {/* STEP 5: WORKSTATION NO. (Required) */}
                {step === "workstation" && (
                    <div className="flex flex-col gap-3 flex-1">
                        <div>
                            <p className="text-sm font-semibold text-slate-800">
                                Workstation / PC Number *
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Enter your bay/PC number (or "WFH" if remote).
                            </p>
                        </div>
                        <input
                            type="text"
                            required
                            autoFocus
                            value={workstationNo}
                            onChange={(e) => setWorkstationNo(e.target.value)}
                            onKeyDown={(e) =>
                                e.key === "Enter" &&
                                workstationNo.trim() &&
                                goNext()
                            }
                            placeholder="e.g., BAY-04-PC12"
                            className="w-full bg-white border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 rounded-lg px-3 py-2.5 text-sm outline-none text-slate-700 transition-all duration-200"
                        />
                        <button
                            type="button"
                            disabled={!workstationNo.trim()}
                            onClick={goNext}
                            className="mt-auto w-full py-2.5 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none transition-all duration-200 shadow-sm"
                        >
                            Next
                        </button>
                    </div>
                )}

                {/* STEP 6: SUBJECT (Required) */}
                {step === "subject" && (
                    <div className="flex flex-col gap-3 flex-1">
                        <div>
                            <p className="text-sm font-semibold text-slate-800">
                                What is the subject of your ticket? *
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Write a short summary of the issue.
                            </p>
                        </div>
                        <input
                            type="text"
                            required
                            autoFocus
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            onKeyDown={(e) =>
                                e.key === "Enter" && subject.trim() && goNext()
                            }
                            placeholder="e.g., Headset microphone not working"
                            className="w-full bg-white border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 rounded-lg px-3 py-2.5 text-sm outline-none text-slate-700 transition-all duration-200"
                        />
                        <button
                            type="button"
                            disabled={!subject.trim()}
                            onClick={goNext}
                            className="mt-auto w-full py-2.5 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none transition-all duration-200 shadow-sm"
                        >
                            Next
                        </button>
                    </div>
                )}

                {/* STEP 7: DESCRIPTION (Required) */}
                {step === "description" && (
                    <div className="flex flex-col gap-3 flex-1">
                        <div>
                            <p className="text-sm font-semibold text-slate-800">
                                Describe your issue in detail *
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Include any error messages or steps to
                                reproduce.
                            </p>
                        </div>
                        <textarea
                            required
                            autoFocus
                            rows={6}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Provide details about your request..."
                            className="w-full bg-white border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 rounded-lg px-3 py-2.5 text-sm outline-none text-slate-700 resize-none transition-all duration-200"
                        />
                        <button
                            type="button"
                            disabled={!description.trim()}
                            onClick={goNext}
                            className="mt-auto w-full py-2.5 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none transition-all duration-200 shadow-sm"
                        >
                            Next
                        </button>
                    </div>
                )}

                {/* STEP 8: ATTACHMENTS (Optional) & SUBMIT */}
                {step === "attachments" && (
                    <div className="flex flex-col gap-3 flex-1">
                        <p className="text-sm font-semibold text-slate-800">
                            Attachments & Review
                        </p>

                        <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs space-y-1 text-slate-600 shadow-sm">
                            <p>
                                <span className="font-semibold text-slate-800">
                                    Category:
                                </span>{" "}
                                {category} ({priority})
                            </p>
                            <p>
                                <span className="font-semibold text-slate-800">
                                    Location:
                                </span>{" "}
                                {getSiteLocationLabel()} • {workstationNo}
                            </p>
                            <p className="truncate">
                                <span className="font-semibold text-slate-800">
                                    Subject:
                                </span>{" "}
                                {subject}
                            </p>
                        </div>

                        <div>
                            <label className="w-full border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/30 bg-white rounded-xl p-4 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all duration-200 group">
                                <Paperclip
                                    size={18}
                                    className="text-indigo-600 group-hover:scale-110 transition-transform duration-200"
                                />
                                <span className="text-xs font-medium text-slate-700">
                                    Click to attach files (optional)
                                </span>
                                <span className="text-[11px] text-slate-400">
                                    Screenshots, PDFs, or documents
                                </span>
                                <input
                                    type="file"
                                    multiple
                                    onChange={handleFileChange}
                                    className="hidden"
                                />
                            </label>

                            {attachments.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {attachments.map((file, idx) => (
                                        <span
                                            key={`${file.name}-${idx}`}
                                            className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-md px-2 py-1 text-[11px] text-slate-600 shadow-xs animate-chip-in"
                                        >
                                            <span className="truncate max-w-[140px]">
                                                {file.name}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeAttachment(idx)
                                                }
                                                className="text-slate-400 hover:text-red-500 transition-colors"
                                                aria-label="Remove file"
                                            >
                                                <X size={12} />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            disabled={isSubmitting || !isFormValid}
                            onClick={handleTicketSubmit}
                            className="mt-auto w-full bg-indigo-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none transition-all duration-200 shadow-sm flex items-center justify-center gap-2"
                        >
                            {isSubmitting ? (
                                <>
                                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Submitting...
                                </>
                            ) : (
                                "Submit Ticket"
                            )}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
