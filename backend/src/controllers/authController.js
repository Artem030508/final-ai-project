import { asyncHandler } from '../middleware/errors.js';
import * as auth from '../services/authService.js';
import { validateAuth } from '../services/validators.js';

export const register = asyncHandler(async (req, res) => {
  validateAuth(req.body, 'register');
  const result = await auth.register(req.body);
  res.status(201).json(result);
});

export const login = asyncHandler(async (req, res) => {
  validateAuth(req.body, 'login');
  const result = await auth.login(req.body);
  res.json(result);
});

export const refresh = asyncHandler(async (req, res) => {
  validateAuth(req.body, 'refresh');
  const result = await auth.refresh(req.body.refreshToken);
  res.json(result);
});

export const logout = asyncHandler(async (req, res) => {
  await auth.logout(req.body.refreshToken);
  res.status(204).send();
});

export const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});
