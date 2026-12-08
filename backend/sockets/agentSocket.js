import logger from '../utils/logger.js';

export function registerAgentSocket(io, socket) {
  const userId = socket.userId;

  socket.on('agent:status', async () => {
    try {
      const { default: User } = await import('../models/User.js');
      const user = await User.findById(userId).select('agentStatus agentLastRun agentNextRun');
      socket.emit('agent:status', {
        status: user?.agentStatus || 'idle',
        lastRun: user?.agentLastRun || null,
        nextRun: user?.agentNextRun || null,
      });
    } catch (err) {
      logger.warn(`[AgentSocket] Failed to fetch status for ${userId}: ${err.message}`);
    }
  });
}
