import { changeTaskStatus } from '../services/task-status.service.js';

export function createTaskController({ changeStatus = changeTaskStatus } = {}) {
  return {
    async updateStatus(req, res, next) {
      try {
        const { taskId } = req.validated.params;
        const { status } = req.validated.body;

        const task = await changeStatus({
          taskId,
          status,
          userId: req.user.id,
        });

        return res.status(200).json({
          success: true,
          data: { task },
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}

export const taskController = createTaskController();
