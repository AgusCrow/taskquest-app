import { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      username: string;
      email?: string;
      level: number;
      experience: number;
      totalXP: number;
      wins: number;
      draws: number;
      losses: number;
    } & DefaultSession['user'];
  }

  interface User {
    id: string;
    username: string;
    email?: string;
    level: number;
    experience: number;
    totalXP: number;
    wins: number;
    draws: number;
    losses: number;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    username: string;
    email?: string;
    level: number;
    experience: number;
    totalXP: number;
    wins: number;
    draws: number;
    losses: number;
  }
}