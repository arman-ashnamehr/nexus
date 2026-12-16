import { z } from "zod";

import { decideApproval } from "@/lib/ai/approvals/approval-manager";

const approvalIdSchema = z.string().uuid();
const approvalDecisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ approvalId: string }> },
) {
  const { approvalId } = await params;
  const idValidation = approvalIdSchema.safeParse(approvalId);

  if (!idValidation.success) {
    return Response.json({ error: "Invalid approval ID." }, { status: 400 });
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const validation = approvalDecisionSchema.safeParse(payload);

  if (!validation.success) {
    return Response.json(
      {
        error: "Invalid approval decision.",
        details: validation.error.issues.map((issue) => issue.message),
      },
      { status: 400 },
    );
  }

  try {
    const result = decideApproval(approvalId, validation.data.decision);

    switch (result.outcome) {
      case "recorded":
        return Response.json({ approval: result.approval });
      case "not_found":
        return Response.json({ error: "Approval request not found." }, { status: 404 });
      case "already_decided":
        return Response.json(
          { error: "Approval request is no longer pending." },
          { status: 409 },
        );
      case "invalid_decision":
        return Response.json({ error: "Invalid approval decision." }, { status: 400 });
    }
  } catch {
    return Response.json(
      { error: "Unable to record the approval decision." },
      { status: 500 },
    );
  }
}
