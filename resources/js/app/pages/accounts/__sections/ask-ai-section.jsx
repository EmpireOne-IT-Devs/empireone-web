import React, { useState, useEffect } from "react";
import {
    FiMessageCircle as MessageCircle,
    FiX as X,
    FiArrowLeft as ArrowLeft,
    FiBookOpen as BookOpen,
    FiTag as Tag,
    FiLogOut as LogOut,
    FiChevronRight as ChevronRight,
} from "react-icons/fi";
import { IoSparkles as Sparkles } from "react-icons/io5";

import AskCocd from "./ask-cocd";
import AskTicketCreation from "./ask-ticket-creation";
import AskResignation from "./ask-resignation";

export default function AskAiSection() {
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

    const toggleOpen = () => setIsOpen((prev) => !prev);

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

            setNavDirection("forward");
            setSelectedDepartment({
                id: ticket.department_id,
                name: ticket.department_name || "Ticket Support",
            });
            setActiveTicket(ticket);
            setView("ticket");
            setIsOpen(true);
        };

        window.addEventListener("ai-ticket:open", handleOpenTicketFromAlert);
        return () =>
            window.removeEventListener(
                "ai-ticket:open",
                handleOpenTicketFromAlert
            );
    }, []);

    const navigateTo = (nextView) => {
        setNavDirection("forward");
        setView(nextView);
    };

    const handleSelectDepartment = (dept) => {
        setNavDirection(dept ? "forward" : "backward");
        setSelectedDepartment(dept);
    };

    const handleBack = () => {
        setNavDirection("backward");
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
        if (view === "cocd") return "Ask AI For Code of Conduct";
        if (view === "ticket") {
            if (activeTicket) {
                return `${activeTicket.ticket_number} - ${activeTicket.department_name || "Chat"}`;
            }
            return selectedDepartment
                ? `New Ticket - ${selectedDepartment.name}`
                : "Select a Department";
        }
        if (view === "resignation") return "File Resignation";
        return "AI Assistant";
    };

    const viewKey = `${view}-${activeTicket?.id ?? selectedDepartment?.id ?? "root"}`;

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
                                    view !== "menu"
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
                                    view === "menu"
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

                {/* Animated View Container */}
                <div
                    key={viewKey}
                    className={`flex-1 flex flex-col min-h-0 ${
                        navDirection === "forward"
                            ? "animate-slide-forward"
                            : "animate-slide-backward"
                    }`}
                >
                    {/* VIEW 1: MAIN MENU */}
                    {view === "menu" && (
                        <div className="p-5 flex-1 bg-slate-50 flex flex-col justify-center gap-3 overflow-y-auto">
                            <div className="mb-2">
                                <p className="text-sm font-semibold text-slate-800">
                                    How can I help you today?
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Choose an option below to get started.
                                </p>
                            </div>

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
                                            Check Code of Conduct & penalties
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
                    {view === "cocd" && (
                        <AskCocd
                            isOpen={isOpen}
                            messages={messages}
                            setMessages={setMessages}
                        />
                    )}

                    {/* VIEW 3: CREATE A TICKET / TICKET CHAT */}
                    {view === "ticket" && (
                        <AskTicketCreation
                            activeTicket={activeTicket}
                            selectedDepartment={selectedDepartment}
                            setSelectedDepartment={handleSelectDepartment}
                            onBackToMenu={() => {
                                setNavDirection("backward");
                                setActiveTicket(null);
                                setSelectedDepartment(null);
                                setView("menu");
                            }}
                        />
                    )}

                    {/* VIEW 4: FILE RESIGNATION */}
                    {view === "resignation" && (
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