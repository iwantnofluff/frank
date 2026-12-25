"use client";

import { use } from "react";
import { useProject } from "@/hooks/use-project";
import { useIsStaff } from "@/hooks/use-is-staff";
import { ClientReport } from "@/components/report/ClientReport";

// A client's Report, opened beside Settings on any of its projects (decided
// directly, 25 Dec 2026). The team's only, to begin with (decided directly).
export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: project, isPending } = useProject(id);
  const { isStaff, isPending: staffPending } = useIsStaff();
  if (staffPending || isPending) return <div className="pad" />;
  if (!isStaff || !project?.client_id) {
    return (
      <div className="pad">
        <div className="empty">
          <b>{isStaff ? "This project can’t be found" : "Reports are your agency’s"}</b>
        </div>
      </div>
    );
  }
  return <ClientReport key={id} projectId={id} clientId={project.client_id} clientName={project.clients?.name ?? "Client"} />;
}
