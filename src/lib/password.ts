import bcrypt from 'bcrypt';

export const hashPassword = (plain: string): Promise<string> =>
    bcrypt.hash(plain, parseInt(process.env.BCRYPT_ROUNDS ?? '12', 10));

export const verifyPassword = (plain: string, hash: string): Promise<boolean> =>
    bcrypt.compare(plain, hash);
