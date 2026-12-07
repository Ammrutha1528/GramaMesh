export interface FormattedNotification {
  title: string;
  description: string;
  tone: "emerald" | "blue" | "amber" | "red" | "slate";
  badge: string;
}

const STATUS_MAP: Record<string, FormattedNotification> = {
  OPEN: {
    title: "Request Opened",
    description: "Your service request is open and searching for nearby verified workers.",
    tone: "blue",
    badge: "Open",
  },
  ASSIGNED: {
    title: "Worker Assigned",
    description: "A verified worker has accepted your request. You can track their live location.",
    tone: "emerald",
    badge: "Assigned",
  },
  EN_ROUTE: {
    title: "Worker On the Way",
    description: "Your assigned worker is en route to your service location.",
    tone: "blue",
    badge: "En Route",
  },
  IN_PROGRESS: {
    title: "Work In Progress",
    description: "Your worker has started working on your service request.",
    tone: "amber",
    badge: "In Progress",
  },
  AWAITING_CONFIRMATION: {
    title: "Ready for Your Confirmation",
    description: "The worker marked the job complete. Please inspect and confirm completion.",
    tone: "emerald",
    badge: "Action Needed",
  },
  COMPLETED: {
    title: "Request Completed",
    description: "This service request is completed. Thank you for using GramaMesh!",
    tone: "emerald",
    badge: "Completed",
  },
  CANCELLED: {
    title: "Request Cancelled",
    description: "This service request has been cancelled.",
    tone: "slate",
    badge: "Cancelled",
  },
  DISPUTED: {
    title: "Dispute Escalated",
    description: "A dispute was logged and escalated to the village admin for resolution.",
    tone: "red",
    badge: "Disputed",
  },
};

export function formatNotificationEvent(
  eventKey: string,
  requestSummary?: string | null
): FormattedNotification {
  const parts = eventKey.split(":");
  const prefix = parts[0]?.toLowerCase() ?? "";

  if (prefix === "assigned") {
    return {
      title: "Worker Assigned to Your Request",
      description: requestSummary
        ? `A verified worker is assigned to "${requestSummary}". Track them live on the map.`
        : "A verified worker has accepted your request. Track them live on the map.",
      tone: "emerald",
      badge: "Assigned",
    };
  }

  if (prefix === "status") {
    const statusKey = (parts[2] ?? parts[1] ?? "").toUpperCase();
    const mapped = STATUS_MAP[statusKey];
    if (mapped) {
      return {
        ...mapped,
        description: requestSummary ? `${mapped.description} (${requestSummary})` : mapped.description,
      };
    }
  }

  if (prefix === "quote") {
    return {
      title: "New Service Cost Estimate",
      description: requestSummary
        ? `A cost estimate was submitted for "${requestSummary}". Review and approve to proceed.`
        : "A worker submitted a service cost estimate for your approval.",
      tone: "blue",
      badge: "Quote",
    };
  }

  if (prefix === "offer") {
    return {
      title: "New Nearby Job Offer",
      description: requestSummary
        ? `A nearby resident needs help with "${requestSummary}".`
        : "A new service request is available nearby.",
      tone: "emerald",
      badge: "Job Offer",
    };
  }

  if (prefix === "dispute") {
    return {
      title: "Dispute Update",
      description: requestSummary
        ? `Admin update on dispute for "${requestSummary}".`
        : "There is an update on your request dispute.",
      tone: "red",
      badge: "Dispute",
    };
  }

  if (prefix === "approval" || prefix === "worker") {
    return {
      title: "Worker Account Update",
      description: "Your worker verification or skill status has been updated by the village admin.",
      tone: "emerald",
      badge: "Account",
    };
  }

  return {
    title: "Service Update",
    description: requestSummary
      ? `Update on your request "${requestSummary}".`
      : "There is a new update on your GramaMesh activity.",
    tone: "slate",
    badge: "Update",
  };
}
