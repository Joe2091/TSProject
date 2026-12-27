import { InMemoryUserRepository } from '../../../src/modules/users/user.repository.memory.ts';
import { describeUserRepository } from './user.repository.contract.ts';

describeUserRepository('InMemoryUserRepository', () => new InMemoryUserRepository());
