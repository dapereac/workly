import type { AuthUser } from "../types";

declare global {
  namespace Express {
    interface Request {
      id: string;
      auth?: AuthUser;
    }
  }
}

export {};
