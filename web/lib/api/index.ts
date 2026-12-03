import * as mockAuthImpl from './mock/auth';
import * as mockImpl from './mock/server';
import * as real from './real';

/**
 * The one place pages get data from (through the hooks in ./hooks). Same shape as mobile/lib/api.
 * With API_URL set (see next.config.ts) this is the real RoomPay API; without it, the pretend
 * server in ./mock, which lives in the browser tab (a full page reload starts it fresh).
 */
export const usingRealApi = process.env.NEXT_PUBLIC_REAL_API === '1';
const mock = usingRealApi ? real : mockImpl;
const mockAuth = usingRealApi ? real : { ...mockAuthImpl, restoreSession: async () => null };
export const api = {
  getConfig: mock.getConfig,
  getProfile: mock.getProfile,
  getHome: mock.getHome,
  getWallet: mock.getWallet,
  getTransaction: mock.getTransaction,
  getPackages: mock.getPackages,
  getPackage: mock.getPackage,
  getDaily: mock.getDaily,
  getTeam: mock.getTeam,
  getLeaderboard: mock.getLeaderboard,
  getNotifications: mock.getNotifications,
  markNotificationRead: mock.markNotificationRead,
  markAllNotificationsRead: mock.markAllNotificationsRead,
  buyPackage: mock.buyPackage,
  submitDeposit: mock.submitDeposit,
  requestWithdrawal: mock.requestWithdrawal,
  claimDaily: mock.claimDaily,
  updateProfile: mock.updateProfile,
  setWithdrawNumber: mock.setWithdrawNumber,
  setPin: mock.setPin,
  reportProblem: mock.reportProblem,
  /** Development only: plays the admin on a pending deposit or withdrawal (see the receipt page). */
  devAdminAction: mock.devAdminAction,
};

/** Accounts and sessions (CLAUDE.md §4.1), plus the public link pages. */
export const authApi = {
  setSession: mockAuth.setActiveSession,
  checkSession: mockAuth.checkSession,
  /** After a page reload: logs back in from the login cookie (real API only). */
  restoreSession: mockAuth.restoreSession,
  getInviter: mockAuth.getInviter,
  /** A package link opened from outside (/p/<code>); no login needed. */
  getPackageLink: mockAuth.getPackageLink,
  signUp: mockAuth.signUp,
  logIn: mockAuth.logIn,
  logOut: mockAuth.logOut,
  logOutAll: mockAuth.logOutAll,
  requestPasswordReset: mockAuth.requestPasswordReset,
  resetPassword: mockAuth.resetPassword,
  sendEmailCode: mockAuth.sendEmailCode,
  confirmEmail: mockAuth.confirmEmail,
  getMyInviteCode: mockAuth.getMyInviteCode,
  getCodeOwner: mockAuth.getCodeOwner,
  resetPin: mockAuth.resetPin,
  /** Development only: last code the pretend server "emailed" (null in production builds). */
  devGetCode: mockAuth.devGetCode,
};

export * from './errors';
export type * from './types';
