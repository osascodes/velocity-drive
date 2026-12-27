import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../../lib/server/context';
import { withDatabaseLock } from '../../../../lib/server/db';
import { ApprovalMode } from '../../../../types';
import { withApi } from '../../../../lib/server/request-store';

async function handlePatch(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication required.' },
      { status: 401 }
    );
  }
  if (session.role !== 'ADMIN') {
    return NextResponse.json(
      { success: false, message: 'Administrator privileges required.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();

    const updated = await withDatabaseLock((db) => {
      const scoped = getScopedData(db, session);
      const settings = scoped.approvalSettings;

      if (['HYBRID', 'AUTO_ALL', 'MANUAL_ALL'].includes(body.approvalMode)) {
        settings.approvalMode = body.approvalMode as ApprovalMode;
      }
      if (body.autoApproveMaxDays !== undefined) {
        settings.autoApproveMaxDays = Math.max(
          1,
          Math.min(60, Number(body.autoApproveMaxDays) || 7)
        );
      }
      if (body.autoApproveMaxAmount !== undefined) {
        settings.autoApproveMaxAmount = Math.max(
          200,
          Number(body.autoApproveMaxAmount) || 3500
        );
      }
      if (body.requireReviewForConciergeDelivery !== undefined) {
        settings.requireReviewForConciergeDelivery = Boolean(
          body.requireReviewForConciergeDelivery
        );
      }
      settings.updatedAt = new Date().toISOString();
      if (scoped.workspace) scoped.workspace.updatedAt = settings.updatedAt;
      return { ...settings };
    });

    return NextResponse.json({
      success: true,
      message: 'Hybrid approval rules updated.',
      data: updated,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to update approval settings.' },
      { status: 400 }
    );
  }
}

export const PATCH = withApi(handlePatch);
