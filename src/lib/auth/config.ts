import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        username: { label: 'Usuario', type: 'text' },
        password: { label: 'Contraseña', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          return null;
        }

        try {
          // Buscar el usuario en la base de datos
          const user = await db.user.findUnique({
            where: { username: credentials.username }
          });

          if (!user) {
            return null;
          }

          // Verificar la contraseña
          const isPasswordValid = await bcrypt.compare(credentials.password, user.password);

          if (!isPasswordValid) {
            return null;
          }

          // Devolver el usuario sin la contraseña
          return {
            id: user.id,
            username: user.username,
            email: user.email,
            level: user.level,
            experience: user.experience,
            totalXP: user.totalXP,
            wins: user.wins,
            draws: user.draws,
            losses: user.losses
          };
        } catch (error) {
          console.error('Error en autenticación:', error);
          return null;
        }
      }
    })
  ],
  session: {
    strategy: 'jwt'
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.email = user.email;
        token.level = user.level;
        token.experience = user.experience;
        token.totalXP = user.totalXP;
        token.wins = user.wins;
        token.draws = user.draws;
        token.losses = user.losses;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.username = token.username as string;
        session.user.email = token.email as string;
        session.user.level = token.level as number;
        session.user.experience = token.experience as number;
        session.user.totalXP = token.totalXP as number;
        session.user.wins = token.wins as number;
        session.user.draws = token.draws as number;
        session.user.losses = token.losses as number;
      }
      return session;
    }
  },
  pages: {
    signIn: '/',
    signUp: '/'
  },
  secret: process.env.NEXTAUTH_SECRET || 'your-secret-key-here',
  useSecureCookies: process.env.NODE_ENV === 'production',
  cookies: {
    sessionToken: {
      name: `next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },
};