import type { PasswordHasher, TokenService } from '@nestjs/authentication';

import type { User } from '../users/user.entity.js';
import type { UsersRepository } from '../users/users.repository.js';
import { LoginService } from './login.service.js';

const tokens = { accessToken: 'access', expiresIn: 900, refreshToken: 'refresh' };

function setup(user: Partial<User> | null, passwordValid: boolean) {
  const users = { findByEmail: vi.fn().mockResolvedValue(user) };
  const passwords = { verify: vi.fn().mockResolvedValue(passwordValid) };
  const tokenService = { issue: vi.fn().mockResolvedValue(tokens) };
  const service = new LoginService(
    users as unknown as UsersRepository,
    passwords as unknown as PasswordHasher,
    tokenService as unknown as TokenService,
  );
  return { service, passwords, tokenService };
}

const activeUser: Partial<User> = {
  id: 'user-1',
  passwordHash: 'stored-hash',
  activatedAt: new Date(),
  blockedAt: null,
};

describe('LoginService', () => {
  it('issues tokens for the right password', async () => {
    const { service, tokenService } = setup(activeUser, true);

    await expect(service.login('player@example.com', 'secret')).resolves.toEqual(tokens);
    expect(tokenService.issue).toHaveBeenCalledWith('user-1', {
      method: 'password',
      claims: { amr: ['pwd'] },
    });
  });

  // Every answer costs one hash check, so timing does not reveal the account.
  it.each([
    ['no account', null, false, 'INVALID_CREDENTIALS'],
    ['a wrong password', activeUser, false, 'INVALID_CREDENTIALS'],
    [
      'an account without a password',
      { ...activeUser, passwordHash: null, activatedAt: null },
      false,
      'ACCOUNT_NOT_ACTIVATED',
    ],
    ['a blocked account', { ...activeUser, blockedAt: new Date() }, true, 'ACCOUNT_BLOCKED'],
  ])('checks the password hash for %s', async (_, user, valid, code) => {
    const { service, passwords, tokenService } = setup(user, valid);

    await expect(service.login('player@example.com', 'secret')).rejects.toMatchObject({
      errorCode: code,
    });
    expect(passwords.verify).toHaveBeenCalledWith('secret', user?.passwordHash);
    expect(tokenService.issue).not.toHaveBeenCalled();
  });
});
