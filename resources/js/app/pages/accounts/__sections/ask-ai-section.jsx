import React, { useState, useEffect, useMemo, useCallback } from "react";
import { usePage } from "@inertiajs/react";
import { useSelector } from "react-redux";
import axios from "axios";
import {
    FiMessageCircle as MessageCircle,
    FiX as X,
    FiArrowLeft as ArrowLeft,
    FiBookOpen as BookOpen,
    FiTag as Tag,
    FiLogOut as LogOut,
    FiChevronRight as ChevronRight,
    FiClock as Clock,
} from "react-icons/fi";
import { IoSparkles as Sparkles } from "react-icons/io5";

import { get_ai_ticket_close_service } from "@/app/services/ai-service";
import AskCocd from "./ask-cocd";
import AskTicketCreation from "./ask-ticket-creation";
import AskResignation from "./ask-resignation";

export default function AskAiSection() {
    const { auth } = usePage().props;
    const { data } = useSelector((store) => store.app);

    const currentUser = auth?.user ?? data?.user;
    const currentUserId = currentUser?.id;
    const employee =
        auth?.user?.account_employee ?? data?.user?.account_employee;

    const departmentId = employee?.department_id ?? employee?.department?.id;
    const locationId = employee?.location_id ?? employee?.location?.id;
    const siteId = employee?.site_id ?? employee?.site?.id;

    const [isOpen, setIsOpen] = useState(false);

    // Views: 'menu' | 'cocd' | 'ticket' | 'resignation'
    const [view, setView] = useState("menu");

    // Tracks transition direction: 'forward' | 'backward'
    const [navDirection, setNavDirection] = useState("forward");

    // Keep COCD chat history persistent while switching views
    const [messages, setMessages] = useState([
        {
            role: "ai",
            text: "Hi there! Describe an infraction or scenario and I will check the Code of Conduct for you.",
        },
    ]);

    const [selectedDepartment, setSelectedDepartment] = useState(null);
    const [activeTicket, setActiveTicket] = useState(null);

    // Holds open/pending tickets across creator & support agent sessions
    const [pendingTickets, setPendingTickets] = useState([]);
    const [isLoadingTickets, setIsLoadingTickets] = useState(false);

    const creatorPendingTickets = useMemo(() => {
        if (!currentUserId) return [];
        return pendingTickets.filter(
            (t) =>
                Number(t.requester_id) === Number(currentUserId) &&
                t.status !== "closed",
        );
    }, [pendingTickets, currentUserId]);

    const openTickets = useMemo(
        () => pendingTickets.filter((t) => t.status !== "closed"),
        [pendingTickets],
    );

    const hasCreatorPending = creatorPendingTickets.length > 0;

    const upsertPendingTicket = useCallback((ticket) => {
        if (!ticket) return;
        setPendingTickets((prev) => {
            if (ticket.status === "closed") {
                return prev.filter((t) => Number(t.id) !== Number(ticket.id));
            }
            const exists = prev.some(
                (t) =>
                    (ticket.id && Number(t.id) === Number(ticket.id)) ||
                    (ticket.ticket_number &&
                        t.ticket_number === ticket.ticket_number),
            );
            if (exists) {
                return prev.map((t) =>
                    (ticket.id && Number(t.id) === Number(ticket.id)) ||
                    t.ticket_number === ticket.ticket_number
                        ? { ...t, ...ticket }
                        : t,
                );
            }
            return [ticket, ...prev];
        });
    }, []);

    // Pop up the drawer directly onto a specific ticket
    const popupSpecificTicket = useCallback(
        (ticket) => {
            if (!ticket) return;

            upsertPendingTicket(ticket);
            setNavDirection("forward");
            setSelectedDepartment({
                id: ticket.department_id,
                name:
                    ticket.department?.name ||
                    ticket.department_name ||
                    "Ticket Support",
            });
            setActiveTicket((prev) =>
                prev && Number(prev.id) === Number(ticket.id)
                    ? { ...prev, ...ticket }
                    : ticket,
            );
            setView("ticket");
            setIsOpen(true);
        },
        [upsertPendingTicket],
    );

    // Fetch unclosed tickets created by the current user on mount and pop up the latest one
    useEffect(() => {
        if (!currentUserId) {
            setIsLoadingTickets(false);
            return;
        }

        let isMounted = true;
        setIsLoadingTickets(true);

        axios
            .get("/api/ai/ai_ticket", {
                params: {
                    requester_id: currentUserId,
                    per_page: 50,
                },
            })
            .then((res) => {
                if (!isMounted) return;

                const list =
                    res?.data?.data?.data ??
                    res?.data?.data ??
                    (Array.isArray(res?.data) ? res.data : []);

                if (!Array.isArray(list)) return;

                const unclosed = list.filter(
                    (t) =>
                        Number(t.requester_id) === Number(currentUserId) &&
                        t.status !== "closed",
                );

                if (unclosed.length > 0) {
                    setPendingTickets((prev) => {
                        const merged = [...prev];
                        unclosed.forEach((item) => {
                            if (
                                !merged.some(
                                    (m) => Number(m.id) === Number(item.id),
                                )
                            ) {
                                merged.push(item);
                            }
                        });
                        return merged;
                    });

                    setActiveTicket((current) => {
                        if (current) return current;
                        const latest = unclosed[0];
                        setSelectedDepartment({
                            id: latest.department_id,
                            name:
                                latest.department?.name ||
                                latest.department_name ||
                                "Ticket Support",
                        });
                        setView("ticket");
                        setIsOpen(true);
                        return latest;
                    });
                }
            })
            .catch(() => {})
            .finally(() => {
                if (isMounted) {
                    setIsLoadingTickets(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [currentUserId]);

    // Listen on department + location + site channel:
    // Whenever the ticket creator sends a message in a specific ticket, automatically open that chat for receivers
    useEffect(() => {
        if (!window.Echo || !departmentId || !locationId || !siteId) return;

        const channelName = `department.${departmentId}.location.${locationId}.site.${siteId}`;
        const channel = window.Echo.private(channelName);

        const handleCreatorMessage = (payload) => {
            const incoming = payload?.comment;
            const ticketData = payload?.ticket;
            if (!incoming || !ticketData?.id) return;

            // Never trigger for the user who sent the message
            if (
                currentUserId &&
                incoming.user_id &&
                Number(incoming.user_id) === Number(currentUserId)
            ) {
                return;
            }

            // Automatically open the specific ticket chat when the creator sends a message
            if (
                ticketData.requester_id &&
                Number(incoming.user_id) === Number(ticketData.requester_id)
            ) {
                popupSpecificTicket(ticketData);
            }
        };

        channel.listen(".ai-ticket.commented", handleCreatorMessage);

        return () => {
            channel.stopListening(".ai-ticket.commented", handleCreatorMessage);
        };
    }, [departmentId, locationId, siteId, currentUserId, popupSpecificTicket]);

    // Subscribe to real-time replies & closures for all tracked tickets so closed popups auto-open
    const trackedTicketsKey = useMemo(() => {
        const ids = new Set();
        openTickets.forEach((t) => t?.id && ids.add(Number(t.id)));
        if (activeTicket?.id) ids.add(Number(activeTicket.id));
        return Array.from(ids)
            .sort((a, b) => a - b)
            .join(",");
    }, [openTickets, activeTicket?.id]);

    useEffect(() => {
        if (!trackedTicketsKey || !window.Echo) return;

        const ids = trackedTicketsKey.split(",").map(Number);
        const subscriptions = ids.map((ticketId) => {
            const channel = window.Echo.private(`ticket.${ticketId}`);

            const handleCommented = (payload) => {
                const incoming = payload?.comment || payload;
                if (!incoming) return;

                if (
                    currentUserId &&
                    incoming.user_id &&
                    Number(incoming.user_id) === Number(currentUserId)
                ) {
                    return;
                }

                const matchedTicket =
                    payload?.ticket ||
                    openTickets.find((t) => Number(t.id) === ticketId) ||
                    (Number(activeTicket?.id) === ticketId
                        ? activeTicket
                        : { id: ticketId });

                if (!isOpen || Number(activeTicket?.id) !== ticketId) {
                    popupSpecificTicket(matchedTicket);
                }
            };

            const handleClosed = (payload) => {
                const closedData = payload?.ticket || payload || {};
                const matchedTicket =
                    openTickets.find((t) => Number(t.id) === ticketId) ||
                    (Number(activeTicket?.id) === ticketId
                        ? activeTicket
                        : { id: ticketId });

                const updatedTicket = {
                    ...matchedTicket,
                    ...closedData,
                    id: ticketId,
                    status: "closed",
                };

                popupSpecificTicket(updatedTicket);
            };

            channel.listen(".ai-ticket.commented", handleCommented);
            channel.listen(".ai-ticket.closed", handleClosed);

            return { channel, handleCommented, handleClosed };
        });

        return () => {
            subscriptions.forEach(
                ({ channel, handleCommented, handleClosed }) => {
                    channel.stopListening(
                        ".ai-ticket.commented",
                        handleCommented,
                    );
                    channel.stopListening(".ai-ticket.closed", handleClosed);
                },
            );
        };
    }, [
        trackedTicketsKey,
        currentUserId,
        isOpen,
        activeTicket,
        openTickets,
        popupSpecificTicket,
    ]);

    const toggleOpen = () => {
        setIsOpen((prev) => {
            const next = !prev;
            if (next && hasCreatorPending) {
                setView("ticket");
                if (!activeTicket) {
                    const target = creatorPendingTickets[0];
                    setSelectedDepartment({
                        id: target.department_id,
                        name:
                            target.department?.name ||
                            target.department_name ||
                            "Ticket Support",
                    });
                    setActiveTicket(target);
                }
            }
            return next;
        });
    };

    // Close panel on Escape key
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                setIsOpen(false);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen]);

    // Open ticket chat automatically when an alert notification is clicked
    useEffect(() => {
        const handleOpenTicketFromAlert = (event) => {
            const ticket = event.detail;
            if (!ticket) return;
            popupSpecificTicket(ticket);
        };

        window.addEventListener("ai-ticket:open", handleOpenTicketFromAlert);
        return () =>
            window.removeEventListener(
                "ai-ticket:open",
                handleOpenTicketFromAlert,
            );
    }, [popupSpecificTicket]);

    const navigateTo = (nextView) => {
        if (hasCreatorPending && nextView !== "ticket") return;
        setNavDirection("forward");
        setView(nextView);
    };

    const handleSelectDepartment = (dept) => {
        setNavDirection(dept ? "forward" : "backward");
        setSelectedDepartment(dept);
    };

    const openPendingTicketChat = (ticket) => {
        popupSpecificTicket(ticket);
    };

    const handleTicketClosed = async (ticket, payload) => {
        if (ticket?.id) {
            await get_ai_ticket_close_service({
                ticket_id: ticket.id,
                ...payload,
            });
        }

        const remaining = pendingTickets.filter(
            (t) => Number(t.id) !== Number(ticket.id),
        );
        setPendingTickets(remaining);

        const remainingCreatorTickets = remaining.filter(
            (t) =>
                Number(t.requester_id) === Number(currentUserId) &&
                t.status !== "closed",
        );

        if (remainingCreatorTickets.length > 0) {
            const nextTicket = remainingCreatorTickets[0];
            setSelectedDepartment({
                id: nextTicket.department_id,
                name:
                    nextTicket.department?.name ||
                    nextTicket.department_name ||
                    "Ticket Support",
            });
            setActiveTicket(nextTicket);
        } else {
            setActiveTicket((prev) =>
                prev
                    ? {
                          ...prev,
                          status: "closed",
                          rating: payload.rating,
                          feedback: payload.feedback,
                      }
                    : prev,
            );
        }
    };

    const canGoBack = useMemo(() => {
        if (isLoadingTickets && !activeTicket) return false;
        if (view === "menu") return false;
        if (hasCreatorPending) {
            return Boolean(activeTicket) && creatorPendingTickets.length > 1;
        }
        return true;
    }, [
        isLoadingTickets,
        view,
        hasCreatorPending,
        activeTicket,
        creatorPendingTickets.length,
    ]);

    const handleBack = () => {
        if (!canGoBack) return;
        setNavDirection("backward");

        if (hasCreatorPending) {
            setActiveTicket(null);
            setSelectedDepartment(null);
            return;
        }

        if (activeTicket) {
            setActiveTicket(null);
            setSelectedDepartment(null);
            setView("menu");
            return;
        }

        if (view === "ticket" && selectedDepartment) {
            setSelectedDepartment(null);
        } else {
            setView("menu");
        }
    };

    const getHeaderTitle = () => {
        if (isLoadingTickets && !activeTicket && view === "menu") {
            return "Loading Assistant...";
        }
        if (view === "cocd") return "Ask AI For Code of Conduct";
        if (view === "ticket") {
            if (activeTicket) {
                return `${activeTicket.ticket_number || "Ticket"} - ${
                    activeTicket.department?.name ||
                    activeTicket.department_name ||
                    "Chat"
                }`;
            }
            return selectedDepartment
                ? `New Ticket - ${selectedDepartment.name}`
                : "Select a Department";
        }
        if (view === "resignation") return "File Resignation";
        return "AI Assistant";
    };

    const showInitialLoader =
        isLoadingTickets && !activeTicket && view === "menu";

    const viewKey = showInitialLoader
        ? "loading-tickets"
        : `${view}-${activeTicket?.id ?? selectedDepartment?.id ?? "root"}`;

    return (
        <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end pointer-events-none">
            <style>{`
                @keyframes slideInForward {
                    from {
                        opacity: 0;
                        transform: translateX(18px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }
                @keyframes slideInBackward {
                    from {
                        opacity: 0;
                        transform: translateX(-18px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }
                @keyframes fadeSlideUp {
                    from {
                        opacity: 0;
                        transform: translateY(8px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
                .animate-slide-forward {
                    animation: slideInForward 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
                .animate-slide-backward {
                    animation: slideInBackward 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
                .animate-header-title {
                    animation: fadeSlideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
            `}</style>

            {/* Expanded AI Window */}
            <div
                role="dialog"
                aria-label={getHeaderTitle()}
                aria-hidden={!isOpen}
                inert={!isOpen ? "" : undefined}
                className={`
                    mb-3 w-[calc(100vw-3rem)] sm:w-96 h-[500px] max-h-[calc(100vh-7rem)]
                    bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden
                    origin-bottom-right flex flex-col
                    transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]
                    ${
                        isOpen
                            ? "opacity-100 scale-100 translate-y-0 pointer-events-auto visible"
                            : "opacity-0 scale-90 translate-y-4 pointer-events-none invisible"
                    }
                `}
            >
                {/* Header */}
                <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-4 flex justify-between items-center text-white shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
                            <button
                                type="button"
                                onClick={handleBack}
                                className={`p-1.5 rounded-full hover:bg-white/20 transition-all duration-200 absolute ${
                                    canGoBack
                                        ? "opacity-100 scale-100 rotate-0 pointer-events-auto"
                                        : "opacity-0 scale-75 -rotate-45 pointer-events-none"
                                }`}
                                aria-label="Go back"
                            >
                                <ArrowLeft size={18} />
                            </button>
                            <Sparkles
                                size={20}
                                className={`text-purple-200 transition-all duration-200 absolute ${
                                    !canGoBack
                                        ? "opacity-100 scale-100 rotate-0"
                                        : "opacity-0 scale-75 rotate-45 pointer-events-none"
                                }`}
                            />
                        </div>

                        <h3
                            key={getHeaderTitle()}
                            className="font-semibold text-sm truncate animate-header-title"
                        >
                            {getHeaderTitle()}
                        </h3>
                    </div>

                    <button
                        type="button"
                        onClick={toggleOpen}
                        className="hover:bg-white/20 active:scale-90 p-1.5 rounded-full transition-all duration-150 shrink-0"
                        aria-label="Close"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Quick Switcher Bar when multiple pending tickets are open */}
                {view === "ticket" && openTickets.length > 1 && (
                    <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 shrink-0 mr-1">
                            Pending ({openTickets.length}):
                        </span>
                        {openTickets.map((t) => {
                            const isCurrent =
                                activeTicket &&
                                Number(activeTicket.id) === Number(t.id);
                            return (
                                <button
                                    key={t.id || t.ticket_number}
                                    type="button"
                                    onClick={() => openPendingTicketChat(t)}
                                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                                        isCurrent
                                            ? "bg-indigo-600 text-white shadow-xs"
                                            : "bg-white text-slate-700 border border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
                                    }`}
                                >
                                    {t.ticket_number}
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* Animated View Container */}
                <div
                    key={viewKey}
                    className={`flex-1 flex flex-col min-h-0 ${
                        navDirection === "forward"
                            ? "animate-slide-forward"
                            : "animate-slide-backward"
                    }`}
                >
                    {/* INITIAL LOADING STATE */}
                    {showInitialLoader && (
                        <div className="flex-1 bg-slate-50 p-5 flex flex-col items-center justify-center gap-3 text-center">
                            <span className="w-7 h-7 border-[3px] border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                            <div>
                                <p className="text-xs font-semibold text-slate-700">
                                    Checking your tickets...
                                </p>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                    Please wait a moment
                                </p>
                            </div>
                        </div>
                    )}

                    {/* VIEW 1: MAIN MENU */}
                    {!showInitialLoader &&
                        view === "menu" &&
                        !hasCreatorPending && (
                            <div className="p-5 flex-1 bg-slate-50 flex flex-col justify-center gap-3 overflow-y-auto">
                                <div className="mb-1">
                                    <p className="text-sm font-semibold text-slate-800">
                                        How can I help you today?
                                    </p>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Choose an option below to get started.
                                    </p>
                                </div>

                                {openTickets.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            openPendingTicketChat(
                                                openTickets[0],
                                            )
                                        }
                                        className="w-full text-left p-3.5 bg-amber-50 hover:bg-amber-100/80 border border-amber-200 rounded-xl shadow-xs transition-all duration-200 flex items-center justify-between group"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 rounded-lg bg-amber-100 text-amber-700">
                                                <Clock size={17} />
                                            </div>
                                            <div>
                                                <p className="text-sm font-semibold text-amber-900">
                                                    Active Ticket Chats (
                                                    {openTickets.length})
                                                </p>
                                                <p className="text-xs text-amber-700">
                                                    Resume open support
                                                    conversations
                                                </p>
                                            </div>
                                        </div>
                                        <ChevronRight
                                            size={18}
                                            className="text-amber-600 group-hover:translate-x-1 transition-transform"
                                        />
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => navigateTo("cocd")}
                                    className="w-full text-left p-4 bg-white hover:bg-purple-50 border border-slate-200 hover:border-purple-300 rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-between group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 rounded-lg bg-purple-100 text-purple-600 transition-transform duration-200 group-hover:scale-105">
                                            <BookOpen size={18} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-slate-800">
                                                Ask For COCD
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                Check Code of Conduct &
                                                penalties
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight
                                        size={18}
                                        className="text-slate-400 group-hover:text-purple-600 group-hover:translate-x-1 transition-all duration-200"
                                    />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveTicket(null);
                                        setSelectedDepartment(null);
                                        navigateTo("ticket");
                                    }}
                                    className="w-full text-left p-4 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-between group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 rounded-lg bg-indigo-100 text-indigo-600 transition-transform duration-200 group-hover:scale-105">
                                            <Tag size={18} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-slate-800">
                                                Create a Ticket
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                Submit a request to a department
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight
                                        size={18}
                                        className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all duration-200"
                                    />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => navigateTo("resignation")}
                                    className="w-full text-left p-4 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-between group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 rounded-lg bg-rose-100 text-rose-600 transition-transform duration-200 group-hover:scale-105">
                                            <LogOut size={18} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-slate-800">
                                                File Resignation
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                Submit resignation notice to HR
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight
                                        size={18}
                                        className="text-slate-400 group-hover:text-rose-600 group-hover:translate-x-1 transition-all duration-200"
                                    />
                                </button>
                            </div>
                        )}

                    {/* VIEW 2: ASK FOR COCD */}
                    {!showInitialLoader &&
                        view === "cocd" &&
                        !hasCreatorPending && (
                            <AskCocd
                                isOpen={isOpen}
                                messages={messages}
                                setMessages={setMessages}
                            />
                        )}

                    {/* VIEW 3: SPECIFIC TICKET CHAT OR CREATE TICKET */}
                    {!showInitialLoader && view === "ticket" && (
                        <AskTicketCreation
                            activeTicket={activeTicket}
                            selectedDepartment={selectedDepartment}
                            setSelectedDepartment={handleSelectDepartment}
                            onTicketCreated={(newTicket) => {
                                upsertPendingTicket(newTicket);
                                setActiveTicket(newTicket);
                            }}
                            onCloseTicket={handleTicketClosed}
                            onBackToMenu={() => {
                                setNavDirection("backward");
                                setActiveTicket(null);
                                setSelectedDepartment(null);
                                if (!hasCreatorPending) {
                                    setView("menu");
                                }
                            }}
                        />
                    )}

                    {/* VIEW 4: FILE RESIGNATION */}
                    {!showInitialLoader &&
                        view === "resignation" &&
                        !hasCreatorPending && (
                            <AskResignation
                                onBackToMenu={() => {
                                    setNavDirection("backward");
                                    setView("menu");
                                }}
                            />
                        )}
                </div>
            </div>

            {/* Floating Action Button (FAB) */}
            <button
                type="button"
                onClick={toggleOpen}
                aria-expanded={isOpen}
                aria-label="Toggle AI Chat"
                className={`
                    pointer-events-auto relative flex h-14 w-14 items-center justify-center rounded-full shadow-lg hover:shadow-xl
                    transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] transform hover:-translate-y-1 active:scale-95
                    ${
                        isOpen
                            ? "bg-slate-800 text-white hover:bg-slate-700"
                            : "bg-gradient-to-r from-indigo-600 to-purple-600 text-white"
                    }
                `}
            >
                {!isOpen && openTickets.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white shadow ring-2 ring-white">
                        {openTickets.length}
                    </span>
                )}

                <div
                    className={`transition-all duration-300 absolute ${
                        isOpen
                            ? "scale-100 rotate-0 opacity-100"
                            : "scale-50 -rotate-90 opacity-0"
                    }`}
                >
                    <X size={26} />
                </div>
                <div
                    className={`transition-all duration-300 ${
                        isOpen
                            ? "scale-50 rotate-90 opacity-0"
                            : "scale-100 rotate-0 opacity-100"
                    }`}
                >
                    <MessageCircle size={26} />
                </div>
            </button>
        </div>
    );
}
