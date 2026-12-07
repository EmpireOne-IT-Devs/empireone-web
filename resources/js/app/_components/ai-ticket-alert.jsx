import React, { useEffect, useState, useCallback, useRef } from "react";
import { usePage } from "@inertiajs/react";

const PRIORITY_STYLES = {
    urgent: {
        badge: "bg-red-100 text-red-700 border-red-200",
        border: "border-l-4 border-l-red-600",
        dot: "bg-red-600 animate-ping",
    },
    high: {
        badge: "bg-orange-100 text-orange-700 border-orange-200",
        border: "border-l-4 border-l-orange-500",
        dot: "bg-orange-500",
    },
    medium: {
        badge: "bg-amber-100 text-amber-700 border-amber-200",
        border: "border-l-4 border-l-amber-500",
        dot: "bg-amber-500",
    },
    low: {
        badge: "bg-emerald-100 text-emerald-700 border-emerald-200",
        border: "border-l-4 border-l-emerald-500",
        dot: "bg-emerald-500",
    },
};

let sharedAudio = null;
let sharedAudioSrc = null;

function getAlertAudio(soundUrl) {
    if (typeof window === "undefined") return null;

    if (!sharedAudio || sharedAudioSrc !== soundUrl) {
        sharedAudio = new Audio(soundUrl);
        sharedAudio.preload = "auto";
        sharedAudioSrc = soundUrl;
    }

    return sharedAudio;
}

function playAlertSound(soundUrl) {
    const audio = getAlertAudio(soundUrl);
    if (!audio) return;

    audio.volume = 0.85;
    audio.currentTime = 0;
    audio.play().catch(() => {});
}

function stopAlertSound() {
    if (!sharedAudio) return;

    sharedAudio.pause();
    sharedAudio.currentTime = 0;
}

