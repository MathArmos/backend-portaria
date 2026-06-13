import { hashPassword, verifyPassword } from '../password';

describe('password utility', () => {

    it('hashPassword returns a string different from the plain input', async () => {
        const plain = 'StrongPass1!xyz';
        const hash = await hashPassword(plain);
        expect(typeof hash).toBe('string');
        expect(hash).not.toBe(plain);
    });

    it('verifyPassword returns true for a matching plain+hash pair', async () => {
        const plain = 'StrongPass1!xyz';
        const hash = await hashPassword(plain);
        const result = await verifyPassword(plain, hash);
        expect(result).toBe(true);
    });

    it('verifyPassword returns false for a mismatched plain+hash pair', async () => {
        const plain = 'StrongPass1!xyz';
        const hash = await hashPassword(plain);
        const result = await verifyPassword('WrongPass2@abc', hash);
        expect(result).toBe(false);
    });
});
