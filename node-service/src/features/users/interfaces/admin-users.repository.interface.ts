import type { CreateUserPayload } from './create-user-payload.interface';
import type {
  GetUsersPayload,
  ResultGetUserPayload,
} from './get-users-payload.interface';
import type { UpdateUserPayload } from './update-user-payload.interface';
import type { UserSelectResult } from './user-select-result.interface';

export interface IAdminUsersRepository {
  createUser(data: CreateUserPayload): Promise<UserSelectResult>;
  findAll(query: GetUsersPayload): Promise<ResultGetUserPayload>;
  findById(id: string): Promise<UserSelectResult | null>;
  findByEmail(email: string): Promise<UserSelectResult | null>;
  updateUser(id: string, data: UpdateUserPayload): Promise<UserSelectResult>;
  countActiveAdmins(): Promise<number>;
  deactivateUser(id: string): Promise<UserSelectResult>;
}
