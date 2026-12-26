import type { PasswordHasher } from '@nestjs/authentication';

import type { DataSource } from 'typeorm';

import type { User } from '../users/user.entity.js';
import type { UsersRepository } from '../users/users.repository.js';
import { PasswordChangeService } from './password-change.service.js';

const user = { id: 'user-1', passwordHash: 'stored-hash' } as User;

function setup(currentValid: boolean) {
  const manager = {};
  const users = { setPassword: vi.fn().mockResolvedValue(undefined) };
  const passwords = {
    verify: vi.fn().mockResolvedValue(currentValid),
    hash: vi.fn().mockResolvedValue('new-hash'),
  };
  const service = new PasswordChangeService(
    { manager } as unknown as DataSource,
    users as unknown as UsersRepository,
    passwords as unknown as PasswordHasher,
  );
  return { service, users, passwords, manager };
}

describe('PasswordChangeService', () => {
  it('stores the hash of the new password once the current one is right', async () => {
    const { service, users, passwords, manager } = setup(true);

    await service.change(user, 'current', 'new password');

    expect(passwords.verify).toHaveBeenCalledWith('current', 'stored-hash');
    expect(passwords.hash).toHaveBeenCalledWith('new password');
    expect(users.setPassword).toHaveBeenCalledWith(manager, 'user-1', 'new-hash');
  });

  it('answers INVALID_CURRENT_PASSWORD and changes nothing for a wrong current password', async () => {
    const { service, users, passwords } = setup(false);

    await expect(service.change(user, 'wrong', 'new password')).rejects.toMatchObject({
      errorCode: 'INVALID_CURRENT_PASSWORD',
    });
    expect(passwords.hash).not.toHaveBeenCalled();
    expect(users.setPassword).not.toHaveBeenCalled();
  });
});
