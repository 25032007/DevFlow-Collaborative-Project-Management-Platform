import { Router } from 'express';
import { z } from 'zod';
import { requireAuth as defaultRequireAuth } from '../middleware/require-auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import { createDeleteTaskController, createTaskController } from '../controllers/task.controller.js';
import { TASK_STATUSES } from '../services/task-status.service.js';

const uuid = z.string().uuid();
const paramsSchema = z.object({
  taskId: uuid,
  projectId: uuid.optional(),
});
const querySchema = z.object({
  organizationId: uuid.optional(),
});

const updateTaskStatusSchema = {
  params: z.object({
    taskId: z.string().uuid('taskId must be a valid UUID'),
  }),
  body: z.object({
    status: z.enum(TASK_STATUSES),
  }),
};

function validateOrganizationHeader(req, res, next) {
  const organizationId = req.get('x-organization-id');
  if (!organizationId) return next();

  const parsed = uuid.safeParse(organizationId);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: [{ field: 'headers.x-organization-id', message: 'Must be a valid organization UUID' }],
    });
  }

  req.organizationScopeId = parsed.data;
  return next();
}

/**
 * Router is mounted at both /tasks and /projects/:projectId/tasks.
 * The projectId route parameter, when present, is checked against the task's
 * persisted project by the service before authorization or mutation.
 */
export function createTaskRouter(optionsOrService = {}) {
  const isCustomOptions =
    optionsOrService &&
    (typeof optionsOrService.requireAuth === 'function' ||
      optionsOrService.controller !== undefined);

  const requireAuth = isCustomOptions && optionsOrService.requireAuth
    ? optionsOrService.requireAuth
    : defaultRequireAuth;

  const statusController = isCustomOptions && optionsOrService.controller
    ? optionsOrService.controller
    : createTaskController();

  const deleteController = createDeleteTaskController(
    !isCustomOptions && optionsOrService && typeof optionsOrService.deleteTask === 'function'
      ? { deleteTask: (args) => optionsOrService.deleteTask(args) }
      : undefined,
  );

  const router = Router({ mergeParams: true });

  router.patch(
    '/:taskId/status',
    requireAuth,
    validateRequest(updateTaskStatusSchema),
    statusController.updateStatus,
  );

  router.delete(
    '/:taskId',
    requireAuth,
    validateRequest({ params: paramsSchema, query: querySchema }),
    validateOrganizationHeader,
    deleteController,
  );

  return router;
}

export default createTaskRouter();
