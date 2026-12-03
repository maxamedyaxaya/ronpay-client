import * as mockAuth from './mock/auth';
import * as mockServer from './mock/server';
import * as real from './real';

/**
 * The one place pages get data from. With API_URL set (see next.config.ts) it is the real
 * RoomPay API, called through this panel's own server (CLAUDE.md §2); without it, the pretend
 * server in ./mock with sample data.
 */
export const usingRealApi = process.env.NEXT_PUBLIC_REAL_API === '1';

const mock = {
  ...mockServer,
  audienceSize: async (a: Parameters<typeof mockServer.audienceSize>[0]) => mockServer.audienceSize(a),
  /** Sample data: the image stays in this browser only. */
  uploadPoster: async (file: File) => URL.createObjectURL(file),
  /** Sample data: emails are pretend, so there are no test codes to show here. */
  getTestCodes: async (id: string) => {
    void id;
    return { testMode: false, confirm: null as string | null, reset: null as string | null };
  },
};

type Api = Omit<typeof mock, 'badges'>;
export const api: Api = usingRealApi ? real : mock;
export const auth = usingRealApi
  ? { login: real.login, readSession: real.readSession, touch: real.touch, logout: real.logout }
  : mockAuth;
export type * from './types';
