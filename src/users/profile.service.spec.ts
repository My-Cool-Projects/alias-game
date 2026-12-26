import { NotFoundException } from '@nestjs/common';

import { QueryFailedError } from 'typeorm';

import { ProfileService } from './profile.service.js';
import type { User } from './user.entity.js';
import type { UsersRepository } from './users.repository.js';

function setup({ updateError, stored }: { updateError?: unknown; stored?: Partial<User> | null }) {
  const users = {
    updateProfile: updateError
      ? vi.fn().mockRejectedValue(updateError)
      : vi.fn().mockResolvedValue(undefined),
    findById: vi.fn().mockResolvedValue(stored === undefined ? { id: 'user-1' } : stored),
  };
  return { service: new ProfileService(users as unknown as UsersRepository), users };
}

/** What TypeORM throws for a unique violation in PostgreSQL. */
function uniqueViolation(constraint: string): QueryFailedError {
  const error = new QueryFailedError('UPDATE', [], new Error('duplicate key'));
  Object.assign(error, { driverError: { code: '23505', constraint } });
  return error;
}

describe('ProfileService', () => {
  it('returns the account read back after the update', async () => {
    const stored = { id: 'user-1', nickname: 'New_Name' };
    const { service, users } = setup({ stored });

    await expect(service.update('user-1', { nickname: 'New_Name' })).resolves.toBe(stored);
    expect(users.updateProfile).toHaveBeenCalledWith('user-1', { nickname: 'New_Name' });
  });

  it('refuses a change without fields, without touching the database', async () => {
    const { service, users } = setup({});

    await expect(service.update('user-1', {})).rejects.toMatchObject({
      errorCode: 'VALIDATION_FAILED',
      response: { details: [{ field: '', code: 'NOTHING_TO_UPDATE' }] },
    });
    expect(users.updateProfile).not.toHaveBeenCalled();
  });

  it('answers NICKNAME_TAKEN for a violation of the nickname index', async () => {
    const { service } = setup({ updateError: uniqueViolation('usersNicknameNormUq') });

    await expect(service.update('user-1', { nickname: 'Taken' })).rejects.toMatchObject({
      errorCode: 'NICKNAME_TAKEN',
    });
  });

  it('rethrows any other error', async () => {
    const error = uniqueViolation('someOtherUq');
    const { service } = setup({ updateError: error });

    await expect(service.update('user-1', { nickname: 'Name' })).rejects.toBe(error);
  });

  it('answers 404 when the account was deleted meanwhile', async () => {
    const { service } = setup({ stored: null });

    await expect(service.update('user-1', { uiLocale: 'ru' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
