import User from '../models/User.js';
import CandidateProfile from '../models/CandidateProfile.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt.js';
import { generateToken, hashToken } from '../utils/crypto.js';
import { sendSuccess } from '../utils/response.js';
import { createError } from '../utils/errors.js';
import { sendEmail } from '../integrations/email/emailService.js';
import logger from '../utils/logger.js';
import { initDefaultPermissions } from '../permissions/permissionService.js';

// POST /api/auth/register
export async function register(req, res, next) {
  try {
    const { firstName, lastName, email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) return next(createError(409, 'An account with this email already exists'));

    const verificationToken = generateToken();
    const user = await User.create({
      firstName,
      lastName,
      email,
      password,
      emailVerificationToken: hashToken(verificationToken),
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    // Create empty candidate profile
    await CandidateProfile.create({ userId: user._id, firstName, lastName, email });

    // Set up default permissions (all auto-allowed so no prompts)
    await initDefaultPermissions(user._id);

    // Send verification email non-blocking so slow/offline SMTP never blocks account creation
    setImmediate(() => {
      sendEmail({
        to: email,
        subject: 'Verify your Mauka account',
        template: 'email-verification',
        data: {
          firstName,
          verificationUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/auth/verify-email?token=${verificationToken}`,
        },
      }).catch((emailErr) => {
        logger.warn('Verification email failed to send:', emailErr.message);
      });
    });

    const accessToken = signAccessToken({ userId: user._id });
    const refreshToken = signRefreshToken({ userId: user._id });

    // Store refresh token
    user.refreshTokens = [hashToken(refreshToken)];
    await user.save();

    logger.info(`New user registered: ${email}`);

    sendSuccess(
      res,
      {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          emailVerified: user.emailVerified,
          onboardingCompleted: user.onboardingCompleted,
        },
        accessToken,
        refreshToken,
      },
      'Account created successfully',
      201
    );
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/login
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password +refreshTokens');
    if (!user) return next(createError(401, 'Invalid email or password'));

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return next(createError(401, 'Invalid email or password'));

    if (!user.isActive) return next(createError(403, 'Account has been deactivated'));

    const accessToken = signAccessToken({ userId: user._id });
    const refreshToken = signRefreshToken({ userId: user._id });

    // Keep last 5 refresh tokens
    const hashedRefresh = hashToken(refreshToken);
    user.refreshTokens = [...(user.refreshTokens || []).slice(-4), hashedRefresh];
    user.lastLogin = new Date();
    user.loginCount += 1;
    await user.save();

    logger.info(`User logged in: ${email}`);

    sendSuccess(res, {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        emailVerified: user.emailVerified,
        onboardingCompleted: user.onboardingCompleted,
        agentStatus: user.agentStatus,
        role: user.role,
      },
      accessToken,
      refreshToken,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/refresh
export async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return next(createError(400, 'Refresh token required'));

    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch {
      return next(createError(401, 'Invalid or expired refresh token'));
    }

    const user = await User.findById(decoded.userId).select('+refreshTokens');
    if (!user) return next(createError(401, 'User not found'));

    const hashedIncoming = hashToken(refreshToken);
    if (!user.refreshTokens?.includes(hashedIncoming)) {
      return next(createError(401, 'Refresh token not recognised'));
    }

    const newAccessToken = signAccessToken({ userId: user._id });
    const newRefreshToken = signRefreshToken({ userId: user._id });

    // Rotate refresh token
    user.refreshTokens = user.refreshTokens
      .filter((t) => t !== hashedIncoming)
      .concat(hashToken(newRefreshToken));
    await user.save();

    sendSuccess(res, { accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/logout
export async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body;
    const user = await User.findById(req.userId).select('+refreshTokens');
    if (user && refreshToken) {
      const hashed = hashToken(refreshToken);
      user.refreshTokens = (user.refreshTokens || []).filter((t) => t !== hashed);
      await user.save();
    }
    sendSuccess(res, {}, 'Logged out successfully');
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/forgot-password
export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });

    // Always return success to prevent email enumeration
    if (!user) {
      return sendSuccess(res, {}, 'If an account exists, a reset link has been sent');
    }

    const resetToken = generateToken();
    user.passwordResetToken = hashToken(resetToken);
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    try {
      await sendEmail({
        to: email,
        subject: 'Reset your Career Copilot password',
        template: 'password-reset',
        data: {
          firstName: user.firstName,
          resetUrl: `${process.env.CLIENT_URL}/auth/reset-password?token=${resetToken}`,
        },
      });
    } catch (emailErr) {
      logger.warn('Password reset email failed:', emailErr.message);
    }

    sendSuccess(res, {}, 'If an account exists, a reset link has been sent');
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/reset-password
export async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;
    const hashedToken = hashToken(token);

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    }).select('+password');

    if (!user) return next(createError(400, 'Invalid or expired reset token'));

    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshTokens = [];
    await user.save();

    sendSuccess(res, {}, 'Password reset successfully');
  } catch (error) {
    next(error);
  }
}

// GET /api/auth/me
export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.userId);
    if (!user) return next(createError(404, 'User not found'));
    sendSuccess(res, { user });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/auth/change-password
export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.userId).select('+password');

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) return next(createError(400, 'Current password is incorrect'));

    user.password = newPassword;
    user.refreshTokens = [];
    await user.save();

    sendSuccess(res, {}, 'Password changed successfully');
  } catch (error) {
    next(error);
  }
}
