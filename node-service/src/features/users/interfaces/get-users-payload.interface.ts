import type { UserSelectResult } from './user-select-result.interface';

export interface GetUsersPayload {
  skip: number;
  take: number;
  search?: string;
  role?: UserSelectResult['role'];
  isActive?: boolean;
  emailVerified?: boolean;
  createdAfter?: Date;
  createdBefore?: Date;
  sortBy: 'createdAt' | 'updatedAt' | 'lastLoginAt';
  sortOrder: 'asc' | 'desc';
}

export interface ResultGetUserPayload {
  users: UserSelectResult[];
  total: number;
}