export default function AITicketAlert({
    shouldAlert = true,
    soundUrl = "/mp3/alert.mp3",
    repeatIntervalMs = 4000,
    onNewTicket = null,
    onSelectTicket = null,
}) {
    const { auth } = usePage().props;
    const authUserId = auth?.user?.id;
    const employee = auth?.user?.account_employee;

    const departmentId = employee?.department_id ?? employee?.department?.id;
    const locationId = employee?.location_id ?? employee?.location?.id;
    const siteId = employee?.site_id ?? employee?.site?.id;

    const [alerts, setAlerts] = useState([]);
    const [isMuted, setIsMuted] = useState(false);
    const originalTitleRef = useRef(
        typeof document !== "undefined" ? document.title : "",
    );

    const dismissAlert = useCallback((alertKey) => {
        setAlerts((prev) => prev.filter((item) => item._alertKey !== alertKey));
    }, []);

    const clearAllAlerts = useCallback(() => {
        stopAlertSound();
        setAlerts([]);
    }, []);

    const handleCardClick = useCallback(
        (ticket) => {
            dismissAlert(ticket._alertKey);

            if (typeof window !== "undefined") {
                window.dispatchEvent(
                    new CustomEvent("ai-ticket:open", { detail: ticket }),
                );
            }

            if (typeof onSelectTicket === "function") {
                onSelectTicket(ticket);
            }
        },
        [dismissAlert, onSelectTicket],
    );

    // Unlock HTML5 Audio & request OS notification permission on first interaction
    useEffect(() => {
        if (!shouldAlert) return;

        const unlockAlerts = () => {
            const audio = getAlertAudio(soundUrl);
            if (audio) {
                audio.muted = true;
                audio
                    .play()
                    .then(() => {
                        audio.pause();
                        audio.currentTime = 0;
                        audio.muted = false;
                    })
                    .catch(() => {
                        audio.muted = false;
                    });
            }

            if (
                typeof window !== "undefined" &&
                "Notification" in window &&
                Notification.permission === "default"
            ) {
                Notification.requestPermission().catch(() => {});
            }
        };

        window.addEventListener("click", unlockAlerts, { once: true });
        window.addEventListener("keydown", unlockAlerts, { once: true });
        window.addEventListener("touchstart", unlockAlerts, { once: true });

        return () => {
            window.removeEventListener("click", unlockAlerts);
            window.removeEventListener("keydown", unlockAlerts);
            window.removeEventListener("touchstart", unlockAlerts);
        };
    }, [shouldAlert, soundUrl]);

    // Repeat /mp3/alert.mp3 and flash browser tab title while alerts remain open
    const activeCount = alerts.length;
    useEffect(() => {
        if (!shouldAlert || activeCount === 0) {
            stopAlertSound();
            return;
        }

        if (isMuted) {
            stopAlertSound();
        }

        const soundInterval = !isMuted
            ? setInterval(() => {
                  playAlertSound(soundUrl);
              }, repeatIntervalMs)
            : null;

        let showAlertTitle = true;
        const titleInterval = setInterval(() => {
            document.title = showAlertTitle
                ? `(${activeCount}) New Ticket Alert!`
                : originalTitleRef.current;
            showAlertTitle = !showAlertTitle;
        }, 1000);

        return () => {
            if (soundInterval) clearInterval(soundInterval);
            clearInterval(titleInterval);
            document.title = originalTitleRef.current;
        };
    }, [shouldAlert, activeCount, isMuted, soundUrl, repeatIntervalMs]);

    // Subscribe strictly to same department + location + site channel
    useEffect(() => {
        if (!shouldAlert || !window.Echo) return;
        if (!departmentId || !locationId || !siteId) return;

        const channelName = `department.${departmentId}.location.${locationId}.site.${siteId}`;
        const channel = window.Echo.private(channelName);

        channel.listen(".ai-ticket.created", (ticket) => {
            // Never alert the user who created the ticket
            if (
                authUserId &&
                ticket.requester_id &&
                Number(ticket.requester_id) === Number(authUserId)
            ) {
                return;
            }

            // Confirm department, location, and site all match
            if (
                Number(ticket.department_id) !== Number(departmentId) ||
                Number(ticket.location_id) !== Number(locationId) ||
                Number(ticket.site_id) !== Number(siteId)
            ) {
                return;
            }

            const alertKey = `${ticket.id}-${Date.now()}`;
            const ticketWithKey = { ...ticket, _alertKey: alertKey };

            setAlerts((prev) => [ticketWithKey, ...prev]);
            setIsMuted(false);
            playAlertSound(soundUrl);

            if (
                typeof window !== "undefined" &&
                "Notification" in window &&
                Notification.permission === "granted"
            ) {
                const desktopNotif = new Notification(
                    `${ticket.ticket_number} (${ticket.priority?.toUpperCase()})`,
                    {
                        body: `${ticket.subject} — ${ticket.requester_name || "Employee"}`,
                        tag: alertKey,
                    },
                );

                desktopNotif.onclick = () => {
                    window.focus();
                    handleCardClick(ticketWithKey);
                    desktopNotif.close();
                };
            }

            if (typeof onNewTicket === "function") {
                onNewTicket(ticket);
            }
        });

        return () => {
            window.Echo.leave(channelName);
        };
    }, [
        shouldAlert,
        authUserId,
        departmentId,
        locationId,
        siteId,
        soundUrl,
        onNewTicket,
        handleCardClick,
    ]);

    if (!shouldAlert || alerts.length === 0) return null;

    return (
        <div className="fixed bottom-5 right-5 z-50 flex max-h-[85vh] w-full max-w-sm flex-col gap-3 overflow-y-auto p-1 pointer-events-none">
            <div className="pointer-events-auto flex items-center justify-end gap-2">
                <button
                    type="button"
                    onClick={() => setIsMuted((prev) => !prev)}
                    className="rounded-full bg-gray-900/90 px-3 py-1 text-xs font-medium text-white shadow hover:bg-gray-800"
                >
                    {isMuted ? "Unmute sound" : "Mute sound"}
                </button>

                {alerts.length > 1 && (
                    <button
                        type="button"
                        onClick={clearAllAlerts}
                        className="rounded-full bg-gray-900/90 px-3 py-1 text-xs font-medium text-white shadow hover:bg-gray-800"
                    >
                        Clear all ({alerts.length})
                    </button>
                )}
            </div>

            {alerts.map((ticket) => {
                const style =
                    PRIORITY_STYLES[ticket.priority] || PRIORITY_STYLES.medium;

                return (
                    <div
                        key={ticket._alertKey}
                        onClick={() => handleCardClick(ticket)}
                        className={`pointer-events-auto cursor-pointer rounded-lg bg-white p-4 shadow-xl ring-1 ring-black/10 transition-all duration-300 hover:bg-gray-50 ${style.border}`}
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="relative flex h-2.5 w-2.5">
                                    <span
                                        className={`inline-flex h-full w-full rounded-full ${style.dot}`}
                                    />
                                </span>
                                <span className="text-xs font-bold tracking-wide text-gray-900">
                                    {ticket.ticket_number}
                                </span>
                                <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${style.badge}`}
                                >
                                    {ticket.priority}
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    dismissAlert(ticket._alertKey);
                                }}
                                aria-label="Dismiss alert"
                                className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                            >
                                <svg
                                    className="h-4 w-4"
                                    viewBox="0 0 20 20"
                                    fill="currentColor"
                                >
                                    <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                                </svg>
                            </button>
                        </div>

                        <p className="mt-1.5 line-clamp-1 text-sm font-semibold text-gray-900">
                            {ticket.subject}
                        </p>

                        <p className="mt-0.5 text-xs text-gray-600">
                            {ticket.category}
                            {ticket.campaign_account
                                ? ` • ${ticket.campaign_account}`
                                : ""}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2 text-[11px] text-gray-500">
                            <span className="font-medium text-gray-700">
                                {ticket.requester_name || "Employee"}
                            </span>
                            <span>{ticket.site_location}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
