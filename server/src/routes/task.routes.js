import { Router } from 'express';
import { z } from 'zod';
import { requireAuth as defaultRequireAuth } from '../middleware/require-auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import { createTaskController } from '../controllers/task.controller.js';
import { TASK_STATUSES } from '../services/task-status.service.js';

const updateTaskStatusSchema = {
  params: z.object({
    taskId: z.string().uuid('taskId must be a valid UUID'),
  }),
  body: z.object({
    status: z.enum(TASK_STATUSES),
  }),
};

export function createTaskRouter({
  requireAuth = defaultRequireAuth,
  controller = createTaskController(),
} = {}) {
  const router = Router();

  router.patch(
    '/:taskId/status',
    requireAuth,
    validateRequest(updateTaskStatusSchema),
    controller.updateStatus
  );

  return router;
}

export default createTaskRouter();
