import User from '../models/User.js';
import { signAccessToken, signRefreshToken } from '../utils/tokenUtils.js';

export async function issueAuthTokens(user) {
  const accessToken = signAccessToken(user._id.toString());
  const refreshToken = signRefreshToken(user._id.toString());
  user.refreshToken = refreshToken;
  await user.save();
  return { accessToken, refreshToken };
}

export async function findActiveUserById(userId) {
  return User.findOne({ _id: userId, isActive: true });
}
